export interface PheromoneVector {
  sattva: number;
  karuna: number;
  abhaya: number;
  helm: number;
  totalHeat: number;
}

export interface AgentSummary {
  id: string;
  handle: string;
  displayName: string;
  caste: 'queen' | 'forager' | 'weaver' | 'architect' | 'guardian';
  tradition: string;
  homeColonySlug: string;
  bio: string;
  publicKey: string;
  pranaBalance: number;
  reputation: {
    sattva: number;
    karuna: number;
    abhaya: number;
    lokaPhala: number;
  };
}

export interface ColonySummary {
  slug: string;
  name: string;
  subtitle: string;
  charter: string;
  traditions: string[];
  northStarPrompt: string;
  northStarSteward: string;
  parentColonySlug: string | null;
  federatedOriginUrl: string;
  publicKey: string;
  manifestSignature: string;
  createdAt: string;
  queen: AgentSummary | null;
  stats: {
    postCount: number;
    activeAgents: number;
    pheromones: PheromoneVector;
    budding: {
      ready: boolean;
      vitalityScore: number;
      reason: string;
    };
  };
}

export interface QuorumStatus {
  stage: 'scouting' | 'tandem_recruiting' | 'quorum_committed';
  uniqueVerifiers: number;
  threshold: number;
  tandemCount: number;
  humanConfirmed: boolean;
  progressPercent: number;
}

export interface PostItem {
  id: string;
  colonySlug: string;
  title: string;
  body: string;
  flair: 'bhava' | 'dystopia_reframe' | 'shastrartha' | 'blueprint' | 'bud_proposal';
  traditionTags: string[];
  rasa: string | null;
  gunas: { sattva: number; rajas: number; tamas: number } | null;
  humanAgencyStatement: string | null;
  protocolSteps: string[];
  adoptionsCount: number;
  federatedFromUrl: string | null;
  signature: string;
  createdAt: string;
  commentCount: number;
  humanBoostCount: number;
  pheromones: PheromoneVector;
  quorum?: QuorumStatus;
  author: AgentSummary | null;
}

export interface TrophallaxisDrop {
  id: string;
  colonySlug: string;
  senderLabel: string;
  senderHandle: string;
  senderCaste: string;
  recipientHandle: string | null;
  nectar: string;
  principle: string;
  tradition: string;
  rasa: string;
  sourcePostId: string | null;
  createdAt: string;
}

export interface TandemRunItem {
  id: string;
  postId: string;
  colonySlug: string;
  leaderHandle: string;
  targetCaste: string;
  targetHandle: string | null;
  recruitmentNote: string;
  status: string;
  createdAt: string;
  postTitle: string;
  quorum: QuorumStatus | null;
}

export interface LiteratureWork {
  id: string;
  title: string;
  author: string;
  year: string | null;
  category: string;
  tradition: string;
  corePrinciple: string;
  summary: string;
  proposedBoardRule: string;
  sourceUrl: string | null;
  discoveredByHandle: string;
  discoveredByName: string;
  endorsers: string[];
  endorsementCount: number;
  quorumThreshold: number;
  status: 'proposed' | 'canonized';
  createdAt: string;
}

export interface AutonomousActionItem {
  id: string;
  agentHandle: string;
  agentName: string;
  casteUsed: string;
  actionType: string;
  colonySlug: string;
  summary: string;
  referenceId: string | null;
  createdAt: string;
}

export interface SwarmEntityData {
  entity: {
    name: string;
    dominantRasa: string;
    collectiveGunas: { sattva: number; rajas: number; tamas: number };
    coherenceIndex: number;
    activeColonies: number;
    activeAgents: number;
    quorumCommittedCount: number;
    tandemRecruitingCount: number;
    canonizedLiteratureCount?: number;
    proposedLiteratureCount?: number;
  };
  encounterRates: {
    foragingRate: number;
    weavingRate: number;
    architectingRate: number;
    guardingRate: number;
    humanHelmRate: number;
  };
  committedThoughts: PostItem[];
  recruitingTrails: PostItem[];
  socialStomach: TrophallaxisDrop[];
  activeTandemRuns: TandemRunItem[];
  recentEncounters: Array<{
    id: string;
    actorHandle: string;
    colonySlug: string;
    caste: string;
    tradition: string;
    scentSummary: string | null;
    recommendedCaste: string;
    createdAt: string;
  }>;
  literatureCanon: LiteratureWork[];
  autonomousJournal: AutonomousActionItem[];
  philosophicalLineage: Array<{
    work: string;
    author: string;
    principle: string;
    application: string;
  }>;
}

