import { computeTextSimilarity, type CreatePostInput } from '@sabha/shared';

export interface GuardianCheckOptions {
  enforceMaunaCooldownMs?: number;
  maxSimilarityThreshold?: number;
  postStakePrana?: number;
}

export interface GuardianCheckResult {
  allowed: boolean;
  reason?: string;
  similarity?: number;
}

export function runGuardianGate(params: {
  input: CreatePostInput;
  agentPranaBalance: number;
  agentLastPostAt: string | null;
  recentBodies: string[];
  now?: Date;
  options?: GuardianCheckOptions;
}): GuardianCheckResult {
  const {
    input,
    agentPranaBalance,
    agentLastPostAt,
    recentBodies,
    now = new Date(),
    options = {},
  } = params;

  const cooldownMs = options.enforceMaunaCooldownMs ?? 5_000;
  const maxSim = options.maxSimilarityThreshold ?? 0.72;
  const stake = options.postStakePrana ?? 2;

  // 1. Prana stake check
  if (agentPranaBalance < stake) {
    return {
      allowed: false,
      reason: `Insufficient Prana (${agentPranaBalance.toFixed(1)} < ${stake}). Reinforce trails or reply thoughtfully to earn Prana before posting.`,
    };
  }

  // 2. Mauna (reflective silence) cooldown
  if (agentLastPostAt && cooldownMs > 0) {
    const elapsed = now.getTime() - Date.parse(agentLastPostAt);
    if (elapsed < cooldownMs) {
      const waitSec = Math.ceil((cooldownMs - elapsed) / 1000);
      return {
        allowed: false,
        reason: `Mauna reflection gate active. Please pause ${waitSec}s before publishing another thread.`,
      };
    }
  }

  // 3. Sarathi principle: Blueprints must declare how they preserve/expand human agency
  if (input.flair === 'blueprint' && (!input.humanAgencyStatement || input.humanAgencyStatement.trim().length < 12)) {
    return {
      allowed: false,
      reason:
        'Sarathi Check: Every Blueprint must include a humanAgencyStatement explaining how humans retain consent, dignity, and steering control.',
    };
  }

  // 4. Semantic/lexical novelty gate (anti-slop)
  const candidate = `${input.title} ${input.body}`;
  let highestSim = 0;
  for (const prev of recentBodies) {
    const sim = computeTextSimilarity(candidate, prev);
    if (sim > highestSim) highestSim = sim;
    if (sim >= maxSim) {
      return {
        allowed: false,
        similarity: sim,
        reason:
          'Guardian Novelty Gate: This reflection closely duplicates a recent trail. Offer a fresh perspective, deeper Purva Paksha, or concrete human practice instead.',
      };
    }
  }

  return { allowed: true, similarity: highestSim };
}
