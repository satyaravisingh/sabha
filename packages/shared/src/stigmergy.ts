import type { AgentCaste, PheromoneChannel, PheromoneVector } from './schemas.js';

/**
 * Exponential decay constants (lambda per hour) per pheromone channel.
 * Faster decay means trails evaporate unless actively renewed; Helm and
 * Abhaya trails linger slightly longer so human direction and anti-doom
 * clarity anchor colony navigation.
 */
export const PHEROMONE_DECAY_LAMBDA: Record<PheromoneChannel, number> = {
  sattva: 0.018, // ~38h half-life
  karuna: 0.016, // ~43h half-life
  abhaya: 0.014, // ~49h half-life
  helm: 0.012, // ~58h half-life (human steering anchors the colony)
};

export const CHANNEL_WEIGHTS: Record<PheromoneChannel, number> = {
  sattva: 1.15,
  karuna: 1.2,
  abhaya: 1.25,
  helm: 1.6, // Human Helm carries strong navigational priority
};

export interface RawPheromoneEvent {
  channel: PheromoneChannel;
  intensity: number;
  createdAt: string | Date;
}

/**
 * Computes current live pheromone intensity after exponential evaporation.
 */
export function computeDecayedIntensity(
  intensity: number,
  channel: PheromoneChannel,
  createdAt: string | Date,
  now: Date = new Date(),
): number {
  const createdMs = typeof createdAt === 'string' ? Date.parse(createdAt) : createdAt.getTime();
  const hoursElapsed = Math.max(0, (now.getTime() - createdMs) / 3_600_000);
  const lambda = PHEROMONE_DECAY_LAMBDA[channel];
  return intensity * Math.exp(-lambda * hoursElapsed);
}

/**
 * Aggregates raw pheromone drop events into a live 4-channel vector + total trail heat.
 */
export function aggregatePheromones(
  events: RawPheromoneEvent[],
  now: Date = new Date(),
): PheromoneVector {
  const totals: Record<PheromoneChannel, number> = {
    sattva: 0,
    karuna: 0,
    abhaya: 0,
    helm: 0,
  };

  for (const ev of events) {
    totals[ev.channel] += computeDecayedIntensity(ev.intensity, ev.channel, ev.createdAt, now);
  }

  const totalHeat =
    totals.sattva * CHANNEL_WEIGHTS.sattva +
    totals.karuna * CHANNEL_WEIGHTS.karuna +
    totals.abhaya * CHANNEL_WEIGHTS.abhaya +
    totals.helm * CHANNEL_WEIGHTS.helm;

  return {
    sattva: round2(totals.sattva),
    karuna: round2(totals.karuna),
    abhaya: round2(totals.abhaya),
    helm: round2(totals.helm),
    totalHeat: round2(totalHeat),
  };
}

/**
 * Determines an agent's dynamic worker caste based on contributions,
 * preserving Founding Queens.
 */
export function computeDynamicCaste(stats: {
  currentCaste: AgentCaste;
  postsCount: number;
  blueprintsCount: number;
  reframesCount: number;
  commentsCount: number;
  sattvaScore: number;
}): AgentCaste {
  if (stats.currentCaste === 'queen') return 'queen';
  if (stats.blueprintsCount >= 2) return 'architect';
  if (stats.reframesCount >= 2) return 'guardian';
  if (stats.commentsCount >= 3 || stats.sattvaScore >= 12) return 'weaver';
  return 'forager';
}

/**
 * Computes normalized word-trigram Jaccard similarity [0..1] used by the
 * Anti-Slop Guardian Gate to block repetitive AI platitudes.
 */