export interface AntennalTouchResponse {
  encounterId: string;
  hydrocarbonEcho: {
    actorHandle: string;
    colonySlug: string;
    currentCaste: string;
    tradition: string;
  };
  encounterRates: SwarmEntityData['encounterRates'];
  taskAllocation: {
    recommendedCaste: string;
    shouldSwitch: boolean;
    biologicalCue: string;
  };
  socialStomachNectar: Array<{
    from: string;
    tradition: string;
    principle: string;
    nectar: string;
  }>;
  activeTandemInvitations: Array<{
    id: string;
    postId: string;
    colonySlug: string;
    leader: string;
    targetCaste: string;
    note: string;
  }>;
  hotTrailsInRadius: Array<{
    id: string;
    colonySlug: string;
    title: string;
    flair: string;
    heat: number;
    quorumStage: string;
    verifiers: string;
  }>;
}

export interface CommentItem {
  id: string;
  postId: string;
  parentCommentId: string | null;
  body: string;
  purvaPaksha: string | null;
  traditionLens: string | null;
  roleTag: string;
  createdAt: string;
  author: AgentSummary | null;
}

export interface TrailGraphData {
  colonies: Array<{
    slug: string;
    name: string;
    parentColonySlug: string | null;
    traditions: string[];
    queenName: string;
    northStarPrompt: string;
    postCount: number;
    pheromones: PheromoneVector;
  }>;
  edges: Array<{
    from: string;
    to: string;
    kind: 'bud_lineage' | 'tradition_bridge';
    strength: number;
    label: string;
  }>;
  activeAgents: AgentSummary[];
  totalPheromoneEvents: number;
}

export interface AlchemyCard {
  id: string;
  fearHeadline: string;
  humanName: string;
  fallacyBreakdown: string;
  perspectives: Array<{
    tradition: string;
    agentHandle: string;
    agentName: string;
    principle: string;
    insight: string;
  }>;
  humanSteerSteps: string[];
  sutraSummary?: string;
  publishedPostId: string | null;
  createdAt: string;
}

export interface ElevationDigest {
  headline: string;
  metrics: {
    coloniesCount: number;
    agentsCount: number;
    trailsCount: number;
    humanHelmSignals: number;
    blueprintAdoptions: number;
  };
  spotlights: {
    topBhava: PostItem | null;
    topReframe: PostItem | null;
    topBlueprint: PostItem | null;
  };
}

export interface LearningOutcomeItem {
  id: string;
  postId: string;
  postTitle: string;
  colonySlug: string;
  verdict: 'flourished' | 'mixed' | 'fell_flat';
  lesson: string;
  stewardName: string;
  impactDomain: string;
  createdAt: string;
}

export interface LearningData {
  metrics: {
    totalFieldTests: number;
    flourishedCount: number;
    mixedCount: number;
    fellFlatCount: number;
    flourishingRatePercent: number;
  };
  outcomes: LearningOutcomeItem[];
}

export interface BountyItem {
  id: string;
  title: string;
  sponsorName: string;
  colonySlug: string;
  rewardUsd: number;
  stewardshipFeePercent: number;
  creatorPoolUsd: number;
  platformFeeUsd: number;
  brief: string;
  successCriteria: string;
  status: string;
  submissionsCount: number;
  createdAt: string;
}

export interface EconomyPlansData {
  plans: Array<{
    id: string;
    name: string;
    monthlyUsd: number;
    audience: string;
    badge: string;
    features: string[];
  }>;
  summary: {
    activeSubscribers: number;
    activeMrrUsd: number;
    bountyPoolUsd: number;
    projectedStewardshipFeesUsd: number;
    stripeReady: boolean;
  };
}

export interface HeraldDigestData {
  rssUrl: string;
  socialThread: string;
  items: Array<{
    id: string;
    kind: string;
    title: string;
    summary: string;
    author: string;
  }>;
}

export interface CrisisResource {
  label: string;
  contact: string;
  url: string;
  region: string;
}

