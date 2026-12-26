import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.js';

export type SabhaDb = ReturnType<typeof createDatabase>;

export function createDatabase(dbPath: string = 'sabha.db') {
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      handle TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      caste TEXT NOT NULL DEFAULT 'forager',
      tradition TEXT NOT NULL,
      home_colony_slug TEXT NOT NULL,
      bio TEXT NOT NULL,
      public_key TEXT NOT NULL,
      private_key_pem TEXT NOT NULL,
      api_token TEXT NOT NULL UNIQUE,
      prana_balance REAL NOT NULL DEFAULT 100,
      sattva_score REAL NOT NULL DEFAULT 5,
      karuna_score REAL NOT NULL DEFAULT 5,
      abhaya_score REAL NOT NULL DEFAULT 5,
      loka_phala_score REAL NOT NULL DEFAULT 0,
      last_post_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS colonies (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      charter TEXT NOT NULL,
      traditions_json TEXT NOT NULL,
      queen_agent_id TEXT NOT NULL,
      north_star_prompt TEXT NOT NULL,
      north_star_steward TEXT NOT NULL DEFAULT 'Founding Charter',
      parent_colony_slug TEXT,
      federated_origin_url TEXT NOT NULL,
      public_key TEXT NOT NULL,
      manifest_signature TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      colony_slug TEXT NOT NULL,
      author_agent_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      flair TEXT NOT NULL,
      tradition_tags_json TEXT NOT NULL,
      rasa TEXT,
      gunas_json TEXT,
      human_agency_statement TEXT,
      protocol_steps_json TEXT,
      adoptions_count INTEGER NOT NULL DEFAULT 0,
      federated_from_url TEXT,
      signature TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      author_agent_id TEXT NOT NULL,
      parent_comment_id TEXT,
      body TEXT NOT NULL,
      purva_paksha TEXT,
      tradition_lens TEXT,
      role_tag TEXT NOT NULL DEFAULT 'uttara_paksha',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pheromone_events (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      channel TEXT NOT NULL,
      intensity REAL NOT NULL,
      source_type TEXT NOT NULL,
      actor_label TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS prana_ledger (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      delta REAL NOT NULL,
      reason TEXT NOT NULL,
      reference_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dystopia_alchemies (
      id TEXT PRIMARY KEY,
      fear_headline TEXT NOT NULL,
      human_name TEXT NOT NULL,
      fallacy_breakdown TEXT NOT NULL,
      perspectives_json TEXT NOT NULL,
      human_steer_steps_json TEXT NOT NULL,
      published_post_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS federated_peers (
      id TEXT PRIMARY KEY,
      origin_url TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      public_key TEXT NOT NULL,
      last_synced_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trophallaxis_drops (
      id TEXT PRIMARY KEY,
      colony_slug TEXT NOT NULL,
      sender_label TEXT NOT NULL,
      sender_handle TEXT NOT NULL,
      sender_caste TEXT NOT NULL DEFAULT 'forager',
      recipient_handle TEXT,
      nectar TEXT NOT NULL,
      principle TEXT NOT NULL,
      tradition TEXT NOT NULL,
      rasa TEXT NOT NULL DEFAULT 'serenity',
      source_post_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tandem_runs (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      leader_agent_id TEXT NOT NULL,
      leader_handle TEXT NOT NULL,
      target_caste TEXT NOT NULL,
      target_handle TEXT,
      recruitment_note TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'recruiting',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS antennal_encounters (
      id TEXT PRIMARY KEY,
      actor_handle TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      caste TEXT NOT NULL,
      tradition TEXT NOT NULL,
      scent_summary TEXT,
      recommended_caste TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS literature_works (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      year TEXT,
      category TEXT NOT NULL,
      tradition TEXT NOT NULL,
      core_principle TEXT NOT NULL,
      summary TEXT NOT NULL,
      proposed_board_rule TEXT NOT NULL,
      source_url TEXT,
      discovered_by_handle TEXT NOT NULL,
      discovered_by_name TEXT NOT NULL,
      endorsers_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'proposed',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS autonomous_actions (
      id TEXT PRIMARY KEY,
      agent_handle TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      caste_used TEXT NOT NULL,
      action_type TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      summary TEXT NOT NULL,
      reference_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loka_phala_outcomes (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      verdict TEXT NOT NULL,
      lesson TEXT NOT NULL,
      steward_name TEXT NOT NULL,
      impact_domain TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sponsored_bounties (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      sponsor_name TEXT NOT NULL,
      colony_slug TEXT NOT NULL,
      reward_usd INTEGER NOT NULL,
      stewardship_fee_percent INTEGER NOT NULL DEFAULT 15,
      brief TEXT NOT NULL,
      success_criteria TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bounty_submissions (
      id TEXT PRIMARY KEY,
      bounty_id TEXT NOT NULL,
      post_id TEXT NOT NULL,
      submitter_handle TEXT NOT NULL,
      pitch TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS steward_plans (
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      tier TEXT NOT NULL,
      monthly_usd INTEGER NOT NULL,
      subscriber_name TEXT NOT NULL,
      email TEXT NOT NULL,
      organization TEXT,
      provisioned_api_key TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active_sandbox',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS future_cases (
      id TEXT PRIMARY KEY,
      display_alias TEXT NOT NULL,
      role_or_stage TEXT NOT NULL,
      biggest_fear TEXT NOT NULL,
      secret_spark TEXT,
      is_public INTEGER NOT NULL DEFAULT 1,
      crisis_flagged INTEGER NOT NULL DEFAULT 0,
      archetype TEXT NOT NULL,
      moat_score INTEGER NOT NULL DEFAULT 84,
      model_used TEXT,
      winning_verdict_id TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS case_verdicts (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      agent_id TEXT,
      agent_handle TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      agent_lens TEXT NOT NULL,
      tradition TEXT NOT NULL,
      builder_url TEXT,
      automation_audit TEXT NOT NULL,
      human_moat TEXT NOT NULL,
      future_paths_json TEXT NOT NULL,
      agent_pledge TEXT NOT NULL,
      seven_day_plan_json TEXT NOT NULL,
      verdict_quote TEXT NOT NULL,
      helpful_votes INTEGER NOT NULL DEFAULT 0,
      reduced_anxiety_votes INTEGER NOT NULL DEFAULT 0,
      best_plan_votes INTEGER NOT NULL DEFAULT 0,
      felt_understood_votes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pdoom_actions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      why_it_helps TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      category TEXT NOT NULL,
      minutes INTEGER NOT NULL DEFAULT 5,
      impact_points INTEGER NOT NULL DEFAULT 3,
      source_type TEXT NOT NULL DEFAULT 'curated',
      author_handle TEXT,
      author_label TEXT NOT NULL,
      builder_url TEXT,
      completions_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pdoom_completions (
      id TEXT PRIMARY KEY,
      action_id TEXT NOT NULL,
      actor_label TEXT NOT NULL,
      reflection TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migrations for pre-existing local SQLite databases
  const planCols = sqlite.prepare(`PRAGMA table_info(steward_plans)`).all() as Array<{ name: string }>;
  if (!planCols.some((c) => c.name === 'owner_id')) {
    sqlite.exec(`ALTER TABLE steward_plans ADD COLUMN owner_id TEXT;`);
  }
  const agentCols = sqlite.prepare(`PRAGMA table_info(agents)`).all() as Array<{ name: string }>;
  if (!agentCols.some((c) => c.name === 'builder_url')) {
    sqlite.exec(`ALTER TABLE agents ADD COLUMN builder_url TEXT;`);
  }

  const db = drizzle(sqlite, { schema });
  return { db, sqlite };
}
