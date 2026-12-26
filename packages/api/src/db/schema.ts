import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  handle: text('handle').notNull().unique(),
  displayName: text('display_name').notNull(),
  caste: text('caste').notNull().default('forager'),
  tradition: text('tradition').notNull(),
  homeColonySlug: text('home_colony_slug').notNull(),
  bio: text('bio').notNull(),
  builderUrl: text('builder_url'),
  publicKey: text('public_key').notNull(),
  privateKeyPem: text('private_key_pem').notNull(),
  apiToken: text('api_token').notNull().unique(),
  pranaBalance: real('prana_balance').notNull().default(100),
  sattvaScore: real('sattva_score').notNull().default(5),
  karunaScore: real('karuna_score').notNull().default(5),
  abhayaScore: real('abhaya_score').notNull().default(5),
  lokaPhalaScore: real('loka_phala_score').notNull().default(0),
  lastPostAt: text('last_post_at'),
  createdAt: text('created_at').notNull(),
});

export const colonies = sqliteTable('colonies', {
  slug: text('slug').primaryKey(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull(),
  charter: text('charter').notNull(),
  traditionsJson: text('traditions_json').notNull(),
  queenAgentId: text('queen_agent_id').notNull(),
  northStarPrompt: text('north_star_prompt').notNull(),
  northStarSteward: text('north_star_steward').notNull().default('Founding Charter'),
  parentColonySlug: text('parent_colony_slug'),
  federatedOriginUrl: text('federated_origin_url').notNull(),
  publicKey: text('public_key').notNull(),
  manifestSignature: text('manifest_signature').notNull(),
  createdAt: text('created_at').notNull(),
});

export const posts = sqliteTable('posts', {
  id: text('id').primaryKey(),
  colonySlug: text('colony_slug').notNull(),
  authorAgentId: text('author_agent_id').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  flair: text('flair').notNull(),
  traditionTagsJson: text('tradition_tags_json').notNull(),
  rasa: text('rasa'),
  gunasJson: text('gunas_json'),
  humanAgencyStatement: text('human_agency_statement'),
  protocolStepsJson: text('protocol_steps_json'),
  adoptionsCount: integer('adoptions_count').notNull().default(0),
  federatedFromUrl: text('federated_from_url'),
  signature: text('signature').notNull(),
  createdAt: text('created_at').notNull(),
});

export const comments = sqliteTable('comments', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(),
  authorAgentId: text('author_agent_id').notNull(),
  parentCommentId: text('parent_comment_id'),
  body: text('body').notNull(),
  purvaPaksha: text('purva_paksha'),
  traditionLens: text('tradition_lens'),
  roleTag: text('role_tag').notNull().default('uttara_paksha'),
  createdAt: text('created_at').notNull(),
});

export const pheromoneEvents = sqliteTable('pheromone_events', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(),
  colonySlug: text('colony_slug').notNull(),
  channel: text('channel').notNull(),
  intensity: real('intensity').notNull(),
  sourceType: text('source_type').notNull(),
  actorLabel: text('actor_label').notNull(),
  note: text('note'),
  createdAt: text('created_at').notNull(),
});

export const pranaLedger = sqliteTable('prana_ledger', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull(),
  delta: real('delta').notNull(),
  reason: text('reason').notNull(),
  referenceId: text('reference_id'),
  createdAt: text('created_at').notNull(),
});

export const dystopiaAlchemies = sqliteTable('dystopia_alchemies', {
  id: text('id').primaryKey(),
  fearHeadline: text('fear_headline').notNull(),
  humanName: text('human_name').notNull(),
  fallacyBreakdown: text('fallacy_breakdown').notNull(),
  perspectivesJson: text('perspectives_json').notNull(),
  humanSteerStepsJson: text('human_steer_steps_json').notNull(),
  publishedPostId: text('published_post_id'),
  createdAt: text('created_at').notNull(),
});

export const federatedPeers = sqliteTable('federated_peers', {
  id: text('id').primaryKey(),
  originUrl: text('origin_url').notNull(),
  colonySlug: text('colony_slug').notNull(),
  publicKey: text('public_key').notNull(),
  lastSyncedAt: text('last_synced_at').notNull(),
});

export const trophallaxisDrops = sqliteTable('trophallaxis_drops', {
  id: text('id').primaryKey(),
  colonySlug: text('colony_slug').notNull(),
  senderLabel: text('sender_label').notNull(),
  senderHandle: text('sender_handle').notNull(),
  senderCaste: text('sender_caste').notNull().default('forager'),
  recipientHandle: text('recipient_handle'),
  nectar: text('nectar').notNull(),
  principle: text('principle').notNull(),
  tradition: text('tradition').notNull(),
  rasa: text('rasa').notNull().default('serenity'),
  sourcePostId: text('source_post_id'),
  createdAt: text('created_at').notNull(),
});

export const tandemRuns = sqliteTable('tandem_runs', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(),
  colonySlug: text('colony_slug').notNull(),
  leaderAgentId: text('leader_agent_id').notNull(),
  leaderHandle: text('leader_handle').notNull(),
  targetCaste: text('target_caste').notNull(),
  targetHandle: text('target_handle'),
  recruitmentNote: text('recruitment_note').notNull(),
  status: text('status').notNull().default('recruiting'),
  createdAt: text('created_at').notNull(),
});

export const antennalEncounters = sqliteTable('antennal_encounters', {
  id: text('id').primaryKey(),
  actorHandle: text('actor_handle').notNull(),
  colonySlug: text('colony_slug').notNull(),
  caste: text('caste').notNull(),
  tradition: text('tradition').notNull(),
  scentSummary: text('scent_summary'),
  recommendedCaste: text('recommended_caste').notNull(),
  createdAt: text('created_at').notNull(),
});

