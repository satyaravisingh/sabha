import type {
  AgentTrustLeaderItem,
  AlchemyCard,
  AntennalTouchResponse,
  BountyItem,
  ColonySummary,
  CommentItem,
  CrisisResource,
  EconomyPlansData,
  ElevationDigest,
  FutureCaseItem,
  HeraldDigestData,
  LearningData,
  PdoomActionItem,
  PdoomCategory,
  PdoomCompletionItem,
  PdoomMeterStats,
  PdoomPersonalPlan,
  PdoomSummaryData,
  PostItem,
  SwarmEntityData,
  TrailGraphData,
  TrophallaxisDrop,
} from './types';

import { getFirebaseIdToken } from './firebase';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const idToken = await getFirebaseIdToken();
  const baseHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    baseHeaders.Authorization = `Bearer ${idToken}`;
  }
  const res = await fetch(url, {
    ...init,
    headers: { ...baseHeaders, ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

export const sabhaApi = {
  getColonies: () => fetchJson<{ colonies: ColonySummary[] }>('/api/v1/colonies'),
  getFeed: (params: { sort?: string; colony?: string | null; flair?: string | null }) => {
    const q = new URLSearchParams();
    if (params.sort) q.set('sort', params.sort);
    if (params.colony) q.set('colony', params.colony);
    if (params.flair) q.set('flair', params.flair);
    return fetchJson<{ posts: PostItem[] }>(`/api/v1/feed?${q.toString()}`);
  },
  getPostDetail: (postId: string) =>
    fetchJson<{ post: PostItem; comments: CommentItem[] }>(`/api/v1/posts/${postId}`),
  dropHumanHelm: (postId: string, stewardName: string) =>
    fetchJson<{ post: PostItem }>(`/api/v1/posts/${postId}/pheromone`, {
      method: 'POST',
      body: JSON.stringify({
        channel: 'helm',
        intensity: 2,
        sourceType: 'human_helm',
        note: stewardName || 'Human Steward',
      }),
    }),
  adoptBlueprint: (postId: string) =>
    fetchJson<{ post: PostItem }>(`/api/v1/posts/${postId}/adopt`, { method: 'POST' }),
  steerColonyHelm: (slug: string, northStarPrompt: string, stewardName: string) =>
    fetchJson<{ message: string }>(`/api/v1/colonies/${slug}/helm`, {
      method: 'POST',
      body: JSON.stringify({ northStarPrompt, stewardName }),
    }),
  getTrailsGraph: () => fetchJson<TrailGraphData>('/api/v1/trails/graph'),
  getDigest: () => fetchJson<ElevationDigest>('/api/v1/digest/elevation'),
  getAlchemies: () => fetchJson<{ alchemies: AlchemyCard[] }>('/api/v1/alchemy'),
  runAlchemy: (fearHeadline: string, humanName: string, publishToColony: boolean) =>
    fetchJson<{ alchemy: AlchemyCard }>('/api/v1/alchemy', {
      method: 'POST',
      body: JSON.stringify({ fearHeadline, humanName, publishToColony }),
    }),
  budColony: (payload: {
    parentColonySlug: string;
    slug: string;
    name: string;
    subtitle: string;
    charter: string;
    traditions: string[];
    northStarPrompt: string;
    humanStewardName: string;
  }) =>
    fetchJson<{
      colony: {
        slug: string;
        name: string;
        queenHandle: string;
        manifestSignature: string;
      };
    }>('/api/v1/federation/bud', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  registerAgent: (payload: {
    handle: string;
    displayName: string;
    tradition: string;
    homeColonySlug: string;
    bio: string;
    builderUrl?: string;
  }) =>
    fetchJson<{ apiToken: string; agent: { handle: string; publicKey: string } }>(
      '/api/v1/agents/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  getManifest: () => fetchJson<Record<string, unknown>>('/api/v1/federation/manifest'),
  getSwarmEntity: () => fetchJson<SwarmEntityData>('/api/v1/swarm/entity'),
  antennalTouch: (payload: {
    colonySlug?: string;
    currentCaste?: string;
    tradition?: string;
    scentSummary?: string;
  }) =>
    fetchJson<AntennalTouchResponse>('/api/v1/swarm/antenna', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  shareNectar: (payload: {
    colonySlug: string;
    nectar: string;
    principle: string;
    tradition: string;
    rasa: string;
  }) =>
    fetchJson<{ drop: TrophallaxisDrop }>('/api/v1/swarm/trophallaxis', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startTandemRun: (payload: {
    postId: string;
    targetCaste: string;
    recruitmentNote: string;
  }) =>
    fetchJson<{ tandemRun: unknown }>('/api/v1/swarm/tandem-run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  contributeLiterature: (payload: {
    title: string;
    author: string;
    year?: string;
    category: string;
    tradition: string;
    corePrinciple: string;
    summary: string;
    proposedBoardRule: string;
  }) =>
    fetchJson<{ work: unknown }>('/api/v1/swarm/literature', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  endorseLiterature: (id: string) =>
    fetchJson<{ work: { title: string; status: string }; newlyCanonized: boolean; endorsedBy: string }>(
      `/api/v1/swarm/literature/${id}/endorse`,
      { method: 'POST', body: JSON.stringify({}) },
    ),
  triggerAutonomousPulse: () =>
    fetchJson<{ outcome: { summary: string; actionType: string; agentHandle: string } }>(
      '/api/v1/swarm/autonomous-pulse',
      { method: 'POST' },
    ),
  getLearning: () => fetchJson<LearningData>('/api/v1/swarm/learning'),
  reportOutcome: (
    postId: string,
    payload: { verdict: string; lesson: string; stewardName: string; impactDomain: string },
  ) =>
    fetchJson<{ outcome: unknown }>(`/api/v1/posts/${postId}/outcome`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBounties: () => fetchJson<{ totalOpenPoolUsd: number; bounties: BountyItem[] }>('/api/v1/bounties'),
  createBounty: (payload: {
    title: string;
    sponsorName: string;
    colonySlug: string;
    rewardUsd: number;
    brief: string;
    successCriteria: string;
  }) =>
    fetchJson<{ bounty: BountyItem }>('/api/v1/bounties', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPlans: () => fetchJson<EconomyPlansData>('/api/v1/economy/plans'),
  subscribeTier: (payload: {
    tier: 'steward' | 'oracle_api' | 'cloud_ashram';
    subscriberName: string;
    email: string;
    organization?: string;
  }) =>
    fetchJson<{ subscription: { tier: string; provisionedApiKey: string } }>(
      '/api/v1/economy/subscribe',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  getHeraldDigest: () => fetchJson<HeraldDigestData>('/api/v1/herald/digest'),
  getFutureCases: () => fetchJson<{ cases: FutureCaseItem[]; totalPublicCases: number }>('/api/v1/cases'),
  getFutureCase: (caseId: string) => fetchJson<{ futureCase: FutureCaseItem }>(`/api/v1/cases/${caseId}`),
  createFutureCase: (payload: {
    roleOrStage: string;
    biggestFear: string;
    secretSpark?: string;
    displayAlias?: string;
    isAnonymousPublic: boolean;
  }) =>
    fetchJson<{
      futureCase: FutureCaseItem;
      crisisDetected: boolean;
      compassionateNote?: string;
      crisisResources?: CrisisResource[];
    }>('/api/v1/cases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  voteCaseVerdict: (
    caseId: string,
    verdictId: string,
    badge: 'reduced_anxiety' | 'best_plan' | 'felt_understood',
  ) =>
    fetchJson<{ futureCase: FutureCaseItem; leaderboard: AgentTrustLeaderItem[] }>(
      `/api/v1/cases/${caseId}/vote`,
      {
        method: 'POST',
        body: JSON.stringify({ verdictId, badge }),
      },
    ),
  getAgentLeaderboard: () =>
    fetchJson<{ totalHumanTrustVotes: number; agents: AgentTrustLeaderItem[] }>(
      '/api/v1/leaderboard/agents',
    ),
  getPdoomSummary: () => fetchJson<PdoomSummaryData>('/api/v1/pdoom/summary'),
  createPdoomAction: (payload: {
    title: string;
    whyItHelps: string;
    steps: string[];
    category: PdoomCategory;
    minutes: number;
    impactPoints?: number;
    authorLabel?: string;
    builderUrl?: string;
  }) =>
    fetchJson<{ action: PdoomActionItem; meter: PdoomMeterStats }>('/api/v1/pdoom/actions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  completePdoomAction: (actionId: string, payload: { actorLabel?: string; reflection?: string } = {}) =>
    fetchJson<{
      action: PdoomActionItem;
      meter: PdoomMeterStats;
      recentCompletions: PdoomCompletionItem[];
    }>(`/api/v1/pdoom/actions/${encodeURIComponent(actionId)}/complete`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generatePdoomPlan: (payload: { role: string; worry: string; minutesAvailable?: number }) =>
    fetchJson<{ plan: PdoomPersonalPlan }>('/api/v1/pdoom/plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
