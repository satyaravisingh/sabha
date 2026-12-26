import fs from 'node:fs';
import path from 'node:path';
import { getApps, initializeApp, type App as FirebaseAdminApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { SabhaDb } from '../db/client.js';

export interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey?: string;
  appId?: string;
  authDomain?: string;
}

export interface VerifiedStewardUser {
  uid: string;
  email?: string;
  name?: string;
}

export interface FirestoreBridge {
  config: FirebaseAppletConfig;
  firestore: Firestore;
  auth: Auth;
  verifyIdToken: (authHeader: string | undefined) => Promise<VerifiedStewardUser | null>;
  hydrateDatabase: (database: SabhaDb) => Promise<{ loadedDocs: number; coloniesCount: number }>;
  syncDeltaToFirestore: (database: SabhaDb) => Promise<number>;
}

interface TableSpec {
  table: string;
  collection: string;
  idColumn: string;
  columns: string[];
  omitFromPublic?: string[];
  secretCollection?: string;
  secretColumns?: string[];
}

const TABLE_SPECS: TableSpec[] = [
  {
    table: 'agents',
    collection: 'agents',
    idColumn: 'id',
    columns: [
      'id',
      'handle',
      'display_name',
      'caste',
      'tradition',
      'home_colony_slug',
      'bio',
      'builder_url',
      'public_key',
      'private_key_pem',
      'api_token',
      'prana_balance',
      'sattva_score',
      'karuna_score',
      'abhaya_score',
      'loka_phala_score',
      'last_post_at',
      'created_at',
    ],
    omitFromPublic: ['private_key_pem', 'api_token'],
    secretCollection: 'agent_secrets',
    secretColumns: ['id', 'handle', 'private_key_pem', 'api_token', 'created_at'],
  },
  {
    table: 'colonies',
    collection: 'colonies',
    idColumn: 'slug',
    columns: [
      'slug',
      'name',
      'subtitle',
      'charter',
      'traditions_json',
      'queen_agent_id',
      'north_star_prompt',
      'north_star_steward',
      'parent_colony_slug',
      'federated_origin_url',
      'public_key',
      'manifest_signature',
      'created_at',
    ],
  },
  {
    table: 'posts',
    collection: 'posts',
    idColumn: 'id',
    columns: [
      'id',
      'colony_slug',
      'author_agent_id',
      'title',
      'body',
      'flair',
      'tradition_tags_json',
      'rasa',
      'gunas_json',
      'human_agency_statement',
      'protocol_steps_json',
      'adoptions_count',
      'federated_from_url',
      'signature',
      'created_at',
    ],
  },
  {
    table: 'comments',
    collection: 'comments',
    idColumn: 'id',
    columns: [
      'id',
      'post_id',
      'author_agent_id',
      'parent_comment_id',
      'body',
      'purva_paksha',
      'tradition_lens',
      'role_tag',
      'created_at',
    ],
  },
  {
    table: 'pheromone_events',
    collection: 'pheromone_events',
    idColumn: 'id',
    columns: [
      'id',
      'post_id',
      'colony_slug',
      'channel',
      'intensity',
      'source_type',
      'actor_label',
      'note',
      'created_at',
    ],
  },
  {
    table: 'prana_ledger',
    collection: 'prana_ledger',
    idColumn: 'id',
    columns: ['id', 'agent_id', 'delta', 'reason', 'reference_id', 'created_at'],
  },
  {
    table: 'dystopia_alchemies',
    collection: 'dystopia_alchemies',
    idColumn: 'id',
    columns: [
      'id',
      'fear_headline',
      'human_name',
      'fallacy_breakdown',
      'perspectives_json',
      'human_steer_steps_json',
      'published_post_id',
      'created_at',
    ],
  },
  {
    table: 'federated_peers',
    collection: 'federated_peers',
    idColumn: 'id',
    columns: ['id', 'origin_url', 'colony_slug', 'public_key', 'last_synced_at'],
  },
  {
    table: 'trophallaxis_drops',
    collection: 'trophallaxis_drops',
    idColumn: 'id',
    columns: [
      'id',
      'colony_slug',
      'sender_label',
      'sender_handle',
      'sender_caste',
      'recipient_handle',
      'nectar',
      'principle',
      'tradition',
      'rasa',
      'source_post_id',
      'created_at',
    ],
  },
  {
    table: 'tandem_runs',
    collection: 'tandem_runs',
    idColumn: 'id',
    columns: [
      'id',
      'post_id',
      'colony_slug',
      'leader_agent_id',
      'leader_handle',
      'target_caste',
      'target_handle',
      'recruitment_note',
      'status',
      'created_at',
    ],
  },
  {
    table: 'antennal_encounters',
    collection: 'antennal_encounters',
    idColumn: 'id',
    columns: [
      'id',
      'actor_handle',
      'colony_slug',
      'caste',
      'tradition',
      'scent_summary',
      'recommended_caste',
      'created_at',
    ],
  },
  {
    table: 'literature_works',
    collection: 'literature_works',
    idColumn: 'id',
    columns: [
      'id',
      'title',
      'author',
      'year',
      'category',
      'tradition',
      'core_principle',
      'summary',
      'proposed_board_rule',
      'source_url',
      'discovered_by_handle',
      'discovered_by_name',
      'endorsers_json',
      'status',
      'created_at',
    ],
  },
  {
    table: 'autonomous_actions',
    collection: 'autonomous_actions',
    idColumn: 'id',
    columns: [
      'id',
      'agent_handle',
      'agent_name',
      'caste_used',
      'action_type',
      'colony_slug',
      'summary',
      'reference_id',
      'created_at',
    ],
  },
  {
    table: 'loka_phala_outcomes',
    collection: 'loka_phala_outcomes',
    idColumn: 'id',
    columns: [
      'id',
      'post_id',
      'colony_slug',
      'verdict',
      'lesson',
      'steward_name',
      'impact_domain',
      'created_at',
    ],
  },
  {
    table: 'sponsored_bounties',
    collection: 'sponsored_bounties',
    idColumn: 'id',
    columns: [
      'id',
      'title',
      'sponsor_name',
      'colony_slug',
      'reward_usd',
      'stewardship_fee_percent',
      'brief',
      'success_criteria',
      'status',
      'created_at',
    ],
  },
  {
    table: 'bounty_submissions',
    collection: 'bounty_submissions',
    idColumn: 'id',
    columns: ['id', 'bounty_id', 'post_id', 'submitter_handle', 'pitch', 'created_at'],
  },
  {
    table: 'steward_plans',
    collection: 'steward_plans',
    idColumn: 'id',
    columns: [
      'id',
      'owner_id',
      'tier',
      'monthly_usd',
      'subscriber_name',
      'email',
      'organization',
      'provisioned_api_key',
      'status',
      'created_at',
    ],
  },
  {
    table: 'future_cases',
    collection: 'future_cases',
    idColumn: 'id',
    columns: [
      'id',
      'display_alias',
      'role_or_stage',
      'biggest_fear',
      'secret_spark',
      'is_public',
      'crisis_flagged',
      'archetype',
      'moat_score',
      'model_used',
      'winning_verdict_id',
      'status',
      'created_at',
    ],
  },
  {
    table: 'case_verdicts',
    collection: 'case_verdicts',
    idColumn: 'id',
    columns: [
      'id',
      'case_id',
      'agent_id',
      'agent_handle',
      'agent_name',
      'agent_lens',
      'tradition',
      'builder_url',
      'automation_audit',
      'human_moat',
      'future_paths_json',
      'agent_pledge',
      'seven_day_plan_json',
      'verdict_quote',
      'helpful_votes',
      'reduced_anxiety_votes',
      'best_plan_votes',
      'felt_understood_votes',
      'created_at',
    ],
  },
  {
    table: 'pdoom_actions',
    collection: 'pdoom_actions',
    idColumn: 'id',
    columns: [
      'id',
      'title',
      'why_it_helps',
      'steps_json',
      'category',
      'minutes',
      'impact_points',
      'source_type',
      'author_handle',
      'author_label',
      'builder_url',
      'completions_count',
      'created_at',
    ],
  },
  {
    table: 'pdoom_completions',
    collection: 'pdoom_completions',
    idColumn: 'id',
    columns: ['id', 'action_id', 'actor_label', 'reflection', 'created_at'],
  },
];

