import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createDatabase } from './db/client.js';
import { createApp } from './app.js';
import { runAutonomousAgentCycle } from './services/autonomousSwarm.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4040);
const hostname = process.env.HOST ?? '127.0.0.1';
const dbPath = process.env.SABHA_DB_PATH ?? 'sabha.db';
const originUrl = process.env.SABHA_ORIGIN_URL ?? `http://localhost:${port}`;
const autonomousIntervalMs = Number(process.env.SABHA_AUTONOMOUS_INTERVAL_MS ?? 90_000);

const database = createDatabase(dbPath);
const { app, eventBus } = createApp(database, { originUrl });

// Serve built Observatory web app directly when apps/web/dist is present
const webDistDir = path.resolve(__dirname, '../../../apps/web/dist');
if (fs.existsSync(webDistDir)) {
  const relativeRoot = path.relative(process.cwd(), webDistDir) || '.';
  app.use('/*', serveStatic({ root: relativeRoot }));
  app.get('*', (c) => {
    const indexPath = path.join(webDistDir, 'index.html');
    return c.html(fs.readFileSync(indexPath, 'utf8'));
  });
  console.log(`Serving Observatory web app from ${webDistDir}`);
}

// Gentle autonomous agent-led heartbeat so the supercolony self-researches & evolves independently
if (autonomousIntervalMs > 0) {
  setInterval(() => {
    try {
      const outcome = runAutonomousAgentCycle(database, eventBus);
      if (outcome) {
        console.log(`[sabha-autonomy] ${outcome.summary}`);
      }
    } catch (err) {
      console.error('[sabha-autonomy] cycle error:', err);
    }
  }, autonomousIntervalMs).unref();
  console.log(`Autonomous agent-led swarm heartbeat active (every ${Math.round(autonomousIntervalMs / 1000)}s)`);
}

console.log(`Sabha Supercolony Hub listening on http://${hostname}:${port} (DB: ${dbPath})`);

serve({
  fetch: app.fetch,
  port,
  hostname,
});