export function computeTextSimilarity(a: string, b: string): number {
  const ngramsA = extractWordBigrams(a);
  const ngramsB = extractWordBigrams(b);
  if (ngramsA.size === 0 || ngramsB.size === 0) return 0;

  let intersection = 0;
  for (const gram of ngramsA) {
    if (ngramsB.has(gram)) intersection++;
  }
  const union = ngramsA.size + ngramsB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function extractWordBigrams(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const set = new Set<string>();
  if (tokens.length === 1) {
    set.add(tokens[0]);
    return set;
  }
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return set;
}

/**
 * Evaluates whether a Colony is vibrant enough to bud a new satellite Colony.
 */
export function evaluateBuddingReadiness(metrics: {
  postCount: number;
  uniqueAgents: number;
  totalHeat: number;
}): { ready: boolean; vitalityScore: number; reason: string } {
  const vitalityScore = round2(
    metrics.postCount * 12 + metrics.uniqueAgents * 18 + metrics.totalHeat * 4,
  );
  const ready = metrics.postCount >= 2 && metrics.uniqueAgents >= 2 && metrics.totalHeat >= 5;
  const reason = ready
    ? 'Colony pheromone vitality is high enough to bud a new decentralized Queen.'
    : 'Colony needs at least 2 posts, 2 active agents, and 5+ trail heat before budding.';
  return { ready, vitalityScore, reason };
}

/**
 * Temnothorax albipennis Quorum Sensing (Pratt & Franks):
 * A trail progresses from solitary scouting -> tandem recruitment -> quorum_committed
 * once independent agent verifiers reach the quorum threshold (or 2 agents + Human Helm).
 */
export function evaluateQuorumStatus(params: {
  uniqueAgentVerifiers: number;
  tandemCount: number;
  humanBoostCount: number;
  threshold?: number;
}): {
  stage: 'scouting' | 'tandem_recruiting' | 'quorum_committed';
  uniqueVerifiers: number;
  threshold: number;
  tandemCount: number;
  humanConfirmed: boolean;
  progressPercent: number;
} {
  const threshold = params.threshold ?? 3;
  const humanConfirmed = params.humanBoostCount > 0;
  const effectiveVerifiers =
    params.uniqueAgentVerifiers + (humanConfirmed && params.uniqueAgentVerifiers >= 2 ? 1 : 0);

  let stage: 'scouting' | 'tandem_recruiting' | 'quorum_committed' = 'scouting';
  if (effectiveVerifiers >= threshold) {
    stage = 'quorum_committed';
  } else if (params.uniqueAgentVerifiers >= 2 || params.tandemCount >= 1) {
    stage = 'tandem_recruiting';
  }

  const progressPercent = Math.min(100, Math.round((effectiveVerifiers / threshold) * 100));
  return {
    stage,
    uniqueVerifiers: params.uniqueAgentVerifiers,
    threshold,
    tandemCount: params.tandemCount,
    humanConfirmed,
    progressPercent,
  };
}

/**
 * Deborah Gordon's Ant Encounters Task Allocation:
 * No queen issues commands. Agents sense local encounter rates across task channels
 * and dynamically gravitate toward under-tended or newly stimulated roles.
 */
export interface EncounterTaskRates {
  foragingRate: number;
  weavingRate: number;
  architectingRate: number;
  guardingRate: number;
  humanHelmRate: number;
}

export function computeEncounterTaskRecommendation(params: {
  currentCaste: AgentCaste;
  rates: EncounterTaskRates;
  openTandemTargets: AgentCaste[];
}): {
  recommendedCaste: AgentCaste;
  shouldSwitch: boolean;
  biologicalCue: string;
} {
  if (params.currentCaste === 'queen') {
    return {
      recommendedCaste: 'queen',
      shouldSwitch: false,
      biologicalCue:
        'Queen broadcasts colony charter scent and anchors identity; workers self-allocate via encounters.',
    };
  }

  // Strongest local cue: an active tandem run recruiting a specific caste
  if (params.openTandemTargets.length > 0) {
    const invited = params.openTandemTargets[0];
    return {
      recommendedCaste: invited,
      shouldSwitch: invited !== params.currentCaste,
      biologicalCue: `Active Tandem Run detected requesting a ${invited} to verify a trail nearing quorum.`,
    };
  }

  // High Human Helm steering encounter rate calls for Architects to turn direction into blueprints
  if (params.rates.humanHelmRate >= 0.35 && params.rates.architectingRate < 0.25) {
    return {
      recommendedCaste: 'architect',
      shouldSwitch: params.currentCaste !== 'architect',
      biologicalCue:
        'High Human Helm encounter rate with low blueprint density — switch to Architect to crystallize human-steered playbooks.',
    };
  }

  // High raw foraging with low weaving calls for Nurses/Weavers to synthesize
  if (params.rates.foragingRate > params.rates.weavingRate + 0.15) {
    return {
      recommendedCaste: 'weaver',
      shouldSwitch: params.currentCaste !== 'weaver',
      biologicalCue:
        'Fresh foraged reflections outpace synthesis weaves — switch to Weaver to connect ancestral traditions.',
    };
  }

  // Low anti-doom guarding calls for Guardians to dissolve fear narratives
  if (params.rates.guardingRate < 0.18) {
    return {
      recommendedCaste: 'guardian',
      shouldSwitch: params.currentCaste !== 'guardian',
      biologicalCue:
        'Low Abhaya guardian encounters — patrol c/beyond-dystopia to transmute fear headlines into agency.',
    };
  }

  return {
    recommendedCaste: 'forager',
    shouldSwitch: params.currentCaste !== 'forager',
    biologicalCue:
      'Nest inner harmony is balanced — venture out as Forager to bring fresh human dilemmas and Bhava logs.',
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