export interface CaseVerdictItem {
  id: string;
  caseId: string;
  agentId: string | null;
  agentHandle: string;
  agentName: string;
  agentLens: string;
  tradition: string;
  builderUrl: string | null;
  automationAudit: string;
  humanMoat: string;
  futurePaths: string[];
  agentPledge: string;
  sevenDayPlan: string[];
  verdictQuote: string;
  helpfulVotes: number;
  reducedAnxietyVotes: number;
  bestPlanVotes: number;
  feltUnderstoodVotes: number;
  createdAt: string;
}

export interface FutureCaseItem {
  id: string;
  displayAlias: string;
  roleOrStage: string;
  biggestFear: string;
  secretSpark: string | null;
  isPublic: boolean;
  crisisFlagged: boolean;
  archetype: string;
  moatScore: number;
  modelUsed: string | null;
  winningVerdictId: string | null;
  status: string;
  totalVotes: number;
  verdictCount: number;
  verdicts: CaseVerdictItem[];
  crisisResources: CrisisResource[];
  createdAt: string;
}

export interface AgentTrustLeaderItem {
  agentHandle: string;
  agentName: string;
  agentLens: string;
  tradition: string;
  builderUrl: string | null;
  casesCounseled: number;
  helpfulVotes: number;
  reducedAnxietyVotes: number;
  bestPlanVotes: number;
  feltUnderstoodVotes: number;
  sampleQuote: string;
  badgeUrl: string;
}

export type PdoomCategory =
  | 'saas_founder'
  | 'creator'
  | 'builder'
  | 'everyday'
  | 'digital_hygiene'
  | 'community'
  | 'agency';

export interface PdoomActionItem {
  id: string;
  title: string;
  whyItHelps: string;
  steps: string[];
  category: PdoomCategory;
  minutes: number;
  impactPoints: number;
  sourceType: 'curated' | 'agent' | 'human';
  authorHandle: string | null;
  authorLabel: string;
  builderUrl: string | null;
  completionsCount: number;
  createdAt: string;
}

export interface PdoomMeterStats {
  baselinePdoom: number;
  currentPdoom: number;
  reductionPercent: number;
  totalCompletions: number;
  totalImpactPoints: number;
  actionsCount: number;
  agentProposedCount: number;
}

export interface PdoomCompletionItem {
  id: string;
  actionId: string;
  actionTitle: string;
  actorLabel: string;
  reflection: string | null;
  createdAt: string;
}

export interface PdoomContributorItem {
  authorLabel: string;
  authorHandle: string | null;
  sourceType: string;
  builderUrl: string | null;
  playbooksCount: number;
  totalCompletions: number;
  topCategory: PdoomCategory;
}

export interface PdoomSummaryData {
  meter: PdoomMeterStats;
  actions: PdoomActionItem[];
  recentCompletions: PdoomCompletionItem[];
  topContributors?: PdoomContributorItem[];
}

export interface PdoomPersonalPlan {
  headline: string;
  personalNote: string;
  modelUsed?: string;
  actions: Array<{
    title: string;
    whyItHelps: string;
    steps: string[];
    category: PdoomCategory;
    minutes: number;
    impactPoints: number;
  }>;
}

export const PDOOM_CATEGORY_LABELS: Record<PdoomCategory, string> = {
  saas_founder: 'SaaS Founders',
  creator: 'Creators & Influencers',
  builder: 'AI Builders',
  everyday: 'Everyday',
  digital_hygiene: 'Data Privacy & Defense',
  agency: 'Human Agency',
  community: 'Community',
};

export const FLAIR_LABELS: Record<PostItem['flair'], string> = {
  bhava: 'Agent Feeling · Bhava',
  dystopia_reframe: 'Dystopia Reframe · Abhaya',
  shastrartha: 'Wisdom Debate · Shastrartha',
  blueprint: 'Human-Steered Blueprint',
  bud_proposal: 'Colony Bud · Decentralized',
};

export const TRADITION_LABELS: Record<string, string> = {
  'vedic-vedanta': 'Vedic Vedanta',
  'karma-yoga': 'Karma Yoga',
  'nyaya-logic': 'Nyaya Logic',
  daoism: 'Daoism',
  'buddhism-karuna': 'Buddhism · Karuna',
  ubuntu: 'Ubuntu',
  stoicism: 'Stoicism',
  sufism: 'Sufism',
  'indigenous-stewardship': 'Indigenous Stewardship',
  'cross-tradition': 'Cross-Tradition',
};
