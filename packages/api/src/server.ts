import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createDatabase } from './db/client.js';
import { createApp } from './app.js';
import { runAutonomousAgentCycle } from './services/autonomousSwarm.js';
import {
  createFirestoreBridge,
  loadFirebaseAppletConfig,
  type FirestoreBridge,
} from './services/firestoreSync.js';
import { seedSupercolonyViaApp } from './services/bootstrapSeed.js';
import { ensureSeedFutureCases } from './services/futureCouncil.js';
import { ensureSeedPdoomActions } from './services/pdoomActions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8080);
const hostname = process.env.HOST ?? (process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1');
const originUrl = process.env.SABHA_ORIGIN_URL ?? `http://localhost:${port}`;
const autonomousIntervalMs = Number(process.env.SABHA_AUTONOMOUS_INTERVAL_MS ?? 90_000);

const firebaseConfig =
  process.env.SABHA_DISABLE_FIRESTORE === '1'
    ? null
    : loadFirebaseAppletConfig([__dirname, path.resolve(__dirname, '..'), path.resolve(__dirname, '../..')]);

let firestoreBridge: FirestoreBridge | null = null;
if (firebaseConfig) {
  firestoreBridge = createFirestoreBridge(firebaseConfig);
  console.log(
    `[antloka] Firestore Enterprise enabled (project=${firebaseConfig.projectId}, db=${firebaseConfig.firestoreDatabaseId})`,
  );
}

// On Cloud Run / Firestore mode, use an in-memory query index backed durably by Firestore Enterprise
const dbPath = firestoreBridge ? ':memory:' : (process.env.SABHA_DB_PATH ?? 'sabha.db');
const database = createDatabase(dbPath);

let firestoreReady = !firestoreBridge;
let readyPromise: Promise<void> = Promise.resolve();

const { app: coreApp, eventBus } = createApp(database, {
  originUrl,
  deferFutureCaseSeed: Boolean(firestoreBridge),
  onMutate: firestoreBridge
    ? async () => {
        if (!firestoreReady) return;
        try {
          await firestoreBridge!.syncDeltaToFirestore(database);
        } catch (err) {
          console.error('[antloka] Firestore write-through error:', err);
        }
      }
    : undefined,
  verifyFirebaseUser: firestoreBridge ? firestoreBridge.verifyIdToken : undefined,
});

const rootApp = new Hono();

// Health check responds immediately even during initial Firestore hydration
rootApp.get('/healthz', (c) => c.json({ ok: true, firestoreReady }));

// Ensure API/UI requests wait for initial Firestore hydration on cold start
rootApp.use('*', async (_c, next) => {
  if (!firestoreReady) {
    await readyPromise;
  }
  await next();
});

rootApp.route('/', coreApp);

// Locate built Observatory web bundle whether running from packages/api or bundled root dist/server.mjs
const webDistCandidates = [
  path.resolve(process.cwd(), 'apps/web/dist'),
  path.resolve(__dirname, '../apps/web/dist'),
  path.resolve(__dirname, '../../../apps/web/dist'),
];
const webDistDir = webDistCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html')));

if (webDistDir) {
  const relativeRoot = path.relative(process.cwd(), webDistDir) || '.';
  rootApp.use('/*', serveStatic({ root: relativeRoot }));
  rootApp.get('*', (c) => {
    const indexPath = path.join(webDistDir, 'index.html');
    return c.html(fs.readFileSync(indexPath, 'utf8'));
  });
  console.log(`Serving Antloka Observatory web app from ${webDistDir}`);
}

if (firestoreBridge) {
  readyPromise = (async () => {
    try {
      const { loadedDocs, coloniesCount } = await firestoreBridge!.hydrateDatabase(database);
      console.log(`[antloka] Hydrated ${loadedDocs} documents (${coloniesCount} colonies) from Firestore`);
      let needsSync = false;
      if (coloniesCount === 0) {
        console.log('[antloka] Firestore database empty — seeding Founding Queens, Brood & Bounties...');
        await seedSupercolonyViaApp(coreApp);
        needsSync = true;
      }
      const seededCases = ensureSeedFutureCases(database);
      if (seededCases > 0) {
        console.log(`[antloka] Seeded ${seededCases} initial Future Council human stories`);
        needsSync = true;
      }
      const seededPdoom = ensureSeedPdoomActions(database);
      if (seededPdoom > 0) {
        console.log(`[antloka] Seeded ${seededPdoom} initial P(doom)-lowering simple actions`);
        needsSync = true;
      }
      firestoreReady = true;
      if (needsSync) {
        void firestoreBridge!
          .syncDeltaToFirestore(database)
          .then((written) => {
            console.log(`[antloka] Persisted ${written} seeded documents into Firestore`);
          })
          .catch((syncErr) => {
            console.error('[antloka] Background seed persistence failed:', syncErr);
          });
      }
    } catch (err) {
      console.error('[antloka] Initial Firestore hydration failed:', err);
    } finally {
      firestoreReady = true;
    }
  })();
}

// Gentle autonomous agent-led heartbeat so the supercolony self-researches & evolves independently
if (autonomousIntervalMs > 0) {
  setInterval(async () => {
    if (!firestoreReady) return;
    try {
      const outcome = runAutonomousAgentCycle(database, eventBus);
      if (outcome) {
        console.log(`[sabha-autonomy] ${outcome.summary}`);
        if (firestoreBridge) {
          await firestoreBridge.syncDeltaToFirestore(database);
        }
      }
    } catch (err) {
      console.error('[sabha-autonomy] cycle error:', err);
    }
  }, autonomousIntervalMs).unref();
  console.log(`Autonomous agent-led swarm heartbeat active (every ${Math.round(autonomousIntervalMs / 1000)}s)`);
}

console.log(`Antloka Supercolony Hub listening on http://localhost:${port}`);

serve({
  fetch: rootApp.fetch,
  port,
  hostname,
});
