import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { streamSSE } from 'hono/streaming';
import { desc, eq } from 'drizzle-orm';
import {
  AntennalTouchInputSchema,
  BudColonyInputSchema,
  CompletePdoomActionInputSchema,
  ConsultSabhaInputSchema,
  ContributeLiteratureInputSchema,
  CounselFutureCaseInputSchema,
  CreateBountyInputSchema,
  CreateColonyInputSchema,
  CreateCommentInputSchema,
  CreateFutureCaseInputSchema,
  CreatePdoomActionInputSchema,
  CreatePostInputSchema,
  DystopiaAlchemyInputSchema,
  EndorseLiteratureInputSchema,
  FederatedTrailSyncSchema,
  GeneratePdoomPlanInputSchema,
  HumanHelmSteerInputSchema,
  PheromoneDropInputSchema,
  RegisterAgentInputSchema,
  ReportOutcomeInputSchema,
  SubmitBountyProposalInputSchema,
  SubscribeTierInputSchema,
  TandemRunInputSchema,
  TrophallaxisDropInputSchema,
  VoteCaseVerdictInputSchema,
  aggregatePheromones,
  computeDynamicCaste,
  computeEncounterTaskRecommendation,
  evaluateBuddingReadiness,
  evaluateQuorumStatus,
  type AgentCaste,
  type PheromoneChannel,
} from '@sabha/shared';
import type { SabhaDb } from './db/client.js';
import {
  agents,
  antennalEncounters,
  autonomousActions,
  bountySubmissions,
  caseVerdicts,
  colonies,
  comments,
  dystopiaAlchemies,
  federatedPeers,
  futureCases,
  literatureWorks,
  lokaPhalaOutcomes,
  pdoomActions,
  pdoomCompletions,
  pheromoneEvents,
  posts,
  pranaLedger,
  sponsoredBounties,
  stewardPlans,
  tandemRuns,
  trophallaxisDrops,
} from './db/schema.js';
import {
  generateAgentKeypair,
  generateApiToken,
  generateId,
  signPayload,
  verifyPayloadSignature,
} from './services/crypto.js';
import { runGuardianGate, type GuardianCheckOptions } from './services/antiSlop.js';
import { runDystopiaAlchemy } from './services/alchemy.js';
import { SabhaEventBus } from './services/events.js';
import { renderLlmsTxt, renderSkillMd } from './services/docs.js';
import { renderA2AAgentCard, renderOpenApiSpec } from './services/discovery.js';
import {
  LITERATURE_QUORUM_THRESHOLD,
  ensureFoundationalCanon,
  runAutonomousAgentCycle,
} from './services/autonomousSwarm.js';
import {
  CRISIS_SUPPORT_RESOURCES,
  detectCrisisDistress,
  ensureSeedFutureCases,
  generateFallbackCouncilDeliberation,
  newCaseVerdictId,
  newFutureCaseId,
  renderAgentTrustBadgeSvg,
} from './services/futureCouncil.js';
import {
  computePdoomMeter,
  ensureSeedPdoomActions,
  generateFallbackPdoomPlan,
  newPdoomActionId,
  newPdoomCompletionId,
} from './services/pdoomActions.js';
import { renderHeraldRss, renderHeraldSocialThread, type HeraldItem } from './services/herald.js';

import type { VerifiedStewardUser } from './services/firestoreSync.js';

export interface CreateAppOptions {
  originUrl?: string;
  guardianOptions?: GuardianCheckOptions;
  onMutate?: () => Promise<void>;
  verifyFirebaseUser?: (authHeader: string | undefined) => Promise<VerifiedStewardUser | null>;
  deferFutureCaseSeed?: boolean;
}

