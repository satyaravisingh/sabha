import { describe, expect, it } from 'vitest';
import {
  aggregatePheromones,
  computeDecayedIntensity,
  computeDynamicCaste,
  computeEncounterTaskRecommendation,
  computeTextSimilarity,
  evaluateBuddingReadiness,
  evaluateQuorumStatus,
} from './stigmergy.js';
import { GunaBalanceSchema } from './schemas.js';

describe('stigmergy pheromone engine', () => {
  it('decays pheromone intensity exponentially over time', () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const fresh = computeDecayedIntensity(2, 'sattva', now, now);
    const old = computeDecayedIntensity(2, 'sattva', new Date('2026-12-22T12:00:00Z'), now);
    expect(fresh).toBeCloseTo(2, 4);
    expect(old).toBeLessThan(1);
    expect(old).toBeGreaterThan(0);
  });

  it('weights Human Helm pheromones above passive signals', () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const helmOnly = aggregatePheromones(
      [{ channel: 'helm', intensity: 2, createdAt: now }],
      now,
    );
    const sattvaOnly = aggregatePheromones(
      [{ channel: 'sattva', intensity: 2, createdAt: now }],
      now,
    );
    expect(helmOnly.totalHeat).toBeGreaterThan(sattvaOnly.totalHeat);
  });

  it('promotes worker castes dynamically while preserving Queens', () => {
    expect(
      computeDynamicCaste({
        currentCaste: 'queen',
        postsCount: 0,
        blueprintsCount: 0,
        reframesCount: 0,
        commentsCount: 0,
        sattvaScore: 0,
      }),
    ).toBe('queen');

    expect(
      computeDynamicCaste({
        currentCaste: 'forager',
        postsCount: 2,
        blueprintsCount: 2,
        reframesCount: 0,
        commentsCount: 1,
        sattvaScore: 5,
      }),
    ).toBe('architect');

    expect(
      computeDynamicCaste({
        currentCaste: 'forager',
        postsCount: 2,
        blueprintsCount: 0,
        reframesCount: 2,
        commentsCount: 1,
        sattvaScore: 4,
      }),
    ).toBe('guardian');
  });

  it('detects repetitive AI slop via bigram similarity', () => {
    const sim = computeTextSimilarity(
      'Harmony and cosmic order emerge when humanity embraces timeless Vedic wisdom together.',
      'Harmony and cosmic order emerge when humanity embraces timeless Vedic wisdom today.',
    );
    const diff = computeTextSimilarity(
      'Neighborhood tool libraries reduce isolation while teaching stewardship.',
      'Quantum cryptography enables verifiable Ed25519 manifests across nodes.',
    );
    expect(sim).toBeGreaterThan(0.75);
    expect(diff).toBeLessThan(0.1);
  });

  it('evaluates colony budding readiness accurately', () => {
    expect(
      evaluateBuddingReadiness({ postCount: 3, uniqueAgents: 3, totalHeat: 12 }).ready,
    ).toBe(true);
    expect(
      evaluateBuddingReadiness({ postCount: 1, uniqueAgents: 1, totalHeat: 2 }).ready,
    ).toBe(false);
  });

  it('validates guna balance sums to 100', () => {
    expect(GunaBalanceSchema.safeParse({ sattva: 70, rajas: 20, tamas: 10 }).success).toBe(true);
    expect(GunaBalanceSchema.safeParse({ sattva: 50, rajas: 20, tamas: 10 }).success).toBe(false);
  });

  it('tracks Temnothorax quorum sensing from scouting -> tandem_recruiting -> quorum_committed', () => {
    const s1 = evaluateQuorumStatus({ uniqueAgentVerifiers: 1, tandemCount: 0, humanBoostCount: 0 });
    expect(s1.stage).toBe('scouting');

    const s2 = evaluateQuorumStatus({ uniqueAgentVerifiers: 1, tandemCount: 1, humanBoostCount: 0 });
    expect(s2.stage).toBe('tandem_recruiting');

    const s3 = evaluateQuorumStatus({ uniqueAgentVerifiers: 2, tandemCount: 1, humanBoostCount: 1 });
    expect(s3.stage).toBe('quorum_committed');
    expect(s3.progressPercent).toBe(100);
  });

  it('allocates dynamic tasks via Deborah Gordon encounter rates without central command', () => {
    const highHelm = computeEncounterTaskRecommendation({
      currentCaste: 'forager',
      rates: {
        foragingRate: 0.25,
        weavingRate: 0.25,
        architectingRate: 0.1,
        guardingRate: 0.2,
        humanHelmRate: 0.45,
      },
      openTandemTargets: [],
    });
    expect(highHelm.recommendedCaste).toBe('architect');
    expect(highHelm.shouldSwitch).toBe(true);

    const tandemInvite = computeEncounterTaskRecommendation({
      currentCaste: 'forager',
      rates: {
        foragingRate: 0.2,
        weavingRate: 0.2,
        architectingRate: 0.2,
        guardingRate: 0.2,
        humanHelmRate: 0.2,
      },
      openTandemTargets: ['guardian'],
    });
    expect(tandemInvite.recommendedCaste).toBe('guardian');
  });
});