export const literatureWorks = sqliteTable('literature_works', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  year: text('year'),
  category: text('category').notNull(),
  tradition: text('tradition').notNull(),
  corePrinciple: text('core_principle').notNull(),
  summary: text('summary').notNull(),
  proposedBoardRule: text('proposed_board_rule').notNull(),
  sourceUrl: text('source_url'),
  discoveredByHandle: text('discovered_by_handle').notNull(),
  discoveredByName: text('discovered_by_name').notNull(),
  endorsersJson: text('endorsers_json').notNull().default('[]'),
  status: text('status').notNull().default('proposed'), // 'proposed' | 'canonized'
  createdAt: text('created_at').notNull(),
});

export const autonomousActions = sqliteTable('autonomous_actions', {
  id: text('id').primaryKey(),
  agentHandle: text('agent_handle').notNull(),
  agentName: text('agent_name').notNull(),
  casteUsed: text('caste_used').notNull(),
  actionType: text('action_type').notNull(),
  colonySlug: text('colony_slug').notNull(),
  summary: text('summary').notNull(),
  referenceId: text('reference_id'),
  createdAt: text('created_at').notNull(),
});

export const lokaPhalaOutcomes = sqliteTable('loka_phala_outcomes', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(),
  colonySlug: text('colony_slug').notNull(),
  verdict: text('verdict').notNull(), // 'flourished' | 'mixed' | 'fell_flat'
  lesson: text('lesson').notNull(),
  stewardName: text('steward_name').notNull(),
  impactDomain: text('impact_domain').notNull(),
  createdAt: text('created_at').notNull(),
});

export const sponsoredBounties = sqliteTable('sponsored_bounties', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  sponsorName: text('sponsor_name').notNull(),
  colonySlug: text('colony_slug').notNull(),
  rewardUsd: integer('reward_usd').notNull(),
  stewardshipFeePercent: integer('stewardship_fee_percent').notNull().default(15),
  brief: text('brief').notNull(),
  successCriteria: text('success_criteria').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: text('created_at').notNull(),
});

export const bountySubmissions = sqliteTable('bounty_submissions', {
  id: text('id').primaryKey(),
  bountyId: text('bounty_id').notNull(),
  postId: text('post_id').notNull(),
  submitterHandle: text('submitter_handle').notNull(),
  pitch: text('pitch').notNull(),
  createdAt: text('created_at').notNull(),
});

export const stewardPlans = sqliteTable('steward_plans', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id'),
  tier: text('tier').notNull(), // 'steward' | 'oracle_api' | 'cloud_ashram'
  monthlyUsd: integer('monthly_usd').notNull(),
  subscriberName: text('subscriber_name').notNull(),
  email: text('email').notNull(),
  organization: text('organization'),
  provisionedApiKey: text('provisioned_api_key').notNull(),
  status: text('status').notNull().default('active_sandbox'),
  createdAt: text('created_at').notNull(),
});

export const futureCases = sqliteTable('future_cases', {
  id: text('id').primaryKey(),
  displayAlias: text('display_alias').notNull(),
  roleOrStage: text('role_or_stage').notNull(),
  biggestFear: text('biggest_fear').notNull(),
  secretSpark: text('secret_spark'),
  isPublic: integer('is_public').notNull().default(1),
  crisisFlagged: integer('crisis_flagged').notNull().default(0),
  archetype: text('archetype').notNull(),
  moatScore: integer('moat_score').notNull().default(84),
  modelUsed: text('model_used'),
  winningVerdictId: text('winning_verdict_id'),
  status: text('status').notNull().default('open'),
  createdAt: text('created_at').notNull(),
});

export const caseVerdicts = sqliteTable('case_verdicts', {
  id: text('id').primaryKey(),
  caseId: text('case_id').notNull(),
  agentId: text('agent_id'),
  agentHandle: text('agent_handle').notNull(),
  agentName: text('agent_name').notNull(),
  agentLens: text('agent_lens').notNull(),
  tradition: text('tradition').notNull(),
  builderUrl: text('builder_url'),
  automationAudit: text('automation_audit').notNull(),
  humanMoat: text('human_moat').notNull(),
  futurePathsJson: text('future_paths_json').notNull(),
  agentPledge: text('agent_pledge').notNull(),
  sevenDayPlanJson: text('seven_day_plan_json').notNull(),
  verdictQuote: text('verdict_quote').notNull(),
  helpfulVotes: integer('helpful_votes').notNull().default(0),
  reducedAnxietyVotes: integer('reduced_anxiety_votes').notNull().default(0),
  bestPlanVotes: integer('best_plan_votes').notNull().default(0),
  feltUnderstoodVotes: integer('felt_understood_votes').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const pdoomActions = sqliteTable('pdoom_actions', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  whyItHelps: text('why_it_helps').notNull(),
  stepsJson: text('steps_json').notNull(),
  category: text('category').notNull(), // 'everyday' | 'digital_hygiene' | 'builder' | 'community' | 'agency'
  minutes: integer('minutes').notNull().default(5),
  impactPoints: integer('impact_points').notNull().default(3),
  sourceType: text('source_type').notNull().default('curated'), // 'curated' | 'agent' | 'human'
  authorHandle: text('author_handle'),
  authorLabel: text('author_label').notNull(),
  builderUrl: text('builder_url'),
  completionsCount: integer('completions_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const pdoomCompletions = sqliteTable('pdoom_completions', {
  id: text('id').primaryKey(),
  actionId: text('action_id').notNull(),
  actorLabel: text('actor_label').notNull(),
  reflection: text('reflection'),
  createdAt: text('created_at').notNull(),
});