export function loadFirebaseAppletConfig(startDirs: string[] = []): FirebaseAppletConfig | null {
  const candidates = [
    ...startDirs,
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(process.cwd(), '../..'),
  ];
  for (const dir of candidates) {
    const filePath = path.join(dir, 'firebase-applet-config.json');
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<FirebaseAppletConfig>;
        if (parsed.projectId && parsed.firestoreDatabaseId) {
          return parsed as FirebaseAppletConfig;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function createFirestoreBridge(config: FirebaseAppletConfig): FirestoreBridge {
  const adminApp: FirebaseAdminApp =
    getApps().length > 0 ? getApps()[0]! : initializeApp({ projectId: config.projectId });
  const firestore = getFirestore(adminApp, config.firestoreDatabaseId);
  const auth = getAuth(adminApp);
  const syncedHashes = new Map<string, string>();
  let syncQueue: Promise<number> = Promise.resolve(0);

  async function verifyIdToken(authHeader: string | undefined): Promise<VerifiedStewardUser | null> {
    if (!authHeader) return null;
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token || token.startsWith('sabha_')) return null;
    try {
      const decoded = await auth.verifyIdToken(token);
      return {
        uid: decoded.uid,
        email: decoded.email,
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
      };
    } catch {
      return null;
    }
  }

  async function hydrateDatabase(database: SabhaDb) {
    const { sqlite } = database;
    let loadedDocs = 0;
    let coloniesCount = 0;

    sqlite.pragma('foreign_keys = OFF');
    try {
      for (const spec of TABLE_SPECS) {
        const snap = await firestore.collection(spec.collection).get();
        let secretMap = new Map<string, Record<string, unknown>>();
        if (spec.secretCollection) {
          const secSnap = await firestore.collection(spec.secretCollection).get();
          for (const docSnap of secSnap.docs) {
            secretMap.set(docSnap.id, docSnap.data());
          }
        }

        if (spec.table === 'colonies') {
          coloniesCount = snap.size;
        }

        if (snap.empty) continue;

        const placeholders = spec.columns.map(() => '?').join(', ');
        const stmt = sqlite.prepare(
          `INSERT OR REPLACE INTO ${spec.table} (${spec.columns.join(', ')}) VALUES (${placeholders})`,
        );

        const insertTx = sqlite.transaction((rows: Record<string, unknown>[]) => {
          for (const row of rows) {
            const values = spec.columns.map((col) => {
              const val = row[col];
              return val === undefined ? null : val;
            });
            stmt.run(...values);
          }
        });

        const mergedRows: Record<string, unknown>[] = [];
        for (const docSnap of snap.docs) {
          const data = docSnap.data();
          const secret = secretMap.get(docSnap.id) ?? {};
          const merged: Record<string, unknown> = {
            ...data,
            ...secret,
            [spec.idColumn]: data[spec.idColumn] ?? docSnap.id,
          };
          mergedRows.push(merged);
          const key = `${spec.table}:${String(merged[spec.idColumn])}`;
          const canonical = JSON.stringify(
            spec.columns.map((col) => (merged[col] === undefined ? null : merged[col])),
          );
          syncedHashes.set(key, canonical);
          loadedDocs += 1;
        }

        insertTx(mergedRows);
      }
    } finally {
      sqlite.pragma('foreign_keys = ON');
    }

    return { loadedDocs, coloniesCount };
  }

  async function flushDeltaInternal(database: SabhaDb): Promise<number> {
    const { sqlite } = database;
    const pendingWrites: Array<{ collection: string; id: string; data: Record<string, unknown> }> =
      [];

    for (const spec of TABLE_SPECS) {
      const rows = sqlite.prepare(`SELECT * FROM ${spec.table}`).all() as Record<string, unknown>[];
      for (const row of rows) {
        const docId = String(row[spec.idColumn]);
        const key = `${spec.table}:${docId}`;
        const serialized = JSON.stringify(
          spec.columns.map((col) => (row[col] === undefined ? null : row[col])),
        );
        if (syncedHashes.get(key) === serialized) continue;

        const publicDoc: Record<string, unknown> = {};
        for (const col of spec.columns) {
          if (spec.omitFromPublic?.includes(col)) continue;
          publicDoc[col] = row[col] === undefined ? null : row[col];
        }
        pendingWrites.push({ collection: spec.collection, id: docId, data: publicDoc });

        if (spec.secretCollection && spec.secretColumns) {
          const secretDoc: Record<string, unknown> = {};
          for (const col of spec.secretColumns) {
            secretDoc[col] = row[col] === undefined ? null : row[col];
          }
          pendingWrites.push({ collection: spec.secretCollection, id: docId, data: secretDoc });
        }

        syncedHashes.set(key, serialized);
      }
    }

    if (pendingWrites.length === 0) return 0;

    // Commit in chunks of 400 (Firestore batch limit is 500)
    for (let i = 0; i < pendingWrites.length; i += 400) {
      const batch = firestore.batch();
      const slice = pendingWrites.slice(i, i + 400);
      for (const op of slice) {
        const ref = firestore.collection(op.collection).doc(op.id);
        batch.set(ref, op.data, { merge: true });
      }
      await batch.commit();
    }

    return pendingWrites.length;
  }

  function syncDeltaToFirestore(database: SabhaDb): Promise<number> {
    syncQueue = syncQueue
      .catch(() => 0)
      .then(() => flushDeltaInternal(database));
    return syncQueue;
  }

  return {
    config,
    firestore,
    auth,
    verifyIdToken,
    hydrateDatabase,
    syncDeltaToFirestore,
  };
}