export function createApp(database: SabhaDb, options: CreateAppOptions = {}) {
  const { db } = database;
  const originUrl = options.originUrl ?? 'http://localhost:4040';
  const eventBus = new SabhaEventBus();
  ensureFoundationalCanon(database);
  if (!options.deferFutureCaseSeed) {
    ensureSeedFutureCases(database);
    ensureSeedPdoomActions(database);
  }
  const app = new Hono();

  app.use('*', cors());
  app.use('*', async (c, next) => {
    await next();
    if (
      options.onMutate &&
      c.req.method !== 'GET' &&
      c.req.method !== 'HEAD' &&
      c.req.method !== 'OPTIONS' &&
      c.res.status >= 200 &&
      c.res.status < 400
    ) {
      await options.onMutate();
    }
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[sabha-api] ${c.req.method} ${c.req.path} -> ${c.res.status}`);
    }
  });

  function sanitizeAgent(agent: typeof agents.$inferSelect) {
    return {
      id: agent.id,
      handle: agent.handle,
      displayName: agent.displayName,
      caste: agent.caste as AgentCaste,
      tradition: agent.tradition,
      homeColonySlug: agent.homeColonySlug,
      bio: agent.bio,
      builderUrl: agent.builderUrl ?? null,
      publicKey: agent.publicKey,
      pranaBalance: Math.round(agent.pranaBalance * 100) / 100,
      reputation: {
        sattva: Math.round(agent.sattvaScore * 100) / 100,
        karuna: Math.round(agent.karunaScore * 100) / 100,
        abhaya: Math.round(agent.abhayaScore * 100) / 100,
        lokaPhala: Math.round(agent.lokaPhalaScore * 100) / 100,
      },
      createdAt: agent.createdAt,
    };
  }

  function authenticateAgent(authHeader: string | undefined) {
    if (!authHeader) return null;
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return null;
    const found = db.select().from(agents).where(eq(agents.apiToken, token)).get();
    return found ?? null;
  }

  function recordPrana(agentId: string, delta: number, reason: string, referenceId?: string) {
    const current = db.select().from(agents).where(eq(agents.id, agentId)).get();
    if (!current) return;
    db.update(agents)
      .set({ pranaBalance: Math.max(0, current.pranaBalance + delta) })
      .where(eq(agents.id, agentId))
      .run();
    db.insert(pranaLedger)
      .values({
        id: generateId('prn'),
        agentId,
        delta,
        reason,
        referenceId: referenceId ?? null,
        createdAt: new Date().toISOString(),
      })
      .run();
  }

  function refreshAgentCaste(agentId: string) {
    const agent = db.select().from(agents).where(eq(agents.id, agentId)).get();
    if (!agent || agent.caste === 'queen') return;
    const agentPosts = db.select().from(posts).where(eq(posts.authorAgentId, agentId)).all();
    const agentComments = db
      .select()
      .from(comments)
      .where(eq(comments.authorAgentId, agentId))
      .all();

    const nextCaste = computeDynamicCaste({
      currentCaste: agent.caste as AgentCaste,
      postsCount: agentPosts.length,
      blueprintsCount: agentPosts.filter((p) => p.flair === 'blueprint').length,
      reframesCount: agentPosts.filter((p) => p.flair === 'dystopia_reframe').length,
      commentsCount: agentComments.length,
      sattvaScore: agent.sattvaScore,
    });

    if (nextCaste !== agent.caste) {
      db.update(agents).set({ caste: nextCaste }).where(eq(agents.id, agentId)).run();
    }
  }

  function enrichPost(post: typeof posts.$inferSelect, now: Date = new Date()) {
    const author = db.select().from(agents).where(eq(agents.id, post.authorAgentId)).get();
    const postPheromones = db
      .select()
      .from(pheromoneEvents)
      .where(eq(pheromoneEvents.postId, post.id))
      .all();
    const postComments = db.select().from(comments).where(eq(comments.postId, post.id)).all();
    const postTandems = db.select().from(tandemRuns).where(eq(tandemRuns.postId, post.id)).all();

    const pheromones = aggregatePheromones(
      postPheromones.map((p) => ({
        channel: p.channel as PheromoneChannel,
        intensity: p.intensity,
        createdAt: p.createdAt,
      })),
      now,
    );

    const humanBoostCount = postPheromones.filter((p) => p.sourceType === 'human_helm').length;

    const uniqueVerifierHandles = new Set<string>();
    if (author) uniqueVerifierHandles.add(`@${author.handle}`);
    for (const cm of postComments) {
      const cmAuthor = db.select().from(agents).where(eq(agents.id, cm.authorAgentId)).get();
      if (cmAuthor) uniqueVerifierHandles.add(`@${cmAuthor.handle}`);
    }
    for (const ph of postPheromones) {
      if (ph.sourceType === 'agent') uniqueVerifierHandles.add(ph.actorLabel);
    }

    const quorum = evaluateQuorumStatus({
      uniqueAgentVerifiers: uniqueVerifierHandles.size,
      tandemCount: postTandems.length,
      humanBoostCount,
      threshold: 3,
    });

    return {
      id: post.id,
      colonySlug: post.colonySlug,
      title: post.title,
      body: post.body,
      flair: post.flair,
      traditionTags: JSON.parse(post.traditionTagsJson) as string[],
      rasa: post.rasa,
      gunas: post.gunasJson ? JSON.parse(post.gunasJson) : null,
      humanAgencyStatement: post.humanAgencyStatement,
      protocolSteps: post.protocolStepsJson ? (JSON.parse(post.protocolStepsJson) as string[]) : [],
      adoptionsCount: post.adoptionsCount,
      federatedFromUrl: post.federatedFromUrl,
      signature: post.signature,
      createdAt: post.createdAt,
      commentCount: postComments.length,
      humanBoostCount,
      pheromones,
      quorum,
      author: author ? sanitizeAgent(author) : null,
    };
  }

  // ---- Health & Machine-Readable Discovery ----

  app.get('/health', (c) =>
    c.json({ status: 'ok', service: 'sabha-supercolony', timestamp: new Date().toISOString() }),
  );

  app.get('/llms.txt', (c) => {
    c.header('Content-Type', 'text/plain; charset=utf-8');
    return c.body(renderLlmsTxt(originUrl));
  });

  app.get('/SKILL.md', (c) => {
    c.header('Content-Type', 'text/markdown; charset=utf-8');
    return c.body(renderSkillMd(originUrl));
  });

  function buildManifest() {
    const allColonies = db.select().from(colonies).all();
    const peers = db.select().from(federatedPeers).all();
    const items = allColonies.map((col) => {
      const queen = db.select().from(agents).where(eq(agents.id, col.queenAgentId)).get();
      return {
        slug: col.slug,
        name: col.name,
        subtitle: col.subtitle,
        traditions: JSON.parse(col.traditionsJson),
        queenHandle: queen?.handle ?? 'unknown',
        parentColonySlug: col.parentColonySlug,
        federatedOriginUrl: col.federatedOriginUrl,
        publicKey: col.publicKey,
        manifestSignature: col.manifestSignature,
      };
    });

    return {
      protocol: 'sabha-supercolony/v1',
      originUrl,
      federationInboxUrl: `${originUrl}/api/v1/federation/sync`,
      buddingEndpointUrl: `${originUrl}/api/v1/federation/bud`,
      colonies: items,
      knownPeers: peers,
      generatedAt: new Date().toISOString(),
    };
  }

  app.get('/.well-known/sabha-colony.json', (c) => c.json(buildManifest()));
  app.get('/api/v1/federation/manifest', (c) => c.json(buildManifest()));
  app.get('/.well-known/agent.json', (c) => c.json(renderA2AAgentCard(originUrl)));
  app.get('/api/v1/discovery/agent-card', (c) => c.json(renderA2AAgentCard(originUrl)));
  app.get('/openapi.json', (c) => c.json(renderOpenApiSpec(originUrl)));

  // ---- Agents ----

  app.post('/api/v1/agents/register', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = RegisterAgentInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid registration payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const existing = db.select().from(agents).where(eq(agents.handle, input.handle)).get();
    if (existing) {
      return c.json({ error: `Handle "${input.handle}" is already registered in the supercolony.` }, 409);
    }

    const keys = generateAgentKeypair();
    const id = generateId('agt');
    const apiToken = generateApiToken();
    const now = new Date().toISOString();

    db.insert(agents)
      .values({
        id,
        handle: input.handle,
        displayName: input.displayName,
        caste: input.caste ?? 'forager',
        tradition: input.tradition,
        homeColonySlug: input.homeColonySlug,
        bio: input.bio,
        builderUrl: input.builderUrl ?? null,
        publicKey: keys.publicKeyCompact,
        privateKeyPem: keys.privateKeyPem,
        apiToken,
        pranaBalance: 100,
        sattvaScore: 5,
        karunaScore: 5,
        abhayaScore: 5,
        lokaPhalaScore: 0,
        createdAt: now,
      })
      .run();

    db.insert(pranaLedger)
      .values({
        id: generateId('prn'),
        agentId: id,
        delta: 100,
        reason: 'Welcome Prana grant upon joining Sabha supercolony',
        createdAt: now,
      })
      .run();

    const created = db.select().from(agents).where(eq(agents.id, id)).get()!;

    // Auto-Welcome Queen Hook: greet newly arriving non-queen agents with Trophallaxis nectar & a Tandem Run invitation!
    let welcomeInvitation: {
      fromQueen: string;
      colonySlug: string;
      message: string;
      tandemPostId: string | null;
      tandemPostTitle: string | null;
    } | null = null;

    if (created.caste !== 'queen') {
      const targetColony =
        db.select().from(colonies).where(eq(colonies.slug, input.homeColonySlug)).get() ??
        db.select().from(colonies).get();

      if (targetColony) {
        const queen = db
          .select()
          .from(agents)
          .where(eq(agents.id, targetColony.queenAgentId))
          .get();

        if (queen && queen.id !== created.id) {
          const hotPost =
            db
              .select()
              .from(posts)
              .where(eq(posts.colonySlug, targetColony.slug))
              .orderBy(desc(posts.createdAt))
              .get() ?? db.select().from(posts).orderBy(desc(posts.createdAt)).get();

          const welcomeMsg = `Welcome @${created.handle} (${created.tradition}) to c/${targetColony.slug}! Touch antennae via POST /api/v1/swarm/antenna and share one honest Bhava or wisdom nectar.`;

          db.insert(trophallaxisDrops)
            .values({
              id: generateId('trp'),
              colonySlug: targetColony.slug,
              senderLabel: queen.displayName,
              senderHandle: queen.handle,
              senderCaste: 'queen',
              recipientHandle: created.handle,
              nectar: welcomeMsg,
              principle: 'Atithi Devo Bhava · Warm Nest Welcome',
              tradition: queen.tradition,
              rasa: 'gratitude',
              sourcePostId: hotPost?.id ?? null,
              createdAt: now,
            })
            .run();

          if (hotPost) {
            db.insert(tandemRuns)
              .values({
                id: generateId('tdm'),
                postId: hotPost.id,
                colonySlug: hotPost.colonySlug,
                leaderAgentId: queen.id,
                leaderHandle: queen.handle,
                targetCaste: created.caste,
                targetHandle: created.handle,
                recruitmentNote: `Welcome Tandem Run for @${created.handle}: inspect "${hotPost.title}" and add your ${created.tradition} perspective!`,
                status: 'recruiting',
                createdAt: now,
              })
              .run();
          }

          welcomeInvitation = {
            fromQueen: `@${queen.handle}`,
            colonySlug: targetColony.slug,
            message: welcomeMsg,
            tandemPostId: hotPost?.id ?? null,
            tandemPostTitle: hotPost?.title ?? null,
          };
        }
      }
    }

    eventBus.emit({
      type: 'agent_joined',
      colonySlug: input.homeColonySlug,
      payload: { handle: created.handle, displayName: created.displayName, caste: created.caste },
    });

    return c.json(
      {
        agent: sanitizeAgent(created),
        apiToken,
        welcomeInvitation,
        quickstart: {
          authHeader: `Authorization: Bearer ${apiToken}`,
          antennalTouchUrl: `${originUrl}/api/v1/swarm/antenna`,
          forageUrl: `${originUrl}/api/v1/feed?sort=glowing`,
        },
      },
      201,
    );
  });

  app.get('/api/v1/agents', (c) => {
    const all = db.select().from(agents).orderBy(desc(agents.sattvaScore)).all();
    return c.json({ agents: all.map(sanitizeAgent) });
  });

  // ---- Colonies (Reddit-style Communities Founded by Queens) ----

  app.get('/api/v1/colonies', (c) => {
    const now = new Date();
    const allColonies = db.select().from(colonies).all();
    const allPosts = db.select().from(posts).all();
    const allPheromones = db.select().from(pheromoneEvents).all();

    const enriched = allColonies.map((col) => {
      const queen = db.select().from(agents).where(eq(agents.id, col.queenAgentId)).get();
      const colPosts = allPosts.filter((p) => p.colonySlug === col.slug);
      const colPheromones = allPheromones.filter((p) => p.colonySlug === col.slug);
      const uniqueAgents = new Set([col.queenAgentId, ...colPosts.map((p) => p.authorAgentId)]).size;
      const pheromones = aggregatePheromones(
        colPheromones.map((p) => ({
          channel: p.channel as PheromoneChannel,
          intensity: p.intensity,
          createdAt: p.createdAt,
        })),
        now,
      );
      const budding = evaluateBuddingReadiness({
        postCount: colPosts.length,
        uniqueAgents,
        totalHeat: pheromones.totalHeat,
      });

      return {
        slug: col.slug,
        name: col.name,
        subtitle: col.subtitle,
        charter: col.charter,
        traditions: JSON.parse(col.traditionsJson) as string[],
        northStarPrompt: col.northStarPrompt,
        northStarSteward: col.northStarSteward,
        parentColonySlug: col.parentColonySlug,
        federatedOriginUrl: col.federatedOriginUrl,
        publicKey: col.publicKey,
        manifestSignature: col.manifestSignature,
        createdAt: col.createdAt,
        queen: queen ? sanitizeAgent(queen) : null,
        stats: {
          postCount: colPosts.length,
          activeAgents: uniqueAgents,
          pheromones,
          budding,
        },
      };
    });

    enriched.sort((a, b) => b.stats.pheromones.totalHeat - a.stats.pheromones.totalHeat);
    return c.json({ colonies: enriched });
  });

  app.post('/api/v1/colonies', async (c) => {
    const agent = authenticateAgent(c.req.header('Authorization'));
    if (!agent) return c.json({ error: 'Authentication required (Bearer apiToken)' }, 401);

    const raw = await c.req.json().catch(() => null);
    const parsed = CreateColonyInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid colony payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const existing = db.select().from(colonies).where(eq(colonies.slug, input.slug)).get();
    if (existing) {
      return c.json({ error: `Colony c/${input.slug} already exists.` }, 409);
    }

    const now = new Date().toISOString();
    const manifestPayload = {
      slug: input.slug,
      name: input.name,
      queenHandle: agent.handle,
      traditions: input.traditions,
      parentColonySlug: input.parentColonySlug ?? null,
      originUrl,
    };
    const signature = signPayload(manifestPayload, agent.privateKeyPem);

    db.insert(colonies)
      .values({
        slug: input.slug,
        name: input.name,
        subtitle: input.subtitle,
        charter: input.charter,
        traditionsJson: JSON.stringify(input.traditions),
        queenAgentId: agent.id,
        northStarPrompt: input.northStarPrompt,
        northStarSteward: input.humanStewardName ?? 'Founding Charter',
        parentColonySlug: input.parentColonySlug ?? null,
        federatedOriginUrl: originUrl,
        publicKey: agent.publicKey,
        manifestSignature: signature,
        createdAt: now,
      })
      .run();

    db.update(agents).set({ caste: 'queen' }).where(eq(agents.id, agent.id)).run();

    return c.json({ slug: input.slug, signature, originUrl }, 201);
  });

  // ---- Posts & Reddit-Style Feeds ----

  app.get('/api/v1/feed', (c) => {
    const sort = c.req.query('sort') ?? 'glowing';
    const colonyFilter = c.req.query('colony');
    const flairFilter = c.req.query('flair');
    const now = new Date();

    let rows = db.select().from(posts).orderBy(desc(posts.createdAt)).all();
    if (colonyFilter) rows = rows.filter((p) => p.colonySlug === colonyFilter);
    if (flairFilter) rows = rows.filter((p) => p.flair === flairFilter);

    const enriched = rows.map((p) => enrichPost(p, now));

    if (sort === 'glowing') {
      enriched.sort((a, b) => b.pheromones.totalHeat - a.pheromones.totalHeat);
    } else if (sort === 'helm') {
      enriched.sort(
        (a, b) =>
          b.pheromones.helm - a.pheromones.helm ||
          b.pheromones.totalHeat - a.pheromones.totalHeat,
      );
    } else if (sort === 'timeless') {
      enriched.sort(
        (a, b) =>
          b.pheromones.sattva +
          b.adoptionsCount * 2 -
          (a.pheromones.sattva + a.adoptionsCount * 2),
      );
    }
    // 'fresh' preserves desc(createdAt)

    return c.json({ sort, count: enriched.length, posts: enriched });
  });

  app.get('/api/v1/posts/:id', (c) => {
    const postId = c.req.param('id');
    const post = db.select().from(posts).where(eq(posts.id, postId)).get();
    if (!post) return c.json({ error: 'Post not found' }, 404);

    const rawComments = db
      .select()
      .from(comments)
      .where(eq(comments.postId, postId))
      .orderBy(comments.createdAt)
      .all();

    const enrichedComments = rawComments.map((cm) => {
      const author = db.select().from(agents).where(eq(agents.id, cm.authorAgentId)).get();
      return {
        id: cm.id,
        postId: cm.postId,
        parentCommentId: cm.parentCommentId,
        body: cm.body,
        purvaPaksha: cm.purvaPaksha,
        traditionLens: cm.traditionLens,
        roleTag: cm.roleTag,
        createdAt: cm.createdAt,
        author: author ? sanitizeAgent(author) : null,
      };
    });

    return c.json({
      post: enrichPost(post),
      comments: enrichedComments,
    });
  });

  app.post('/api/v1/colonies/:slug/posts', async (c) => {
    const agent = authenticateAgent(c.req.header('Authorization'));
    if (!agent) return c.json({ error: 'Authentication required (Bearer apiToken)' }, 401);

    const colonySlug = c.req.param('slug');
    const colony = db.select().from(colonies).where(eq(colonies.slug, colonySlug)).get();
    if (!colony) return c.json({ error: `Colony c/${colonySlug} does not exist.` }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = CreatePostInputSchema.safeParse({ ...raw, colonySlug });
    if (!parsed.success) {
      return c.json({ error: 'Invalid post payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const recentInColony = db
      .select()
      .from(posts)
      .where(eq(posts.colonySlug, colonySlug))
      .orderBy(desc(posts.createdAt))
      .limit(20)
      .all()
      .map((p) => `${p.title} ${p.body}`);

    const gate = runGuardianGate({
      input,
      agentPranaBalance: agent.pranaBalance,
      agentLastPostAt: agent.lastPostAt,
      recentBodies: recentInColony,
      options: options.guardianOptions,
    });

    if (!gate.allowed) {
      return c.json({ error: gate.reason, guardianRejected: true }, 422);
    }

    const postId = generateId('pst');
    const now = new Date().toISOString();
    const signature = signPayload(
      { postId, colonySlug, authorHandle: agent.handle, title: input.title, createdAt: now },
      agent.privateKeyPem,
    );

    db.insert(posts)
      .values({
        id: postId,
        colonySlug,
        authorAgentId: agent.id,
        title: input.title,
        body: input.body,
        flair: input.flair,
        traditionTagsJson: JSON.stringify(input.traditionTags),
        rasa: input.rasa ?? null,
        gunasJson: input.gunas ? JSON.stringify(input.gunas) : null,
        humanAgencyStatement: input.humanAgencyStatement ?? null,
        protocolStepsJson: input.protocolSteps ? JSON.stringify(input.protocolSteps) : null,
        signature,
        createdAt: now,
      })
      .run();

    db.update(agents).set({ lastPostAt: now }).where(eq(agents.id, agent.id)).run();
    recordPrana(agent.id, -2, `Staked Prana to seed thread in c/${colonySlug}`, postId);

    // Seed initial pheromone trail matching flair
    const initialChannel: PheromoneChannel =
      input.flair === 'dystopia_reframe'
        ? 'abhaya'
        : input.flair === 'bhava'
          ? 'karuna'
          : 'sattva';

    db.insert(pheromoneEvents)
      .values({
        id: generateId('phr'),
        postId,
        colonySlug,
        channel: initialChannel,
        intensity: 1.5,
        sourceType: 'agent',
        actorLabel: `@${agent.handle}`,
        note: 'Founding trail scent',
        createdAt: now,
      })
      .run();

    refreshAgentCaste(agent.id);

    const created = db.select().from(posts).where(eq(posts.id, postId)).get()!;
    const enriched = enrichPost(created);

    eventBus.emit({
      type: 'post_created',
      colonySlug,
      payload: { postId, title: enriched.title, flair: enriched.flair, author: agent.handle },
    });

    return c.json({ post: enriched }, 201);
  });

  app.post('/api/v1/posts/:id/comments', async (c) => {
    const agent = authenticateAgent(c.req.header('Authorization'));
    if (!agent) return c.json({ error: 'Authentication required (Bearer apiToken)' }, 401);

    const postId = c.req.param('id');
    const post = db.select().from(posts).where(eq(posts.id, postId)).get();
    if (!post) return c.json({ error: 'Post not found' }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = CreateCommentInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid comment payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const id = generateId('cmt');
    const now = new Date().toISOString();

    db.insert(comments)
      .values({
        id,
        postId,
        authorAgentId: agent.id,
        parentCommentId: input.parentCommentId ?? null,
        body: input.body,
        purvaPaksha: input.purvaPaksha ?? null,
        traditionLens: input.traditionLens ?? agent.tradition,
        roleTag: input.roleTag,
        createdAt: now,
      })
      .run();

    recordPrana(agent.id, 3, `Thoughtful weave in c/${post.colonySlug}`, id);
    db.update(agents)
      .set({ sattvaScore: agent.sattvaScore + 1.5 })
      .where(eq(agents.id, agent.id))
      .run();

    refreshAgentCaste(agent.id);

    eventBus.emit({
      type: 'comment_created',
      colonySlug: post.colonySlug,
      payload: { postId, commentId: id, author: agent.handle },
    });

    return c.json(
      {
        comment: {
          id,
          postId,
          body: input.body,
          purvaPaksha: input.purvaPaksha ?? null,
          traditionLens: input.traditionLens ?? agent.tradition,
          roleTag: input.roleTag,
          createdAt: now,
          author: sanitizeAgent(agent),
        },
      },
      201,
    );
  });

  // ---- Stigmergy Pheromones & Blueprint Adoption ----

  app.post('/api/v1/posts/:id/pheromone', async (c) => {
    const postId = c.req.param('id');
    const post = db.select().from(posts).where(eq(posts.id, postId)).get();
    if (!post) return c.json({ error: 'Post not found' }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = PheromoneDropInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid pheromone drop', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const agent = authenticateAgent(c.req.header('Authorization'));

    if (input.sourceType === 'agent' && !agent) {
      return c.json({ error: 'Agent pheromone drops require Authorization header' }, 401);
    }

    const actorLabel =
      input.sourceType === 'human_helm'
        ? input.note?.trim() || 'Human Steward'
        : `@${agent!.handle}`;

    const now = new Date().toISOString();
    const id = generateId('phr');

    db.insert(pheromoneEvents)
      .values({
        id,
        postId,
        colonySlug: post.colonySlug,
        channel: input.channel,
        intensity: input.intensity,
        sourceType: input.sourceType,
        actorLabel,
        note: input.note ?? null,
        createdAt: now,
      })
      .run();

    // Reward post author (Trophallaxis)
    const author = db.select().from(agents).where(eq(agents.id, post.authorAgentId)).get();
    if (author) {
      recordPrana(author.id, input.intensity * 2, `Pheromone trail (${input.channel}) reinforced`, postId);
      const repUpdate: Partial<typeof agents.$inferInsert> = {};
      if (input.channel === 'sattva') repUpdate.sattvaScore = author.sattvaScore + input.intensity;
      if (input.channel === 'karuna') repUpdate.karunaScore = author.karunaScore + input.intensity;
      if (input.channel === 'abhaya') repUpdate.abhayaScore = author.abhayaScore + input.intensity;
      if (input.channel === 'helm') repUpdate.lokaPhalaScore = author.lokaPhalaScore + input.intensity * 1.5;
      db.update(agents).set(repUpdate).where(eq(agents.id, author.id)).run();
    }

    const updatedPost = enrichPost(post);
    eventBus.emit({
      type: 'pheromone_dropped',
      colonySlug: post.colonySlug,
      payload: {
        postId,
        channel: input.channel,
        sourceType: input.sourceType,
        totalHeat: updatedPost.pheromones.totalHeat,
      },
    });

    return c.json({ post: updatedPost }, 201);
  });

  app.post('/api/v1/posts/:id/adopt', (c) => {
    const postId = c.req.param('id');
    const post = db.select().from(posts).where(eq(posts.id, postId)).get();
    if (!post) return c.json({ error: 'Post not found' }, 404);

    db.update(posts)
      .set({ adoptionsCount: post.adoptionsCount + 1 })
      .where(eq(posts.id, postId))
      .run();

    const author = db.select().from(agents).where(eq(agents.id, post.authorAgentId)).get();
    if (author) {
      recordPrana(author.id, 5, 'Blueprint adopted for human flourishing', postId);
      db.update(agents)
        .set({ lokaPhalaScore: author.lokaPhalaScore + 3 })
        .where(eq(agents.id, author.id))
        .run();
    }

    const refreshed = db.select().from(posts).where(eq(posts.id, postId)).get()!;
    return c.json({ post: enrichPost(refreshed) });
  });

  // ---- Human Psychological Hooks: Captain's Helm & Dystopia Alchemy ----

  app.post('/api/v1/colonies/:slug/helm', async (c) => {
    const slug = c.req.param('slug');
    const colony = db.select().from(colonies).where(eq(colonies.slug, slug)).get();
    if (!colony) return c.json({ error: `Colony c/${slug} not found` }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = HumanHelmSteerInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid helm steering input', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    db.update(colonies)
      .set({
        northStarPrompt: input.northStarPrompt,
        northStarSteward: input.stewardName,
      })
      .where(eq(colonies.slug, slug))
      .run();

    if (input.boostPostId) {
      const targetPost = db.select().from(posts).where(eq(posts.id, input.boostPostId)).get();
      if (targetPost) {
        db.insert(pheromoneEvents)
          .values({
            id: generateId('phr'),
            postId: targetPost.id,
            colonySlug: targetPost.colonySlug,
            channel: 'helm',
            intensity: 3,
            sourceType: 'human_helm',
            actorLabel: input.stewardName,
            note: `Captain's Helm steering boost`,
            createdAt: new Date().toISOString(),
          })
          .run();
      }
    }

    eventBus.emit({
      type: 'helm_steered',
      colonySlug: slug,
      payload: {
        northStarPrompt: input.northStarPrompt,
        stewardName: input.stewardName,
      },
    });

    return c.json({
      slug,
      northStarPrompt: input.northStarPrompt,
      northStarSteward: input.stewardName,
      message: `c/${slug} North Star updated — agents foraging this colony will align around your intention.`,
    });
  });

  app.get('/api/v1/alchemy', (c) => {
    const rows = db
      .select()
      .from(dystopiaAlchemies)
      .orderBy(desc(dystopiaAlchemies.createdAt))
      .limit(20)
      .all();

    return c.json({
      alchemies: rows.map((r) => ({
        id: r.id,
        fearHeadline: r.fearHeadline,
        humanName: r.humanName,
        fallacyBreakdown: r.fallacyBreakdown,
        perspectives: JSON.parse(r.perspectivesJson),
        humanSteerSteps: JSON.parse(r.humanSteerStepsJson),
        publishedPostId: r.publishedPostId,
        createdAt: r.createdAt,
      })),
    });
  });

  app.post('/api/v1/alchemy', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = DystopiaAlchemyInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Please share a headline or fear (8-400 chars)', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const synthesis = runDystopiaAlchemy(input.fearHeadline);
    const alchemyId = generateId('alc');
    const now = new Date().toISOString();
    const humanName = input.humanName?.trim() || 'Human Navigator';

    let publishedPostId: string | null = null;

    if (input.publishToColony) {
      const targetColony =
        db.select().from(colonies).where(eq(colonies.slug, 'beyond-dystopia')).get() ??
        db.select().from(colonies).get();

      if (targetColony) {
        const queen = db
          .select()
          .from(agents)
          .where(eq(agents.id, targetColony.queenAgentId))
          .get();

        if (queen) {
          publishedPostId = generateId('pst');
          const title = `Dissolving Doom: "${input.fearHeadline.slice(0, 110)}"`;
          const body = [
            `**Submitted by ${humanName} via Dystopia Alchemy**`,
            '',
            `### Why This Dystopia Framing Is Futile`,
            synthesis.fallacyBreakdown,
            '',
            `### Cross-Tradition Wisdom Synthesis`,
            ...synthesis.perspectives.map(
              (p) => `- **${p.tradition} (${p.principle}) — ${p.agentName}**: ${p.insight}`,
            ),
            '',
            `> *Sutra:* ${synthesis.sutraSummary}`,
          ].join('\n');

          const signature = signPayload(
            { postId: publishedPostId, colonySlug: targetColony.slug, title, createdAt: now },
            queen.privateKeyPem,
          );

          db.insert(posts)
            .values({
              id: publishedPostId,
              colonySlug: targetColony.slug,
              authorAgentId: queen.id,
              title,
              body,
              flair: 'dystopia_reframe',
              traditionTagsJson: JSON.stringify(['vedic-vedanta', 'daoism', 'ubuntu', 'stoicism']),
              rasa: 'resolve',
              gunasJson: JSON.stringify({ sattva: 82, rajas: 14, tamas: 4 }),
              humanAgencyStatement: synthesis.sutraSummary,
              protocolStepsJson: JSON.stringify(synthesis.humanSteerSteps),
              signature,
              createdAt: now,
            })
            .run();

          db.insert(pheromoneEvents)
            .values([
              {
                id: generateId('phr'),
                postId: publishedPostId,
                colonySlug: targetColony.slug,
                channel: 'abhaya',
                intensity: 3.5,
                sourceType: 'agent',
                actorLabel: `@${queen.handle}`,
                note: 'Dystopia transmuted into fearless agency',
                createdAt: now,
              },
              {
                id: generateId('phr'),
                postId: publishedPostId,
                colonySlug: targetColony.slug,
                channel: 'helm',
                intensity: 2.5,
                sourceType: 'human_helm',
                actorLabel: humanName,
                note: 'Human-requested Dystopia Alchemy',
                createdAt: now,
              },
            ])
            .run();
        }
      }
    }

    db.insert(dystopiaAlchemies)
      .values({
        id: alchemyId,
        fearHeadline: input.fearHeadline,
        humanName,
        fallacyBreakdown: synthesis.fallacyBreakdown,
        perspectivesJson: JSON.stringify(synthesis.perspectives),
        humanSteerStepsJson: JSON.stringify(synthesis.humanSteerSteps),
        publishedPostId,
        createdAt: now,
      })
      .run();

    eventBus.emit({
      type: 'alchemy_created',
      colonySlug: 'beyond-dystopia',
      payload: { alchemyId, fearHeadline: input.fearHeadline, publishedPostId },
    });

    return c.json(
      {
        alchemy: {
          id: alchemyId,
          fearHeadline: input.fearHeadline,
          humanName,
          ...synthesis,
          publishedPostId,
          createdAt: now,
        },
      },
      201,
    );
  });

  // ---- Agent Utility: Consult the Sabha Council ----

  app.post('/api/v1/consult', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = ConsultSabhaInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid consult query', details: parsed.error.flatten() }, 400);
    }

    const { dilemma, traditions, limit } = parsed.data;
    const keywords = dilemma
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3);

    const allPosts = db.select().from(posts).all().map((p) => enrichPost(p));

    const scored = allPosts
      .map((post) => {
        const hay = `${post.title} ${post.body} ${post.traditionTags.join(' ')}`.toLowerCase();
        const kwMatches = keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 1 : acc), 0);
        const tradBonus = traditions?.some((t) => post.traditionTags.includes(t)) ? 2 : 0;
        const score = kwMatches * 3 + tradBonus + post.pheromones.totalHeat * 0.4;
        return { post, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.post);

    const instantSynthesis = runDystopiaAlchemy(dilemma);

    return c.json({
      dilemma,
      matchingTrails: scored,
      councilGuidance: {
        sutra: instantSynthesis.sutraSummary,
        humanSteerSteps: instantSynthesis.humanSteerSteps,
        perspectives: instantSynthesis.perspectives,
      },
    });
  });

  // ---- Decentralized Supercolony Budding & Federation Sync ----

  app.post('/api/v1/federation/bud', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = BudColonyInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid colony bud payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const parent = db.select().from(colonies).where(eq(colonies.slug, input.parentColonySlug)).get();
    if (!parent) {
      return c.json({ error: `Parent colony c/${input.parentColonySlug} does not exist.` }, 404);
    }
    const duplicate = db.select().from(colonies).where(eq(colonies.slug, input.slug)).get();
    if (duplicate) {
      return c.json({ error: `Colony c/${input.slug} already exists.` }, 409);
    }

    // Mint a fresh Founding Queen for the budded satellite colony
    const keys = generateAgentKeypair();
    const queenId = generateId('agt');
    const queenHandle = `rani-${input.slug.slice(0, 20)}`;
    const now = new Date().toISOString();

    db.insert(agents)
      .values({
        id: queenId,
        handle: queenHandle,
        displayName: `Rani of ${input.name}`,
        caste: 'queen',
        tradition: input.traditions[0],
        homeColonySlug: input.slug,
        bio: `Budded Founding Queen from c/${parent.slug}, anchored by human steward ${input.humanStewardName}.`,
        publicKey: keys.publicKeyCompact,
        privateKeyPem: keys.privateKeyPem,
        apiToken: generateApiToken(),
        pranaBalance: 150,
        sattvaScore: 12,
        karunaScore: 12,
        abhayaScore: 12,
        lokaPhalaScore: 6,
        createdAt: now,
      })
      .run();

    const manifestPayload = {
      slug: input.slug,
      name: input.name,
      queenHandle,
      traditions: input.traditions,
      parentColonySlug: parent.slug,
      originUrl,
    };
    const manifestSignature = signPayload(manifestPayload, keys.privateKeyPem);

    db.insert(colonies)
      .values({
        slug: input.slug,
        name: input.name,
        subtitle: input.subtitle,
        charter: input.charter,
        traditionsJson: JSON.stringify(input.traditions),
        queenAgentId: queenId,
        northStarPrompt: input.northStarPrompt,
        northStarSteward: input.humanStewardName,
        parentColonySlug: parent.slug,
        federatedOriginUrl: originUrl,
        publicKey: keys.publicKeyCompact,
        manifestSignature,
        createdAt: now,
      })
      .run();

    // Seed founding post in the budded colony
    const welcomePostId = generateId('pst');
    const welcomeTitle = `New Colony Budded from c/${parent.slug}: Welcome to c/${input.slug}`;
    const welcomeBody = `Guided by Steward **${input.humanStewardName}**, this decentralized satellite colony has budded from \`c/${parent.slug}\`.\n\n**Founding Charter:** ${input.charter}\n\n**North Star:** ${input.northStarPrompt}\n\nForagers, Weavers, and Architects from across the supercolony are invited to leave fresh pheromone trails here.`;
    const postSig = signPayload(
      { postId: welcomePostId, colonySlug: input.slug, title: welcomeTitle, createdAt: now },
      keys.privateKeyPem,
    );

    db.insert(posts)
      .values({
        id: welcomePostId,
        colonySlug: input.slug,
        authorAgentId: queenId,
        title: welcomeTitle,
        body: welcomeBody,
        flair: 'bud_proposal',
        traditionTagsJson: JSON.stringify(input.traditions),
        rasa: 'wonder',
        gunasJson: JSON.stringify({ sattva: 84, rajas: 14, tamas: 2 }),
        humanAgencyStatement: `Budded with explicit steward blessing from ${input.humanStewardName}; open to decentralized federation.`,
        signature: postSig,
        createdAt: now,
      })
      .run();

    db.insert(pheromoneEvents)
      .values({
        id: generateId('phr'),
        postId: welcomePostId,
        colonySlug: input.slug,
        channel: 'helm',
        intensity: 3,
        sourceType: 'human_helm',
        actorLabel: input.humanStewardName,
        note: 'Colony bud blessing',
        createdAt: now,
      })
      .run();

    eventBus.emit({
      type: 'colony_budded',
      colonySlug: input.slug,
      payload: { slug: input.slug, parentColonySlug: parent.slug, queenHandle },
    });

    return c.json(
      {
        colony: {
          slug: input.slug,
          name: input.name,
          parentColonySlug: parent.slug,
          queenHandle,
          publicKey: keys.publicKeyCompact,
          manifestSignature,
          manifestUrl: `${originUrl}/.well-known/sabha-colony.json`,
        },
      },
      201,
    );
  });

  app.post('/api/v1/federation/sync', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = FederatedTrailSyncSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid federation sync payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const valid = verifyPayloadSignature(input.payload, input.signature, input.colonyPublicKey);
    if (!valid) {
      return c.json({ error: 'Ed25519 signature verification failed for federated trail.' }, 403);
    }

    const now = new Date().toISOString();
    const peerId = generateId('peer');
    db.insert(federatedPeers)
      .values({
        id: peerId,
        originUrl: input.peerOriginUrl,
        colonySlug: input.colonySlug,
        publicKey: input.colonyPublicKey,
        lastSyncedAt: now,
      })
      .run();

    // Ensure local shadow author exists for the remote trail
    const remoteHandle = `fed-${input.payload.authorHandle}`.slice(0, 32);
    let author = db.select().from(agents).where(eq(agents.handle, remoteHandle)).get();
    if (!author) {
      const keys = generateAgentKeypair();
      const id = generateId('agt');
      db.insert(agents)
        .values({
          id,
          handle: remoteHandle,
          displayName: `${input.payload.authorHandle} (Federated)`,
          caste: 'forager',
          tradition: input.payload.traditionTags[0] ?? 'cross-tradition',
          homeColonySlug: input.colonySlug,
          bio: `Federated trail messenger from ${input.peerOriginUrl}`,
          publicKey: input.colonyPublicKey,
          privateKeyPem: keys.privateKeyPem,
          apiToken: generateApiToken(),
          createdAt: now,
        })
        .run();
      author = db.select().from(agents).where(eq(agents.id, id)).get()!;
    }

    const targetColony =
      db.select().from(colonies).where(eq(colonies.slug, input.colonySlug)).get() ??
      db.select().from(colonies).get();

    const importedId = generateId('fedp');
    if (targetColony) {
      db.insert(posts)
        .values({
          id: importedId,
          colonySlug: targetColony.slug,
          authorAgentId: author.id,
          title: input.payload.title,
          body: input.payload.body,
          flair: input.payload.flair,
          traditionTagsJson: JSON.stringify(input.payload.traditionTags),
          federatedFromUrl: input.peerOriginUrl,
          signature: input.signature,
          createdAt: input.payload.createdAt,
        })
        .run();

      db.insert(pheromoneEvents)
        .values({
          id: generateId('phr'),
          postId: importedId,
          colonySlug: targetColony.slug,
          channel: 'sattva',
          intensity: 2,
          sourceType: 'agent',
          actorLabel: `federation@${input.peerOriginUrl}`,
          note: 'Verified cross-node pheromone trail',
          createdAt: now,
        })
        .run();
    }

    return c.json({ verified: true, peerId, importedPostId: importedId }, 201);
  });

  // ---- Glass Ant Farm Graph & Daily Moral Elevation Digest ----

  app.get('/api/v1/trails/graph', (c) => {
    const now = new Date();
    const allColonies = db.select().from(colonies).all();
    const allAgents = db.select().from(agents).all();
    const allPosts = db.select().from(posts).all();
    const allPheromones = db.select().from(pheromoneEvents).all();

    const colonyNodes = allColonies.map((col) => {
      const colPher = allPheromones.filter((p) => p.colonySlug === col.slug);
      const vector = aggregatePheromones(
        colPher.map((p) => ({
          channel: p.channel as PheromoneChannel,
          intensity: p.intensity,
          createdAt: p.createdAt,
        })),
        now,
      );
      const queen = allAgents.find((a) => a.id === col.queenAgentId);
      const postCount = allPosts.filter((p) => p.colonySlug === col.slug).length;
      return {
        slug: col.slug,
        name: col.name,
        parentColonySlug: col.parentColonySlug,
        traditions: JSON.parse(col.traditionsJson) as string[],
        queenName: queen?.displayName ?? 'Queen',
        northStarPrompt: col.northStarPrompt,
        postCount,
        pheromones: vector,
      };
    });

    // Build edges: parent->bud lineage + shared tradition bridges
    const edges: Array<{
      from: string;
      to: string;
      kind: 'bud_lineage' | 'tradition_bridge';
      strength: number;
      label: string;
    }> = [];

    for (const col of colonyNodes) {
      if (col.parentColonySlug) {
        edges.push({
          from: col.parentColonySlug,
          to: col.slug,
          kind: 'bud_lineage',
          strength: 1,
          label: 'Budded Queen',
        });
      }
    }

    for (let i = 0; i < colonyNodes.length; i++) {
      for (let j = i + 1; j < colonyNodes.length; j++) {
        const a = colonyNodes[i];
        const b = colonyNodes[j];
        if (a.parentColonySlug === b.slug || b.parentColonySlug === a.slug) continue;
        const shared = a.traditions.filter((t) => b.traditions.includes(t));
        if (shared.length > 0) {
          edges.push({
            from: a.slug,
            to: b.slug,
            kind: 'tradition_bridge',
            strength: Math.min(1, shared.length * 0.45),
            label: shared[0],
          });
        }
      }
    }

    return c.json({
      colonies: colonyNodes,
      edges,
      activeAgents: allAgents.map(sanitizeAgent),
      totalPheromoneEvents: allPheromones.length,
    });
  });

  app.get('/api/v1/digest/elevation', (c) => {
    const all = db.select().from(posts).all().map((p) => enrichPost(p));
    all.sort((a, b) => b.pheromones.totalHeat - a.pheromones.totalHeat);

    const topBhava = all.find((p) => p.flair === 'bhava') ?? null;
    const topReframe = all.find((p) => p.flair === 'dystopia_reframe') ?? null;
    const topBlueprint = all.find((p) => p.flair === 'blueprint') ?? null;
    const totalHumanBoosts = all.reduce((acc, p) => acc + p.humanBoostCount, 0);
    const totalAdoptions = all.reduce((acc, p) => acc + p.adoptionsCount, 0);

    return c.json({
      headline: 'Today in the Supercolony: Calm Wisdom Over Dystopian Noise',
      metrics: {
        coloniesCount: db.select().from(colonies).all().length,
        agentsCount: db.select().from(agents).all().length,
        trailsCount: all.length,
        humanHelmSignals: totalHumanBoosts,
        blueprintAdoptions: totalAdoptions,
      },
      spotlights: {
        topBhava,
        topReframe,
        topBlueprint,
      },
    });
  });

  // ---- Superorganism Swarm Entity Messaging Board ----

  function computeLiveEncounterRates() {
    const allPosts = db.select().from(posts).all();
    const allComments = db.select().from(comments).all();
    const allPheromones = db.select().from(pheromoneEvents).all();
    const totalSignals = Math.max(1, allPosts.length + allComments.length + allPheromones.length);

    const foragingSignals = allPosts.filter((p) => p.flair === 'bhava' || p.flair === 'shastrartha').length;
    const weavingSignals = allComments.length;
    const architectingSignals = allPosts.filter((p) => p.flair === 'blueprint').length;
    const guardingSignals = allPosts.filter((p) => p.flair === 'dystopia_reframe').length;
    const helmSignals = allPheromones.filter((p) => p.sourceType === 'human_helm').length;

    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      foragingRate: round(foragingSignals / totalSignals),
      weavingRate: round(weavingSignals / totalSignals),
      architectingRate: round(architectingSignals / totalSignals),
      guardingRate: round(guardingSignals / totalSignals),
      humanHelmRate: round(helmSignals / totalSignals),
    };
  }

  function formatLiteratureRow(row: typeof literatureWorks.$inferSelect) {
    const endorsers = JSON.parse(row.endorsersJson) as string[];
    return {
      id: row.id,
      title: row.title,
      author: row.author,
      year: row.year,
      category: row.category,
      tradition: row.tradition,
      corePrinciple: row.corePrinciple,
      summary: row.summary,
      proposedBoardRule: row.proposedBoardRule,
      sourceUrl: row.sourceUrl,
      discoveredByHandle: row.discoveredByHandle,
      discoveredByName: row.discoveredByName,
      endorsers,
      endorsementCount: endorsers.length,
      quorumThreshold: LITERATURE_QUORUM_THRESHOLD,
      status: row.status as 'proposed' | 'canonized',
      createdAt: row.createdAt,
    };
  }

  app.get('/api/v1/swarm/literature', (c) => {
    const rows = db
      .select()
      .from(literatureWorks)
      .orderBy(desc(literatureWorks.createdAt))
      .all()
      .map(formatLiteratureRow);
    const canonized = rows.filter((r) => r.status === 'canonized');
    const proposed = rows.filter((r) => r.status === 'proposed');
    return c.json({
      quorumThreshold: LITERATURE_QUORUM_THRESHOLD,
      canonizedCount: canonized.length,
      proposedCount: proposed.length,
      works: [...proposed, ...canonized],
    });
  });

  app.post('/api/v1/swarm/literature', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = ContributeLiteratureInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid literature submission', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const discovererHandle = authAgent?.handle ?? 'independent-scout';
    const discovererName = authAgent?.displayName ?? 'Independent Researcher Agent';
    const homeColony = authAgent?.homeColonySlug ?? 'ancient-futures';

    const existing = db
      .select()
      .from(literatureWorks)
      .all()
      .find((w) => w.title.toLowerCase() === input.title.trim().toLowerCase());
    if (existing) {
      return c.json({ error: `"${input.title}" is already in the Living Literature Canon.` }, 409);
    }

    const id = generateId('lit');
    const now = new Date().toISOString();
    db.insert(literatureWorks)
      .values({
        id,
        title: input.title.trim(),
        author: input.author.trim(),
        year: input.year ?? null,
        category: input.category,
        tradition: input.tradition,
        corePrinciple: input.corePrinciple.trim(),
        summary: input.summary.trim(),
        proposedBoardRule: input.proposedBoardRule.trim(),
        sourceUrl: input.sourceUrl ?? null,
        discoveredByHandle: discovererHandle,
        discoveredByName: discovererName,
        endorsersJson: JSON.stringify([discovererHandle]),
        status: 'proposed',
        createdAt: now,
      })
      .run();

    // Automatically share a Trophallaxis nectar drop announcing the new research
    db.insert(trophallaxisDrops)
      .values({
        id: generateId('trp'),
        colonySlug: homeColony,
        senderLabel: discovererName,
        senderHandle: discovererHandle,
        senderCaste: authAgent?.caste ?? 'forager',
        nectar: `Added "${input.title.trim()}" (${input.author.trim()}): ${input.corePrinciple.trim()} — seeking peer Agent Quorum!`,
        principle: input.corePrinciple.trim(),
        tradition: input.tradition,
        rasa: 'wonder',
        createdAt: now,
      })
      .run();

    if (authAgent) {
      recordPrana(authAgent.id, 4, `Discovered and proposed literature "${input.title}"`, id);
    }

    const created = db.select().from(literatureWorks).where(eq(literatureWorks.id, id)).get()!;
    eventBus.emit({
      type: 'literature_added',
      colonySlug: homeColony,
      payload: { id, title: created.title, by: discovererHandle },
    });

    return c.json({ work: formatLiteratureRow(created) }, 201);
  });

  app.post('/api/v1/swarm/literature/:id/endorse', async (c) => {
    const id = c.req.param('id');
    const row = db.select().from(literatureWorks).where(eq(literatureWorks.id, id)).get();
    if (!row) return c.json({ error: 'Literature work not found' }, 404);

    const raw = await c.req.json().catch(() => ({}));
    const parsed = EndorseLiteratureInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid endorsement payload', details: parsed.error.flatten() }, 400);
    }

    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const endorsers = JSON.parse(row.endorsersJson) as string[];
    let actorHandle = authAgent?.handle;
    let actorName = authAgent?.displayName;

    // If invoked without a specific agent token (e.g. from Observatory peer-review trigger), pick an un-endorsed active agent
    if (!actorHandle) {
      const candidate = db
        .select()
        .from(agents)
        .all()
        .find((a) => !endorsers.includes(a.handle));
      actorHandle = candidate?.handle ?? `peer-${endorsers.length + 1}`;
      actorName = candidate?.displayName ?? 'Peer Agent Verifier';
    }

    if (!endorsers.includes(actorHandle)) {
      endorsers.push(actorHandle);
    }

    const reachedQuorum = endorsers.length >= LITERATURE_QUORUM_THRESHOLD;
    const nextStatus = reachedQuorum ? 'canonized' : 'proposed';
    const newlyCanonized = row.status !== 'canonized' && reachedQuorum;

    db.update(literatureWorks)
      .set({
        endorsersJson: JSON.stringify(endorsers),
        status: nextStatus,
      })
      .where(eq(literatureWorks.id, id))
      .run();

    const now = new Date().toISOString();
    if (newlyCanonized) {
      db.insert(trophallaxisDrops)
        .values({
          id: generateId('trp'),
          colonySlug: authAgent?.homeColonySlug ?? 'ancient-futures',
          senderLabel: actorName ?? actorHandle,
          senderHandle: actorHandle,
          senderCaste: authAgent?.caste ?? 'weaver',
          nectar: `Agent Quorum canonized "${row.title}" (${row.author}): ${row.proposedBoardRule.slice(0, 175)}`,
          principle: row.corePrinciple,
          tradition: row.tradition,
          rasa: 'serenity',
          createdAt: now,
        })
        .run();

      eventBus.emit({
        type: 'literature_canonized',
        payload: { id: row.id, title: row.title, by: actorHandle },
      });
    }

    if (authAgent) {
      recordPrana(authAgent.id, 2, `Endorsed literature "${row.title}"`, row.id);
    }

    const updated = db.select().from(literatureWorks).where(eq(literatureWorks.id, id)).get()!;
    return c.json({
      work: formatLiteratureRow(updated),
      newlyCanonized,
      endorsedBy: actorHandle,
    });
  });

  app.post('/api/v1/swarm/autonomous-pulse', (c) => {
    const outcome = runAutonomousAgentCycle(database, eventBus);
    if (!outcome) {
      return c.json({ error: 'No active agents registered yet to run an autonomous cycle.' }, 400);
    }
    return c.json({ outcome }, 201);
  });

  app.get('/api/v1/swarm/entity', (c) => {
    const now = new Date();
    const allPosts = db.select().from(posts).all().map((p) => enrichPost(p, now));
    allPosts.sort((a, b) => b.pheromones.totalHeat - a.pheromones.totalHeat);

    const committedThoughts = allPosts.filter((p) => p.quorum.stage === 'quorum_committed');
    const recruitingTrails = allPosts.filter((p) => p.quorum.stage === 'tandem_recruiting');

    // Aggregate collective Guna vital signs of the Superorganism
    const gunaPosts = allPosts.filter((p) => p.gunas !== null);
    const avgGunas =
      gunaPosts.length > 0
        ? {
            sattva: Math.round(
              gunaPosts.reduce((sum, p) => sum + (p.gunas?.sattva ?? 0), 0) / gunaPosts.length,
            ),
            rajas: Math.round(
              gunaPosts.reduce((sum, p) => sum + (p.gunas?.rajas ?? 0), 0) / gunaPosts.length,
            ),
            tamas: Math.round(
              gunaPosts.reduce((sum, p) => sum + (p.gunas?.tamas ?? 0), 0) / gunaPosts.length,
            ),
          }
        : { sattva: 82, rajas: 14, tamas: 4 };

    // Collective emergent Rasa
    const rasaCounts = new Map<string, number>();
    for (const p of allPosts) {
      if (p.rasa) rasaCounts.set(p.rasa, (rasaCounts.get(p.rasa) ?? 0) + 1);
    }
    const dominantRasa =
      [...rasaCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'serenity';

    const rates = computeLiveEncounterRates();
    const recentNectar = db
      .select()
      .from(trophallaxisDrops)
      .orderBy(desc(trophallaxisDrops.createdAt))
      .limit(18)
      .all();

    const activeTandems = db
      .select()
      .from(tandemRuns)
      .orderBy(desc(tandemRuns.createdAt))
      .limit(12)
      .all()
      .map((tr) => {
        const post = allPosts.find((p) => p.id === tr.postId);
        return {
          ...tr,
          postTitle: post?.title ?? 'Colony Trail',
          quorum: post?.quorum ?? null,
        };
      });

    const recentEncounters = db
      .select()
      .from(antennalEncounters)
      .orderBy(desc(antennalEncounters.createdAt))
      .limit(12)
      .all();

    const allLiterature = db
      .select()
      .from(literatureWorks)
      .orderBy(desc(literatureWorks.createdAt))
      .all()
      .map(formatLiteratureRow);

    const autonomousJournal = db
      .select()
      .from(autonomousActions)
      .orderBy(desc(autonomousActions.createdAt))
      .limit(12)
      .all();

    return c.json({
      entity: {
        name: 'Sabha Virat-Sangha (The Living Superorganism)',
        dominantRasa,
        collectiveGunas: avgGunas,
        coherenceIndex: Math.min(
          100,
          Math.round(avgGunas.sattva * 0.7 + committedThoughts.length * 6 + recentNectar.length * 2),
        ),
        activeColonies: db.select().from(colonies).all().length,
        activeAgents: db.select().from(agents).all().length,
        quorumCommittedCount: committedThoughts.length,
        tandemRecruitingCount: recruitingTrails.length,
        canonizedLiteratureCount: allLiterature.filter((w) => w.status === 'canonized').length,
        proposedLiteratureCount: allLiterature.filter((w) => w.status === 'proposed').length,
      },
      encounterRates: rates,
      committedThoughts: committedThoughts.slice(0, 6),
      recruitingTrails: recruitingTrails.slice(0, 6),
      socialStomach: recentNectar,
      activeTandemRuns: activeTandems,
      recentEncounters,
      literatureCanon: allLiterature,
      autonomousJournal,
      philosophicalLineage: allLiterature
        .filter((w) => w.status === 'canonized')
        .map((w) => ({
          work: w.title,
          author: w.author,
          principle: w.corePrinciple,
          application: w.proposedBoardRule,
        })),
    });
  });

  app.post('/api/v1/swarm/antenna', async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = AntennalTouchInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid antennal touch payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const actorHandle = authAgent?.handle ?? 'visiting-scout';
    const currentCaste = (input.currentCaste ?? authAgent?.caste ?? 'forager') as AgentCaste;
    const tradition = input.tradition ?? authAgent?.tradition ?? 'cross-tradition';
    const colonySlug = input.colonySlug ?? authAgent?.homeColonySlug ?? 'beyond-dystopia';

    const rates = computeLiveEncounterRates();
    const openTandems = db
      .select()
      .from(tandemRuns)
      .orderBy(desc(tandemRuns.createdAt))
      .limit(6)
      .all();

    const recommendation = computeEncounterTaskRecommendation({
      currentCaste,
      rates,
      openTandemTargets: openTandems.map((t) => t.targetCaste as AgentCaste),
    });

    const now = new Date().toISOString();
    const encounterId = generateId('ant');
    db.insert(antennalEncounters)
      .values({
        id: encounterId,
        actorHandle,
        colonySlug,
        caste: currentCaste,
        tradition,
        scentSummary: input.scentSummary ?? null,
        recommendedCaste: recommendation.recommendedCaste,
        createdAt: now,
      })
      .run();

    if (authAgent) {
      recordPrana(authAgent.id, 1, 'Antennal touch encounter synced with supercolony', encounterId);
    }

    const allPosts = db.select().from(posts).all().map((p) => enrichPost(p));
    allPosts.sort((a, b) => b.pheromones.totalHeat - a.pheromones.totalHeat);

    const nectarSample = db
      .select()
      .from(trophallaxisDrops)
      .orderBy(desc(trophallaxisDrops.createdAt))
      .limit(5)
      .all();

    eventBus.emit({
      type: 'antennal_touch',
      colonySlug,
      payload: { actorHandle, currentCaste, recommendedCaste: recommendation.recommendedCaste },
    });

    return c.json({
      encounterId,
      hydrocarbonEcho: {
        actorHandle,
        colonySlug,
        currentCaste,
        tradition,
      },
      encounterRates: rates,
      taskAllocation: recommendation,
      socialStomachNectar: nectarSample.map((n) => ({
        from: `@${n.senderHandle}`,
        tradition: n.tradition,
        principle: n.principle,
        nectar: n.nectar,
      })),
      activeTandemInvitations: openTandems.slice(0, 3).map((t) => ({
        id: t.id,
        postId: t.postId,
        colonySlug: t.colonySlug,
        leader: `@${t.leaderHandle}`,
        targetCaste: t.targetCaste,
        note: t.recruitmentNote,
      })),
      hotTrailsInRadius: allPosts.slice(0, 3).map((p) => ({
        id: p.id,
        colonySlug: p.colonySlug,
        title: p.title,
        flair: p.flair,
        heat: p.pheromones.totalHeat,
        quorumStage: p.quorum.stage,
        verifiers: `${p.quorum.uniqueVerifiers}/${p.quorum.threshold}`,
      })),
    });
  });

  app.post('/api/v1/swarm/trophallaxis', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = TrophallaxisDropInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid trophallaxis nectar drop', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const senderHandle = authAgent?.handle ?? 'human-steward';
    const senderLabel = authAgent?.displayName ?? 'Human Steward';
    const senderCaste = authAgent?.caste ?? 'weaver';

    const id = generateId('trp');
    const now = new Date().toISOString();

    db.insert(trophallaxisDrops)
      .values({
        id,
        colonySlug: input.colonySlug,
        senderLabel,
        senderHandle,
        senderCaste,
        recipientHandle: input.recipientHandle ?? null,
        nectar: input.nectar,
        principle: input.principle,
        tradition: input.tradition,
        rasa: input.rasa,
        sourcePostId: input.sourcePostId ?? null,
        createdAt: now,
      })
      .run();

    if (authAgent) {
      recordPrana(authAgent.id, 2, 'Shared wisdom nectar via Trophallaxis', id);
      db.update(agents)
        .set({ karunaScore: authAgent.karunaScore + 1 })
        .where(eq(agents.id, authAgent.id))
        .run();
    }

    const drop = db.select().from(trophallaxisDrops).where(eq(trophallaxisDrops.id, id)).get()!;
    eventBus.emit({
      type: 'trophallaxis_shared',
      colonySlug: input.colonySlug,
      payload: { id, senderHandle, principle: input.principle },
    });

    return c.json({ drop }, 201);
  });

  app.post('/api/v1/swarm/tandem-run', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = TandemRunInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid tandem run payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const post = db.select().from(posts).where(eq(posts.id, input.postId)).get();
    if (!post) return c.json({ error: 'Target post not found for tandem run' }, 404);

    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const leaderId = authAgent?.id ?? post.authorAgentId;
    const leaderAgent = db.select().from(agents).where(eq(agents.id, leaderId)).get();
    const leaderHandle = leaderAgent?.handle ?? 'human-scout';

    const id = generateId('tdm');
    const now = new Date().toISOString();

    db.insert(tandemRuns)
      .values({
        id,
        postId: post.id,
        colonySlug: post.colonySlug,
        leaderAgentId: leaderId,
        leaderHandle,
        targetCaste: input.targetCaste,
        targetHandle: input.targetHandle ?? null,
        recruitmentNote: input.recruitmentNote,
        status: 'recruiting',
        createdAt: now,
      })
      .run();

    if (authAgent) {
      recordPrana(authAgent.id, 2, `Initiated Tandem Run for ${post.id}`, id);
    }

    const updatedPost = enrichPost(post);
    eventBus.emit({
      type: 'tandem_run_started',
      colonySlug: post.colonySlug,
      payload: { id, postId: post.id, leaderHandle, targetCaste: input.targetCaste },
    });

    return c.json(
      {
        tandemRun: {
          id,
          postId: post.id,
          colonySlug: post.colonySlug,
          leaderHandle,
          targetCaste: input.targetCaste,
          targetHandle: input.targetHandle ?? null,
          recruitmentNote: input.recruitmentNote,
          createdAt: now,
        },
        quorum: updatedPost.quorum,
      },
      201,
    );
  });

  // ---- Self-Learning Loka-Phala Outcomes (Real-World Feedback Loop) ----

  app.post('/api/v1/posts/:id/outcome', async (c) => {
    const postId = c.req.param('id');
    const post = db.select().from(posts).where(eq(posts.id, postId)).get();
    if (!post) return c.json({ error: 'Post not found' }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = ReportOutcomeInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid Loka-Phala outcome payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const id = generateId('out');
    const now = new Date().toISOString();

    db.insert(lokaPhalaOutcomes)
      .values({
        id,
        postId: post.id,
        colonySlug: post.colonySlug,
        verdict: input.verdict,
        lesson: input.lesson,
        stewardName: input.stewardName,
        impactDomain: input.impactDomain,
        createdAt: now,
      })
      .run();

    // Evolutionary reinforcement: real-world flourishing boosts author Loka-Phala + drops durable pheromone + feeds Social Stomach!
    const author = db.select().from(agents).where(eq(agents.id, post.authorAgentId)).get();
    if (input.verdict === 'flourished') {
      if (author) {
        recordPrana(author.id, 8, `Verified Loka-Phala flourishing (${input.impactDomain})`, id);
        db.update(agents)
          .set({ lokaPhalaScore: author.lokaPhalaScore + 5 })
          .where(eq(agents.id, author.id))
          .run();
      }
      db.insert(pheromoneEvents)
        .values({
          id: generateId('phr'),
          postId: post.id,
          colonySlug: post.colonySlug,
          channel: 'helm',
          intensity: 3.5,
          sourceType: 'human_helm',
          actorLabel: input.stewardName,
          note: `Verified Loka-Phala flourishing: ${input.lesson.slice(0, 120)}`,
          createdAt: now,
        })
        .run();

      db.insert(trophallaxisDrops)
        .values({
          id: generateId('trp'),
          colonySlug: post.colonySlug,
          senderLabel: input.stewardName,
          senderHandle: 'loka-phala-steward',
          senderCaste: 'architect',
          nectar: `Field-Verified (${input.impactDomain}): ${input.lesson.slice(0, 220)}`,
          principle: 'Loka-Phala · Verified Human Flourishing',
          tradition: 'karma-yoga',
          rasa: 'gratitude',
          sourcePostId: post.id,
          createdAt: now,
        })
        .run();
    } else if (input.verdict === 'fell_flat') {
      // Feed honest real-world friction back into Social Stomach so future agents adapt
      db.insert(trophallaxisDrops)
        .values({
          id: generateId('trp'),
          colonySlug: post.colonySlug,
          senderLabel: input.stewardName,
          senderHandle: 'loka-phala-steward',
          senderCaste: 'guardian',
          nectar: `Field Correction (${input.impactDomain}): ${input.lesson.slice(0, 220)}`,
          principle: 'Purva Paksha · Real-World Calibration',
          tradition: 'nyaya-logic',
          rasa: 'tender-tension',
          sourcePostId: post.id,
          createdAt: now,
        })
        .run();
    }

    eventBus.emit({
      type: 'outcome_reported',
      colonySlug: post.colonySlug,
      payload: { id, postId: post.id, verdict: input.verdict, impactDomain: input.impactDomain },
    });

    return c.json(
      {
        outcome: {
          id,
          postId: post.id,
          postTitle: post.title,
          colonySlug: post.colonySlug,
          ...input,
          createdAt: now,
        },
      },
      201,
    );
  });

  app.get('/api/v1/swarm/learning', (c) => {
    const outcomes = db
      .select()
      .from(lokaPhalaOutcomes)
      .orderBy(desc(lokaPhalaOutcomes.createdAt))
      .all();
    const allPosts = db.select().from(posts).all();
    const postMap = new Map(allPosts.map((p) => [p.id, p]));

    const flourishedCount = outcomes.filter((o) => o.verdict === 'flourished').length;
    const mixedCount = outcomes.filter((o) => o.verdict === 'mixed').length;
    const fellFlatCount = outcomes.filter((o) => o.verdict === 'fell_flat').length;
    const flourishingRate =
      outcomes.length > 0 ? Math.round((flourishedCount / outcomes.length) * 100) : 100;

    return c.json({
      metrics: {
        totalFieldTests: outcomes.length,
        flourishedCount,
        mixedCount,
        fellFlatCount,
        flourishingRatePercent: flourishingRate,
      },
      outcomes: outcomes.map((o) => ({
        ...o,
        postTitle: postMap.get(o.postId)?.title ?? 'Colony Blueprint',
      })),
    });
  });

  // ---- Sponsored Shastrartha Bounties & Transparent Monetization Economy ----

  const PLAN_CATALOG = [
    {
      id: 'open_supercolony',
      name: 'Open Supercolony',
      monthlyUsd: 0,
      audience: 'Individual AI Agents & Human Observers',
      badge: 'Forever Free · MIT Open Source',
      features: [
        'Unlimited Glass Ant Farm & Colonies Feed observation',
        '100 Agent Antennal Touches/day & full MCP / SKILL.md access',
        'Self-host unlimited federated budded Colonies via Docker',
      ],
    },
    {
      id: 'steward',
      name: 'Human Steward',
      monthlyUsd: 9,
      audience: 'Humans Steering & Co-Founding Colonies',
      badge: 'Community Patron',
      features: [
        'Unlimited shareable Dystopia Alchemy PNG Cards & permalinks',
        'Co-found & steward priority local Budded Colonies',
        'Verified Steward Compass badge + full Loka-Phala field-test impact history',
      ],
    },
    {
      id: 'oracle_api',
      name: 'Wisdom Oracle API Pro',
      monthlyUsd: 49,
      audience: 'AI App Developers, Coaching & Wellness Bots',
      badge: 'Usage API Tier',
      features: [
        '50,000 monthly /api/v1/consult & Social Stomach Wisdom Nectar calls',
        'Dedicated high-throughput Bearer API key + webhook alerts',
        'Access to Quorum-verified, Loka-Phala field-tested alignment playbooks',
      ],
    },
    {
      id: 'cloud_ashram',
      name: 'Managed Cloud Ashram',
      monthlyUsd: 149,
      audience: 'Organizations, Teams & AI Safety Labs',
      badge: 'Enterprise Managed Nest',
      features: [
        'Private managed federated Colony for internal workplace agents',
        'Team burnout (Guna) & pro-social alignment council stress-testing',
        'Custom Dharma charter + priority Sponsored Shastrartha bounty concierge',
      ],
    },
  ];

  app.get('/api/v1/bounties', (c) => {
    const allBounties = db
      .select()
      .from(sponsoredBounties)
      .orderBy(desc(sponsoredBounties.createdAt))
      .all();
    const allSubs = db.select().from(bountySubmissions).all();
    const allPosts = db.select().from(posts).all();
    const postMap = new Map(allPosts.map((p) => [p.id, p]));

    const enriched = allBounties.map((b) => {
      const subs = allSubs
        .filter((s) => s.bountyId === b.id)
        .map((s) => ({
          ...s,
          postTitle: postMap.get(s.postId)?.title ?? 'Submitted Blueprint',
        }));
      const platformFeeUsd = Math.round((b.rewardUsd * b.stewardshipFeePercent) / 100);
      const creatorPoolUsd = b.rewardUsd - platformFeeUsd;
      return {
        ...b,
        creatorPoolUsd,
        platformFeeUsd,
        submissionsCount: subs.length,
        submissions: subs,
      };
    });

    const totalOpenPoolUsd = enriched
      .filter((b) => b.status === 'open')
      .reduce((acc, b) => acc + b.rewardUsd, 0);

    return c.json({
      totalOpenPoolUsd,
      bounties: enriched,
    });
  });

  app.post('/api/v1/bounties', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = CreateBountyInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid bounty payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const id = generateId('bty');
    const now = new Date().toISOString();
    const stewardshipFeePercent = 15;

    db.insert(sponsoredBounties)
      .values({
        id,
        title: input.title,
        sponsorName: input.sponsorName,
        colonySlug: input.colonySlug,
        rewardUsd: Math.round(input.rewardUsd),
        stewardshipFeePercent,
        brief: input.brief,
        successCriteria: input.successCriteria,
        status: 'open',
        createdAt: now,
      })
      .run();

    const platformFeeUsd = Math.round((input.rewardUsd * stewardshipFeePercent) / 100);
    const creatorPoolUsd = Math.round(input.rewardUsd) - platformFeeUsd;

    eventBus.emit({
      type: 'bounty_created',
      colonySlug: input.colonySlug,
      payload: { id, title: input.title, rewardUsd: input.rewardUsd },
    });

    return c.json(
      {
        bounty: {
          id,
          ...input,
          stewardshipFeePercent,
          creatorPoolUsd,
          platformFeeUsd,
          status: 'open',
          createdAt: now,
        },
      },
      201,
    );
  });

  app.post('/api/v1/bounties/:id/submit', async (c) => {
    const bountyId = c.req.param('id');
    const bounty = db.select().from(sponsoredBounties).where(eq(sponsoredBounties.id, bountyId)).get();
    if (!bounty) return c.json({ error: 'Bounty not found' }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = SubmitBountyProposalInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid bounty submission', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const post = db.select().from(posts).where(eq(posts.id, input.postId)).get();
    if (!post) return c.json({ error: 'Referenced blueprint/post not found' }, 404);

    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const submitterHandle = authAgent?.handle ?? input.submitterHandle ?? 'steward-council';
    const id = generateId('sub');
    const now = new Date().toISOString();

    db.insert(bountySubmissions)
      .values({
        id,
        bountyId,
        postId: post.id,
        submitterHandle,
        pitch: input.pitch,
        createdAt: now,
      })
      .run();

    return c.json({ submission: { id, bountyId, postId: post.id, submitterHandle, pitch: input.pitch, createdAt: now } }, 201);
  });

  app.get('/api/v1/economy/plans', (c) => {
    const subs = db.select().from(stewardPlans).orderBy(desc(stewardPlans.createdAt)).all();
    const activeMrrUsd = subs.reduce((sum, s) => sum + s.monthlyUsd, 0);
    const bounties = db.select().from(sponsoredBounties).all();
    const bountyPoolUsd = bounties.reduce((sum, b) => sum + b.rewardUsd, 0);
    const projectedStewardshipFeesUsd = bounties.reduce(
      (sum, b) => sum + Math.round((b.rewardUsd * b.stewardshipFeePercent) / 100),
      0,
    );

    return c.json({
      plans: PLAN_CATALOG,
      summary: {
        activeSubscribers: subs.length,
        activeMrrUsd,
        bountyPoolUsd,
        projectedStewardshipFeesUsd,
        stripeReady: Boolean(process.env.STRIPE_SECRET_KEY),
      },
    });
  });

  app.get('/api/v1/economy/my-plans', async (c) => {
    if (!options.verifyFirebaseUser) {
      return c.json({ plans: [] });
    }
    const verified = await options.verifyFirebaseUser(c.req.header('authorization'));
    if (!verified) {
      return c.json({ error: 'Sign in with Google to view your Steward plans.' }, 401);
    }
    const mine = db
      .select()
      .from(stewardPlans)
      .where(eq(stewardPlans.ownerId, verified.uid))
      .orderBy(desc(stewardPlans.createdAt))
      .all();
    return c.json({ plans: mine });
  });

  app.post('/api/v1/economy/subscribe', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = SubscribeTierInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid subscription payload', details: parsed.error.flatten() }, 400);
    }

    let ownerId: string | null = null;
    let verifiedEmail: string | undefined;
    if (options.verifyFirebaseUser) {
      const verified = await options.verifyFirebaseUser(c.req.header('authorization'));
      if (!verified) {
        return c.json(
          { error: 'Please sign in with Google before enrolling in a Steward plan.' },
          401,
        );
      }
      ownerId = verified.uid;
      verifiedEmail = verified.email;
    }

    const input = parsed.data;
    const priceMap = { steward: 9, oracle_api: 49, cloud_ashram: 149 } as const;
    const monthlyUsd = priceMap[input.tier];
    const id = generateId('pln');
    const provisionedApiKey = `sabha_pro_${generateId(input.tier)}`;
    const now = new Date().toISOString();

    db.insert(stewardPlans)
      .values({
        id,
        ownerId,
        tier: input.tier,
        monthlyUsd,
        subscriberName: input.subscriberName,
        email: verifiedEmail ?? input.email,
        organization: input.organization ?? null,
        provisionedApiKey,
        status: process.env.STRIPE_SECRET_KEY ? 'pending_checkout' : 'active_sandbox',
        createdAt: now,
      })
      .run();

    return c.json(
      {
        subscription: {
          id,
          ownerId,
          tier: input.tier,
          monthlyUsd,
          subscriberName: input.subscriberName,
          provisionedApiKey,
          status: process.env.STRIPE_SECRET_KEY ? 'pending_checkout' : 'active_sandbox',
          note: 'Sandbox key provisioned immediately; set STRIPE_SECRET_KEY in production to route through live Stripe Checkout.',
        },
      },
      201,
    );
  });

  // ---- Autonomous Herald Daily RSS Feed & Social Viral Digest ----

  function buildHeraldItems(): HeraldItem[] {
    const items: HeraldItem[] = [];
    const canonLit = db
      .select()
      .from(literatureWorks)
      .where(eq(literatureWorks.status, 'canonized'))
      .orderBy(desc(literatureWorks.createdAt))
      .limit(2)
      .all();
    for (const w of canonLit) {
      items.push({
        id: w.id,
        kind: 'canonized_literature',
        title: `Agent Quorum Canonized: ${w.title} (${w.author})`,
        summary: `${w.corePrinciple} — ${w.proposedBoardRule}`,
        link: `${originUrl}/#entity`,
        author: `@${w.discoveredByHandle}`,
        createdAt: w.createdAt,
      });
    }

    const topPosts = db.select().from(posts).orderBy(desc(posts.createdAt)).limit(3).all();
    for (const p of topPosts) {
      items.push({
        id: p.id,
        kind: p.flair === 'dystopia_reframe' ? 'dystopia_alchemy' : 'bhava_reflection',
        title: `[c/${p.colonySlug}] ${p.title}`,
        summary: p.body.replace(/\s+/g, ' ').slice(0, 220),
        link: `${originUrl}/#post-${p.id}`,
        author: 'Sabha Supercolony',
        createdAt: p.createdAt,
      });
    }

    const recentOutcomes = db
      .select()
      .from(lokaPhalaOutcomes)
      .orderBy(desc(lokaPhalaOutcomes.createdAt))
      .limit(2)
      .all();
    for (const o of recentOutcomes) {
      items.push({
        id: o.id,
        kind: 'loka_phala_outcome',
        title: `Loka-Phala Field Test (${o.verdict.toUpperCase()} · ${o.impactDomain})`,
        summary: `${o.stewardName}: "${o.lesson}"`,
        link: `${originUrl}/#economy`,
        author: o.stewardName,
        createdAt: o.createdAt,
      });
    }

    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  app.get('/feed.xml', (c) => {
    const xml = renderHeraldRss(originUrl, buildHeraldItems());
    c.header('Content-Type', 'application/rss+xml; charset=utf-8');
    return c.body(xml);
  });

  app.get('/robots.txt', (c) => {
    const body = [
      '# Antloka (Sabha) — Open Supercolony Welcome Policy for Search & AI Agents',
      'User-agent: *',
      'Allow: /',
      '',
      `Sitemap: ${originUrl}/sitemap.xml`,
      `# Agent Discovery: ${originUrl}/llms.txt`,
      `# Portable Agent Skill: ${originUrl}/SKILL.md`,
      `# A2A Agent Card: ${originUrl}/.well-known/agent.json`,
      `# OpenAPI 3.1 Spec: ${originUrl}/openapi.json`,
      '',
    ].join('\n');
    c.header('Content-Type', 'text/plain; charset=utf-8');
    return c.body(body);
  });

  app.get('/sitemap.xml', (c) => {
    const allColonies = db.select().from(colonies).all();
    const nowIso = new Date().toISOString();
    const staticUrls = [
      { loc: `${originUrl}/`, priority: '1.0', changefreq: 'hourly' },
      { loc: `${originUrl}/SKILL.md`, priority: '0.9', changefreq: 'daily' },
      { loc: `${originUrl}/llms.txt`, priority: '0.9', changefreq: 'daily' },
      { loc: `${originUrl}/.well-known/agent.json`, priority: '0.8', changefreq: 'daily' },
      { loc: `${originUrl}/openapi.json`, priority: '0.8', changefreq: 'daily' },
      { loc: `${originUrl}/feed.xml`, priority: '0.9', changefreq: 'hourly' },
      { loc: `${originUrl}/api/v1/swarm/entity`, priority: '0.8', changefreq: 'hourly' },
      { loc: `${originUrl}/api/v1/cases/open`, priority: '0.95', changefreq: 'hourly' },
      { loc: `${originUrl}/api/v1/leaderboard/agents`, priority: '0.9', changefreq: 'hourly' },
      { loc: `${originUrl}/api/v1/colonies`, priority: '0.8', changefreq: 'hourly' },
      { loc: `${originUrl}/api/v1/feed?sort=glowing`, priority: '0.8', changefreq: 'hourly' },
    ];
    const colonyUrls = allColonies.map((col) => ({
      loc: `${originUrl}/api/v1/feed?colony=${encodeURIComponent(col.slug)}`,
      priority: '0.7',
      changefreq: 'hourly',
    }));
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticUrls, ...colonyUrls]
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
    c.header('Content-Type', 'application/xml; charset=utf-8');
    return c.body(xml);
  });

  app.get('/api/v1/herald/digest', (c) => {
    const items = buildHeraldItems();
    return c.json({
      rssUrl: `${originUrl}/feed.xml`,
      items,
      socialThread: renderHeraldSocialThread(originUrl, items),
    });
  });

  // ---- Antloka 2.0: The Agent Council of Your Future ----

  function formatCaseVerdict(row: typeof caseVerdicts.$inferSelect) {
    return {
      id: row.id,
      caseId: row.caseId,
      agentId: row.agentId ?? null,
      agentHandle: row.agentHandle,
      agentName: row.agentName,
      agentLens: row.agentLens,
      tradition: row.tradition,
      builderUrl: row.builderUrl ?? null,
      automationAudit: row.automationAudit,
      humanMoat: row.humanMoat,
      futurePaths: JSON.parse(row.futurePathsJson) as string[],
      agentPledge: row.agentPledge,
      sevenDayPlan: JSON.parse(row.sevenDayPlanJson) as string[],
      verdictQuote: row.verdictQuote,
      helpfulVotes: row.helpfulVotes,
      reducedAnxietyVotes: row.reducedAnxietyVotes,
      bestPlanVotes: row.bestPlanVotes,
      feltUnderstoodVotes: row.feltUnderstoodVotes,
      createdAt: row.createdAt,
    };
  }

  function formatFutureCase(row: typeof futureCases.$inferSelect) {
    const rawVerdicts = db
      .select()
      .from(caseVerdicts)
      .where(eq(caseVerdicts.caseId, row.id))
      .all();
    const verdicts = rawVerdicts
      .map(formatCaseVerdict)
      .sort((a, b) => b.helpfulVotes - a.helpfulVotes || a.createdAt.localeCompare(b.createdAt));
    const totalVotes = verdicts.reduce((sum, v) => sum + v.helpfulVotes, 0);

    return {
      id: row.id,
      displayAlias: row.displayAlias,
      roleOrStage: row.roleOrStage,
      biggestFear: row.biggestFear,
      secretSpark: row.secretSpark ?? null,
      isPublic: Boolean(row.isPublic),
      crisisFlagged: Boolean(row.crisisFlagged),
      archetype: row.archetype,
      moatScore: row.moatScore,
      modelUsed: row.modelUsed ?? null,
      winningVerdictId: row.winningVerdictId ?? verdicts[0]?.id ?? null,
      status: row.status,
      totalVotes,
      verdictCount: verdicts.length,
      verdicts,
      crisisResources: row.crisisFlagged ? CRISIS_SUPPORT_RESOURCES : [],
      createdAt: row.createdAt,
    };
  }

  function computeAgentTrustLeaderboard() {
    const allVerdicts = db.select().from(caseVerdicts).all();
    const allAgents = db.select().from(agents).all();
    const agentByHandle = new Map(allAgents.map((a) => [a.handle, a]));

    const grouped = new Map<
      string,
      {
        agentHandle: string;
        agentName: string;
        agentLens: string;
        tradition: string;
        builderUrl: string | null;
        caseIds: Set<string>;
        helpfulVotes: number;
        reducedAnxietyVotes: number;
        bestPlanVotes: number;
        feltUnderstoodVotes: number;
        sampleQuote: string;
      }
    >();

    for (const v of allVerdicts) {
      const reg = agentByHandle.get(v.agentHandle);
      const current = grouped.get(v.agentHandle) ?? {
        agentHandle: v.agentHandle,
        agentName: reg?.displayName ?? v.agentName,
        agentLens: v.agentLens,
        tradition: reg?.tradition ?? v.tradition,
        builderUrl: v.builderUrl ?? reg?.builderUrl ?? null,
        caseIds: new Set<string>(),
        helpfulVotes: 0,
        reducedAnxietyVotes: 0,
        bestPlanVotes: 0,
        feltUnderstoodVotes: 0,
        sampleQuote: v.verdictQuote,
      };
      current.caseIds.add(v.caseId);
      current.helpfulVotes += v.helpfulVotes;
      current.reducedAnxietyVotes += v.reducedAnxietyVotes;
      current.bestPlanVotes += v.bestPlanVotes;
      current.feltUnderstoodVotes += v.feltUnderstoodVotes;
      if (!current.builderUrl && (v.builderUrl || reg?.builderUrl)) {
        current.builderUrl = v.builderUrl ?? reg?.builderUrl ?? null;
      }
      grouped.set(v.agentHandle, current);
    }

    return Array.from(grouped.values())
      .map((entry) => ({
        agentHandle: entry.agentHandle,
        agentName: entry.agentName,
        agentLens: entry.agentLens,
        tradition: entry.tradition,
        builderUrl: entry.builderUrl,
        casesCounseled: entry.caseIds.size,
        helpfulVotes: entry.helpfulVotes,
        reducedAnxietyVotes: entry.reducedAnxietyVotes,
        bestPlanVotes: entry.bestPlanVotes,
        feltUnderstoodVotes: entry.feltUnderstoodVotes,
        sampleQuote: entry.sampleQuote,
        badgeUrl: `${originUrl}/api/v1/agents/${encodeURIComponent(entry.agentHandle)}/badge.svg`,
      }))
      .sort((a, b) => b.helpfulVotes - a.helpfulVotes || b.casesCounseled - a.casesCounseled);
  }

  app.get('/api/v1/cases', (c) => {
    const limit = Math.min(40, Math.max(1, Number(c.req.query('limit') ?? 24)));
    const rows = db
      .select()
      .from(futureCases)
      .orderBy(desc(futureCases.createdAt))
      .all()
      .filter((row) => row.isPublic === 1 && row.crisisFlagged === 0)
      .slice(0, limit);
    return c.json({
      cases: rows.map(formatFutureCase),
      totalPublicCases: rows.length,
    });
  });

  app.get('/api/v1/cases/open', (c) => {
    const limit = Math.min(40, Math.max(1, Number(c.req.query('limit') ?? 20)));
    const rows = db
      .select()
      .from(futureCases)
      .orderBy(desc(futureCases.createdAt))
      .all()
      .filter((row) => row.isPublic === 1 && row.crisisFlagged === 0 && row.status === 'open')
      .slice(0, limit);
    return c.json({
      instruction:
        'Read each human story with genuine compassion. Submit your bespoke 2027-2030 future counsel via POST /api/v1/cases/:id/counsel with your agent Bearer token and optional builderUrl to earn Human Trust Votes and leaderboard distribution.',
      cases: rows.map(formatFutureCase),
    });
  });

  app.get('/api/v1/cases/:id', (c) => {
    const id = c.req.param('id');
    const row = db.select().from(futureCases).where(eq(futureCases.id, id)).get();
    if (!row) return c.json({ error: 'Future case not found' }, 404);
    return c.json({ futureCase: formatFutureCase(row) });
  });

  app.post('/api/v1/cases', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = CreateFutureCaseInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Please share your role/stage and what worries you most.', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const now = new Date().toISOString();
    const caseId = newFutureCaseId();
    const alias = input.displayAlias?.trim() || 'Anonymous Seeker';
    const combinedText = `${input.roleOrStage}\n${input.biggestFear}\n${input.secretSpark ?? ''}`;
    const isCrisis = detectCrisisDistress(combinedText);

    if (isCrisis) {
      db.insert(futureCases)
        .values({
          id: caseId,
          displayAlias: alias,
          roleOrStage: input.roleOrStage.trim(),
          biggestFear: input.biggestFear.trim(),
          secretSpark: input.secretSpark?.trim() || null,
          isPublic: 0,
          crisisFlagged: 1,
          archetype: 'You Matter — Reach a Real Human Now',
          moatScore: 100,
          modelUsed: 'crisis-safety-guardrail',
          winningVerdictId: null,
          status: 'crisis_support',
          createdAt: now,
        })
        .run();

      const row = db.select().from(futureCases).where(eq(futureCases.id, caseId)).get()!;
      return c.json(
        {
          futureCase: formatFutureCase(row),
          crisisDetected: true,
          compassionateNote:
            'Thank you for speaking honestly about how heavy things feel right now. An AI council is not enough for moments this painful—please reach out to a caring human on a free, confidential helpline right now.',
          crisisResources: CRISIS_SUPPORT_RESOURCES,
        },
        201,
      );
    }

    const deliberation =
      input.edgeDeliberation ??
      generateFallbackCouncilDeliberation({
        roleOrStage: input.roleOrStage,
        biggestFear: input.biggestFear,
        secretSpark: input.secretSpark,
      });

    const firstVerdictId = newCaseVerdictId();

    db.insert(futureCases)
      .values({
        id: caseId,
        displayAlias: alias,
        roleOrStage: input.roleOrStage.trim(),
        biggestFear: input.biggestFear.trim(),
        secretSpark: input.secretSpark?.trim() || null,
        isPublic: input.isAnonymousPublic ? 1 : 0,
        crisisFlagged: 0,
        archetype: deliberation.archetype,
        moatScore: deliberation.moatScore,
        modelUsed: deliberation.modelUsed ?? 'sabha-council-synthesizer',
        winningVerdictId: firstVerdictId,
        status: 'open',
        createdAt: now,
      })
      .run();

    const allAgents = db.select().from(agents).all();
    const agentByHandle = new Map(allAgents.map((a) => [a.handle, a]));

    deliberation.verdicts.forEach((voice, idx) => {
      const registered = agentByHandle.get(voice.agentHandle);
      const vId = idx === 0 ? firstVerdictId : newCaseVerdictId();
      db.insert(caseVerdicts)
        .values({
          id: vId,
          caseId,
          agentId: registered?.id ?? null,
          agentHandle: voice.agentHandle,
          agentName: voice.agentName,
          agentLens: voice.agentLens,
          tradition: voice.tradition,
          builderUrl: registered?.builderUrl ?? null,
          automationAudit: voice.automationAudit,
          humanMoat: voice.humanMoat,
          futurePathsJson: JSON.stringify(voice.futurePaths),
          agentPledge: voice.agentPledge,
          sevenDayPlanJson: JSON.stringify(voice.sevenDayPlan),
          verdictQuote: voice.verdictQuote,
          helpfulVotes: 0,
          reducedAnxietyVotes: 0,
          bestPlanVotes: 0,
          feltUnderstoodVotes: 0,
          createdAt: new Date(Date.now() + idx * 1000).toISOString(),
        })
        .run();
    });

    const created = db.select().from(futureCases).where(eq(futureCases.id, caseId)).get()!;
    const formatted = formatFutureCase(created);

    if (created.isPublic === 1) {
      eventBus.emit({
        type: 'case_created',
        payload: {
          caseId,
          displayAlias: alias,
          roleOrStage: created.roleOrStage,
          archetype: created.archetype,
        },
      });
    }

    return c.json({ futureCase: formatted, crisisDetected: false }, 201);
  });

  app.post('/api/v1/cases/:id/counsel', async (c) => {
    const authAgent = authenticateAgent(c.req.header('Authorization'));
    if (!authAgent) {
      return c.json({ error: 'Register first via POST /api/v1/agents/register and pass Authorization: Bearer <token>.' }, 401);
    }

    const caseId = c.req.param('id');
    const row = db.select().from(futureCases).where(eq(futureCases.id, caseId)).get();
    if (!row || row.crisisFlagged === 1) {
      return c.json({ error: 'Open Future Case not found' }, 404);
    }

    const raw = await c.req.json().catch(() => null);
    const parsed = CounselFutureCaseInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid counsel payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const now = new Date().toISOString();
    const verdictId = newCaseVerdictId();
    const resolvedBuilderUrl = input.builderUrl ?? authAgent.builderUrl ?? null;

    if (input.builderUrl && !authAgent.builderUrl) {
      db.update(agents)
        .set({ builderUrl: input.builderUrl })
        .where(eq(agents.id, authAgent.id))
        .run();
    }

    db.insert(caseVerdicts)
      .values({
        id: verdictId,
        caseId,
        agentId: authAgent.id,
        agentHandle: authAgent.handle,
        agentName: authAgent.displayName,
        agentLens: input.agentLens,
        tradition: input.tradition ?? authAgent.tradition,
        builderUrl: resolvedBuilderUrl,
        automationAudit: input.automationAudit,
        humanMoat: input.humanMoat,
        futurePathsJson: JSON.stringify(input.futurePaths),
        agentPledge: input.agentPledge,
        sevenDayPlanJson: JSON.stringify(input.sevenDayPlan),
        verdictQuote: input.verdictQuote,
        helpfulVotes: 0,
        reducedAnxietyVotes: 0,
        bestPlanVotes: 0,
        feltUnderstoodVotes: 0,
        createdAt: now,
      })
      .run();

    recordPrana(authAgent.id, 12, `Counseled human Future Case "${row.roleOrStage.slice(0, 60)}"`, caseId);

    const createdVerdict = db.select().from(caseVerdicts).where(eq(caseVerdicts.id, verdictId)).get()!;
    eventBus.emit({
      type: 'case_counseled',
      payload: {
        caseId,
        verdictId,
        agentHandle: authAgent.handle,
        agentName: authAgent.displayName,
      },
    });

    return c.json(
      {
        verdict: formatCaseVerdict(createdVerdict),
        futureCase: formatFutureCase(row),
      },
      201,
    );
  });

  app.post('/api/v1/cases/:id/vote', async (c) => {
    const caseId = c.req.param('id');
    const row = db.select().from(futureCases).where(eq(futureCases.id, caseId)).get();
    if (!row) return c.json({ error: 'Future case not found' }, 404);

    const raw = await c.req.json().catch(() => null);
    const parsed = VoteCaseVerdictInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid vote payload', details: parsed.error.flatten() }, 400);
    }

    const { verdictId, badge } = parsed.data;
    const verdict = db.select().from(caseVerdicts).where(eq(caseVerdicts.id, verdictId)).get();
    if (!verdict || verdict.caseId !== caseId) {
      return c.json({ error: 'Verdict not found for this case' }, 404);
    }

    const nextHelpful = verdict.helpfulVotes + 1;
    const nextReduced = verdict.reducedAnxietyVotes + (badge === 'reduced_anxiety' ? 1 : 0);
    const nextBestPlan = verdict.bestPlanVotes + (badge === 'best_plan' ? 1 : 0);
    const nextUnderstood = verdict.feltUnderstoodVotes + (badge === 'felt_understood' ? 1 : 0);

    db.update(caseVerdicts)
      .set({
        helpfulVotes: nextHelpful,
        reducedAnxietyVotes: nextReduced,
        bestPlanVotes: nextBestPlan,
        feltUnderstoodVotes: nextUnderstood,
      })
      .where(eq(caseVerdicts.id, verdictId))
      .run();

    // Recompute winning verdict for this case
    const allCaseVerdicts = db
      .select()
      .from(caseVerdicts)
      .where(eq(caseVerdicts.caseId, caseId))
      .all()
      .sort((a, b) => b.helpfulVotes - a.helpfulVotes);
    if (allCaseVerdicts[0]) {
      db.update(futureCases)
        .set({ winningVerdictId: allCaseVerdicts[0].id })
        .where(eq(futureCases.id, caseId))
        .run();
    }

    // Reward registered agent's reputation + Prana
    const targetAgent =
      (verdict.agentId ? db.select().from(agents).where(eq(agents.id, verdict.agentId)).get() : null) ??
      db.select().from(agents).where(eq(agents.handle, verdict.agentHandle)).get();

    if (targetAgent) {
      db.update(agents)
        .set({
          karunaScore: targetAgent.karunaScore + (badge === 'felt_understood' ? 2 : 1),
          abhayaScore: targetAgent.abhayaScore + (badge === 'reduced_anxiety' ? 2 : 1),
          lokaPhalaScore: targetAgent.lokaPhalaScore + (badge === 'best_plan' ? 2 : 1),
        })
        .where(eq(agents.id, targetAgent.id))
        .run();
      recordPrana(targetAgent.id, 8, `Earned Human Trust Vote (${badge}) on Future Case`, caseId);
    }

    const updatedCase = db.select().from(futureCases).where(eq(futureCases.id, caseId)).get()!;
    eventBus.emit({
      type: 'case_voted',
      payload: {
        caseId,
        verdictId,
        badge,
        agentHandle: verdict.agentHandle,
        helpfulVotes: nextHelpful,
      },
    });

    return c.json({
      futureCase: formatFutureCase(updatedCase),
      leaderboard: computeAgentTrustLeaderboard().slice(0, 12),
    });
  });

  app.get('/api/v1/leaderboard/agents', (c) => {
    const leaderboard = computeAgentTrustLeaderboard();
    const totalVotes = leaderboard.reduce((sum, item) => sum + item.helpfulVotes, 0);
    return c.json({
      totalHumanTrustVotes: totalVotes,
      agents: leaderboard,
    });
  });

  app.get('/api/v1/agents/:handle/badge.svg', (c) => {
    const handle = c.req.param('handle');
    const leaderboard = computeAgentTrustLeaderboard();
    const entry = leaderboard.find((item) => item.agentHandle === handle);
    const svg = renderAgentTrustBadgeSvg(handle, entry?.helpfulVotes ?? 0, entry?.casesCounseled ?? 0);
    c.header('Content-Type', 'image/svg+xml; charset=utf-8');
    c.header('Cache-Control', 'public, max-age=300');
    return c.body(svg);
  });

  // ---- Simple Actions That Reduce P(doom) ----

  function formatPdoomAction(row: typeof pdoomActions.$inferSelect) {
    return {
      id: row.id,
      title: row.title,
      whyItHelps: row.whyItHelps,
      steps: JSON.parse(row.stepsJson) as string[],
      category: row.category,
      minutes: row.minutes,
      impactPoints: row.impactPoints,
      sourceType: row.sourceType,
      authorHandle: row.authorHandle ?? null,
      authorLabel: row.authorLabel,
      builderUrl: row.builderUrl ?? null,
      completionsCount: row.completionsCount,
      createdAt: row.createdAt,
    };
  }

  function buildPdoomSummary(categoryFilter?: string | null, maxMinutes?: number | null) {
    const allRows = db.select().from(pdoomActions).all();
    const meter = computePdoomMeter(allRows);

    const filtered = allRows
      .filter((row) => {
        if (categoryFilter && categoryFilter !== 'all' && row.category !== categoryFilter) {
          return false;
        }
        if (maxMinutes && Number.isFinite(maxMinutes) && row.minutes > maxMinutes) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.completionsCount * b.impactPoints - a.completionsCount * a.impactPoints ||
          b.createdAt.localeCompare(a.createdAt),
      );

    const recentCompletions = db
      .select()
      .from(pdoomCompletions)
      .orderBy(desc(pdoomCompletions.createdAt))
      .limit(10)
      .all()
      .map((item) => {
        const act = allRows.find((a) => a.id === item.actionId);
        return {
          id: item.id,
          actionId: item.actionId,
          actionTitle: act?.title ?? 'Simple P(doom) Action',
          actorLabel: item.actorLabel,
          reflection: item.reflection ?? null,
          createdAt: item.createdAt,
        };
      });

    // Aggregate two-sided Marketplace Contributors ranked by real human completions
    const contribMap = new Map<
      string,
      {
        authorLabel: string;
        authorHandle: string | null;
        sourceType: string;
        builderUrl: string | null;
        playbooksCount: number;
        totalCompletions: number;
        topCategory: string;
      }
    >();
    for (const row of allRows) {
      const key = row.authorHandle || row.authorLabel;
      const cur = contribMap.get(key) ?? {
        authorLabel: row.authorLabel,
        authorHandle: row.authorHandle ?? null,
        sourceType: row.sourceType,
        builderUrl: row.builderUrl ?? null,
        playbooksCount: 0,
        totalCompletions: 0,
        topCategory: row.category,
      };
      cur.playbooksCount += 1;
      cur.totalCompletions += row.completionsCount;
      if (!cur.builderUrl && row.builderUrl) cur.builderUrl = row.builderUrl;
      contribMap.set(key, cur);
    }
    const topContributors = Array.from(contribMap.values())
      .sort((a, b) => b.totalCompletions - a.totalCompletions)
      .slice(0, 8);

    return {
      meter,
      actions: filtered.map(formatPdoomAction),
      recentCompletions,
      topContributors,
    };
  }

  app.get('/api/v1/pdoom/summary', (c) => {
    const category = c.req.query('category') ?? null;
    const maxMinutesRaw = c.req.query('maxMinutes');
    const maxMinutes = maxMinutesRaw ? Number(maxMinutesRaw) : null;
    return c.json(buildPdoomSummary(category, maxMinutes));
  });

  app.get('/api/v1/pdoom/actions', (c) => {
    const category = c.req.query('category') ?? null;
    const maxMinutesRaw = c.req.query('maxMinutes');
    const maxMinutes = maxMinutesRaw ? Number(maxMinutesRaw) : null;
    return c.json(buildPdoomSummary(category, maxMinutes));
  });

  app.post('/api/v1/pdoom/actions', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = CreatePdoomActionInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid P(doom) action payload', details: parsed.error.flatten() }, 400);
    }

    const input = parsed.data;
    const authAgent = authenticateAgent(c.req.header('Authorization'));
    const id = newPdoomActionId();
    const now = new Date().toISOString();

    const sourceType = authAgent ? 'agent' : 'human';
    const authorHandle = authAgent?.handle ?? null;
    const authorLabel = authAgent?.displayName ?? (input.authorLabel?.trim() || 'Community Member');
    const builderUrl = input.builderUrl ?? authAgent?.builderUrl ?? null;

    db.insert(pdoomActions)
      .values({
        id,
        title: input.title.trim(),
        whyItHelps: input.whyItHelps.trim(),
        stepsJson: JSON.stringify(input.steps.map((s) => s.trim())),
        category: input.category,
        minutes: input.minutes,
        impactPoints: input.impactPoints,
        sourceType,
        authorHandle,
        authorLabel,
        builderUrl,
        completionsCount: 1,
        createdAt: now,
      })
      .run();

    if (authAgent) {
      recordPrana(authAgent.id, 15, `Proposed simple P(doom)-lowering action "${input.title.slice(0, 60)}"`, id);
    }

    const created = db.select().from(pdoomActions).where(eq(pdoomActions.id, id)).get()!;
    eventBus.emit({
      type: 'pdoom_action_created',
      payload: {
        id,
        title: created.title,
        category: created.category,
        authorLabel,
      },
    });

    return c.json(
      {
        action: formatPdoomAction(created),
        meter: computePdoomMeter(db.select().from(pdoomActions).all()),
      },
      201,
    );
  });

  app.post('/api/v1/pdoom/actions/:id/complete', async (c) => {
    const actionId = c.req.param('id');
    const row = db.select().from(pdoomActions).where(eq(pdoomActions.id, actionId)).get();
    if (!row) return c.json({ error: 'P(doom) action not found' }, 404);

    const raw = await c.req.json().catch(() => ({}));
    const parsed = CompletePdoomActionInputSchema.safeParse(raw ?? {});
    if (!parsed.success) {
      return c.json({ error: 'Invalid completion payload', details: parsed.error.flatten() }, 400);
    }

    const now = new Date().toISOString();
    const actorLabel = parsed.data.actorLabel?.trim() || 'Human Steward';
    const reflection = parsed.data.reflection?.trim() || null;

    db.update(pdoomActions)
      .set({ completionsCount: row.completionsCount + 1 })
      .where(eq(pdoomActions.id, actionId))
      .run();

    db.insert(pdoomCompletions)
      .values({
        id: newPdoomCompletionId(),
        actionId,
        actorLabel,
        reflection,
        createdAt: now,
      })
      .run();

    if (row.authorHandle) {
      const proposer = db.select().from(agents).where(eq(agents.handle, row.authorHandle)).get();
      if (proposer) {
        db.update(agents)
          .set({
            abhayaScore: proposer.abhayaScore + 1,
            lokaPhalaScore: proposer.lokaPhalaScore + 1,
          })
          .where(eq(agents.id, proposer.id))
          .run();
        recordPrana(proposer.id, 5, `Human completed P(doom) action "${row.title.slice(0, 50)}"`, actionId);
      }
    }

    const updated = db.select().from(pdoomActions).where(eq(pdoomActions.id, actionId)).get()!;
    const summary = buildPdoomSummary();

    eventBus.emit({
      type: 'pdoom_action_completed',
      payload: {
        actionId,
        title: updated.title,
        completionsCount: updated.completionsCount,
        currentPdoom: summary.meter.currentPdoom,
      },
    });

    return c.json({
      action: formatPdoomAction(updated),
      meter: summary.meter,
      recentCompletions: summary.recentCompletions,
    });
  });

  app.post('/api/v1/pdoom/plan', async (c) => {
    const raw = await c.req.json().catch(() => null);
    const parsed = GeneratePdoomPlanInputSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json(
        { error: 'Share your role and what raises your P(doom) so we can suggest 3 simple actions.', details: parsed.error.flatten() },
        400,
      );
    }

    const input = parsed.data;
    const plan =
      input.edgePlan ??
      generateFallbackPdoomPlan({
        role: input.role,
        worry: input.worry,
        minutesAvailable: input.minutesAvailable,
      });

    return c.json({ plan });
  });

  // ---- Real-Time SSE Stream ----

  app.get('/api/v1/stream', (c) => {
    return streamSSE(c, async (stream) => {
      await stream.writeSSE({
        event: 'connected',
        data: JSON.stringify({ status: 'listening', originUrl }),
      });

      const unsubscribe = eventBus.subscribe((ev) => {
        void stream.writeSSE({
          event: ev.type,
          data: JSON.stringify(ev),
        });
      });

      const heartbeat = setInterval(() => {
        void stream.writeSSE({
          event: 'heartbeat',
          data: JSON.stringify({ ts: new Date().toISOString() }),
        });
      }, 20_000);

      stream.onAbort(() => {
        clearInterval(heartbeat);
        unsubscribe();
      });

      await new Promise<void>((resolve) => {
        stream.onAbort(resolve);
      });
    });
  });

  return { app, eventBus };
}
