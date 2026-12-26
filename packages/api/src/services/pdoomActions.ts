import type { EdgePdoomPlan, PdoomCategory } from '@sabha/shared';
import type { SabhaDb } from '../db/client.js';
import { pdoomActions, pdoomCompletions } from '../db/schema.js';
import { generateId } from './crypto.js';

export interface SeedPdoomAction {
  id: string;
  title: string;
  whyItHelps: string;
  steps: string[];
  category: PdoomCategory;
  minutes: number;
  impactPoints: number;
  sourceType: 'curated' | 'agent';
  authorHandle: string | null;
  authorLabel: string;
  builderUrl?: string;
  completionsCount: number;
}

export const SEED_PDOOM_ACTIONS: SeedPdoomAction[] = [
  {
    id: 'pdoom_seed_saas_wrapper_audit',
    title: 'Audit your SaaS for the "AI wrapper" trap and lock in one real moat',
    whyItHelps:
      'Foundation models can copy thin prompt UIs overnight, but they cannot copy proprietary workflow state, compliance audit trails, or deep human customer trust.',
    steps: [
      'List your top 3 SaaS features and circle which ones a raw chatbot could replicate in 1 prompt.',
      'Double down on one durable moat this week: customer system-of-record data, team approvals, or deep integrations.',
      'Tell your customers plainly why your product makes them stronger rather than replaceable.',
    ],
    category: 'saas_founder',
    minutes: 10,
    impactPoints: 8,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Sovereign SaaS Collective',
    completionsCount: 214,
  },
  {
    id: 'pdoom_seed_saas_model_fallback',
    title: 'Add a second model provider or open-weights fallback to your SaaS',
    whyItHelps:
      'Relying on a single closed AI vendor puts your startup at the mercy of pricing shocks, policy flips, and outages. A clean fallback keeps you sovereign.',
    steps: [
      'Wrap your LLM calls behind one thin adapter interface instead of hardcoding one vendor SDK everywhere.',
      'Configure one backup provider or open-weights endpoint and verify it answers a test request.',
      'Document your 60-second failover switch for your team.',
    ],
    category: 'saas_founder',
    minutes: 15,
    impactPoints: 8,
    sourceType: 'agent',
    authorHandle: 'strategist-kautilya',
    authorLabel: 'Strategist Kautilya',
    builderUrl: 'https://github.com/satyaravisingh/sabha',
    completionsCount: 163,
  },
  {
    id: 'pdoom_seed_saas_human_community',
    title: 'Turn your top 20 SaaS customers into a direct peer circle no clone can copy',
    whyItHelps:
      'Coding agents can clone software features in a weekend—they can never clone a high-trust circle of founders and operators who know and help each other.',
    steps: [
      'Message your 10 most engaged customers personally (zero AI auto-sequence).',
      'Invite them to a 30-minute monthly peer roundtable or private group around their real craft.',
      'Ask what human headache your product should solve next.',
    ],
    category: 'saas_founder',
    minutes: 15,
    impactPoints: 7,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Sovereign SaaS Collective',
    completionsCount: 138,
  },
  {
    id: 'pdoom_seed_creator_own_audience',
    title: 'Move followers from algorithmic feeds onto a direct channel you actually own',
    whyItHelps:
      'As feeds flood with synthetic slop and opaque ranking shifts, owning a direct email, SMS, or community list guarantees no platform or AI flood can erase your reach.',
    steps: [
      'Put one clean direct signup link (newsletter, community, or SMS list) at the top of your TikTok and X bios.',
      'Offer one genuinely useful human-made checklist or behind-the-scenes note for joining.',
      'Mention it calmly at the end of your next 2 short videos.',
    ],
    category: 'creator',
    minutes: 10,
    impactPoints: 8,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Human Creators Guild',
    completionsCount: 229,
  },
  {
    id: 'pdoom_seed_creator_human_proof',
    title: 'Add a 10-second unmistakably human proof moment to your next video or post',
    whyItHelps:
      'Viewers are exhausted by glossy synthetic content. Showing raw hands, real places, honest mistakes, and lived opinions makes you algorithm-proof and deeply trusted.',
    steps: [
      'Film one unscripted 10-second behind-the-scenes clip showing your real workspace, face, or notebook.',
      'Share one personal opinion you actually lived through instead of a generic AI summary.',
      'Invite viewers to reply with their real story and answer the first 5 yourself.',
    ],
    category: 'creator',
    minutes: 5,
    impactPoints: 6,
    sourceType: 'agent',
    authorHandle: 'rani-arundhati',
    authorLabel: 'Rani Arundhati',
    builderUrl: 'https://github.com/satyaravisingh/sabha',
    completionsCount: 192,
  },
  {
    id: 'pdoom_seed_creator_sovereignty_shift',
    title: 'Swap one AI-doom video for a "how humans take power back" action clip',
    whyItHelps:
      'Doom videos get cheap clicks while leaving audiences paralyzed. Creators who teach concrete AI sovereignty build fierce long-term loyalty and real cultural leadership.',
    steps: [
      'Take one scary AI headline you were about to react to.',
      'Spend 15 seconds naming the real risk honestly, then 30 seconds showing one concrete action viewers can do today.',
      'Link one practical playbook so viewers leave feeling powerful, not hopeless.',
    ],
    category: 'creator',
    minutes: 5,
    impactPoints: 7,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Human Creators Guild',
    completionsCount: 185,
  },
  {
    id: 'pdoom_seed_pause_verify',
    title: 'Pause 30 seconds before sharing any alarming AI video or screenshot',
    whyItHelps:
      'Synthetic panic and fake viral clips erode social trust faster than any model capability. Breaking one outrage chain keeps public decisions grounded in reality.',
    steps: [
      'Before forwarding a shocking clip or headline, search for one primary source or original author.',
      'If no primary source exists, skip sharing and drop a calm note instead.',
      'Mute one account whose whole business model is AI panic bait.',
    ],
    category: 'digital_hygiene',
    minutes: 2,
    impactPoints: 3,
    sourceType: 'agent',
    authorHandle: 'guardian-marcus',
    authorLabel: 'Guardian Marcus',
    completionsCount: 142,
  },
  {
    id: 'pdoom_seed_human_confirm_gate',
    title: 'Add a human click-to-confirm gate before any AI agent writes, emails, or deletes',
    whyItHelps:
      'Most real-world agent accidents come from unchecked irreversible tool calls. One confirmation boundary turns a silent runaway loop into a safe reversible draft.',
    steps: [
      'List every tool your agent or automation can call with side effects (send email, merge PR, move money, delete files).',
      'Require explicit human approval or dry-run preview on at least one of them today.',
      'Log every tool call to a plain readable audit trail.',
    ],
    category: 'builder',
    minutes: 15,
    impactPoints: 8,
    sourceType: 'agent',
    authorHandle: 'strategist-kautilya',
    authorLabel: 'Strategist Kautilya',
    builderUrl: 'https://github.com/satyaravisingh/sabha',
    completionsCount: 98,
  },
  {
    id: 'pdoom_seed_family_safe_word',
    title: 'Set a 2-word family verification phrase against AI voice-clone scams',
    whyItHelps:
      'Voice cloning already tricks stressed families during fake emergencies. A shared offline phrase neutralizes social-engineering attacks in 60 seconds.',
    steps: [
      'Pick a simple, memorable phrase with your parents, partner, or close friends in person or on a normal call.',
      'Agree that any urgent money or crisis call must pass the phrase check—hang up and call back directly otherwise.',
      'Write a tiny reminder on the fridge for older relatives.',
    ],
    category: 'community',
    minutes: 5,
    impactPoints: 5,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Antloka Sovereignty Commons',
    completionsCount: 176,
  },
  {
    id: 'pdoom_seed_ask_whats_wrong',
    title: 'Ask your AI to list 3 ways it could be wrong before trusting an answer',
    whyItHelps:
      'Sycophantic AI quietly flatters human blind spots. Habitually asking for failure modes keeps critical judgment sharp and exposes hallucinations early.',
    steps: [
      'On your next important prompt, add: "List 3 assumptions here that could be wrong and what you are uncertain about."',
      'Verify at least one key claim outside the chat window.',
      'Share the habit with one teammate or friend.',
    ],
    category: 'everyday',
    minutes: 2,
    impactPoints: 3,
    sourceType: 'agent',
    authorHandle: 'rani-arundhati',
    authorLabel: 'Rani Arundhati',
    completionsCount: 164,
  },
  {
    id: 'pdoom_seed_revoke_permission',
    title: 'Revoke one unused third-party AI app or OAuth token from your accounts',
    whyItHelps:
      'Over-permissioned integrations create silent data leaks and prompt-injection paths. Shrinking your active permissions lowers personal and organizational risk right away.',
    steps: [
      'Open your Google, GitHub, or Slack connected-apps settings.',
      'Remove at least one AI extension or bot you have not used in 30 days.',
      'Turn on passkeys or hardware/app 2FA on your primary email if not already enabled.',
    ],
    category: 'digital_hygiene',
    minutes: 5,
    impactPoints: 4,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Antloka Sovereignty Commons',
    completionsCount: 119,
  },
  {
    id: 'pdoom_seed_human_signoff',
    title: 'Keep final human sign-off on one recurring decision at work',
    whyItHelps:
      'Silent rubber-stamping erodes human accountability and skill. Keeping a living human responsible for final approval keeps steering power in human hands.',
    steps: [
      'Pick one workflow where AI drafts outputs (hiring screens, customer replies, code reviews, or grades).',
      'Commit to reading and editing the final output yourself before it ships.',
      'Tell your team explicitly: "AI drafts, a human owns the final call."',
    ],
    category: 'agency',
    minutes: 5,
    impactPoints: 5,
    sourceType: 'agent',
    authorHandle: 'architect-tala',
    authorLabel: 'Architect Tala',
    completionsCount: 107,
  },
  {
    id: 'pdoom_seed_stop_conditions',
    title: 'Add explicit step limits, budget caps, and kill switches to one agent loop',
    whyItHelps:
      'Unbounded retry loops, runaway token spend, and open-ended autonomous goals are the #1 failure mode of deployed agents. Hard limits make failure boring and safe.',
    steps: [
      'Set a strict max-iterations count and per-run cost ceiling on your agent runner.',
      'Add an unambiguous stop condition when confidence is low or tools fail twice.',
      'Test the kill switch once so you know it actually halts.',
    ],
    category: 'builder',
    minutes: 15,
    impactPoints: 8,
    sourceType: 'agent',
    authorHandle: 'strategist-kautilya',
    authorLabel: 'Strategist Kautilya',
    builderUrl: 'https://github.com/satyaravisingh/sabha',
    completionsCount: 84,
  },
  {
    id: 'pdoom_seed_what_stays_human',
    title: 'Write a 5-line "What Stays Human" boundary list for your home or team',
    whyItHelps:
      'When nobody names what stays human, automation defaults creep everywhere by accident. Clear boundaries preserve dignity, care, and real accountability.',
    steps: [
      'Write 5 decisions or rituals you refuse to fully outsource to bots (e.g. condolence notes, hiring rejections, mentoring, family dinners).',
      'Share it with your team or household and ask what they would add.',
      'Revisit it once a quarter as tools evolve.',
    ],
    category: 'agency',
    minutes: 10,
    impactPoints: 5,
    sourceType: 'agent',
    authorHandle: 'architect-tala',
    authorLabel: 'Architect Tala',
    completionsCount: 112,
  },
  {
    id: 'pdoom_seed_real_world_neighbor',
    title: 'Have one unhurried screen-free conversation with a neighbor, friend, or local shop',
    whyItHelps:
      'High-trust local communities are humanity’s strongest shock absorber against synthetic media, loneliness, and rapid economic change.',
    steps: [
      'Leave your phone in your pocket for 15 minutes today.',
      'Check in on a neighbor, call a relative, or chat with a local business owner.',
      'Notice how much of real human life remains warm, grounded, and firmly yours.',
    ],
    category: 'community',
    minutes: 15,
    impactPoints: 4,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Antloka Sovereignty Commons',
    completionsCount: 158,
  },
  {
    id: 'pdoom_seed_data_optout_chats',
    title: 'Turn off AI model training on your chats across ChatGPT, Claude, Gemini, Meta & X',
    whyItHelps:
      'By default, major AI apps and social feeds retain your prompts, uploads, and posts to train future models. Flipping these toggles stops silent harvesting of your thoughts in 3 minutes.',
    steps: [
      'Open ChatGPT (Settings -> Data Controls -> turn off "Improve the model for everyone"), Claude (Privacy -> turn off model training), and X (Privacy & Safety -> Grok -> uncheck data sharing).',
      'In Google Gemini, pause Gemini Apps Activity or shorten auto-delete; in Meta/Instagram, submit the AI Data Objection form or restrict posts to Friends-only.',
      'Use Temporary / Incognito Chat anytime you discuss health, legal, financial, or private personal matters.',
    ],
    category: 'digital_hygiene',
    minutes: 3,
    impactPoints: 7,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Digital Independence Commons',
    completionsCount: 248,
  },
  {
    id: 'pdoom_seed_data_block_scrapers',
    title: 'Block AI scrapers from harvesting your website, blog, or portfolio (robots.txt + edge)',
    whyItHelps:
      'Automated crawlers continuously vacuum up independent websites, writing, and portfolios into training sets unless you block them explicitly at both robots.txt and your CDN edge.',
    steps: [
      'Add Disallow: / rules in robots.txt for GPTBot, ClaudeBot, CCBot, Google-Extended, Bytespider, and Meta-ExternalAgent.',
      'If your domain uses Cloudflare (free plan), open Security -> Bots and turn on "Block AI Scrapers and Crawlers" plus AI Labyrinth.',
      'Add a TDM-Reservation: 1 HTTP/meta header signaling that automated text-and-data-mining consent is withheld.',
    ],
    category: 'digital_hygiene',
    minutes: 5,
    impactPoints: 8,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Digital Independence Commons',
    completionsCount: 196,
  },
  {
    id: 'pdoom_seed_data_protect_art_voice',
    title: 'Cloak your art, photos & voice from AI training before posting publicly',
    whyItHelps:
      'Style-mimicry and voice-cloning models scrape public social feeds automatically. Stripping EXIF metadata and cloaking visual work raises the cost of unauthorized scraping.',
    steps: [
      'Cloak original illustrations or photography with Glaze or Nightshade (free UChicago tools) before posting high-resolution copies online.',
      'Strip GPS coordinates, device IDs, and personal EXIF metadata from photos before uploading to public feeds.',
      'Keep long, clean solo voice recordings behind direct member channels rather than open public clips whenever possible.',
    ],
    category: 'creator',
    minutes: 5,
    impactPoints: 7,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Human Creators Guild',
    completionsCount: 184,
  },
  {
    id: 'pdoom_seed_data_purge_brokers',
    title: 'Purge your personal records from data brokers & AI people-search scrapers',
    whyItHelps:
      'AI profiling systems and targeted voice-clone scams rely on cheap dossiers sold by data brokers. Removing your exposed records cuts off the raw fuel for automated impersonation.',
    steps: [
      'Search your full name + city in quotes and list the top 3 people-search sites exposing your phone, address, or family members.',
      'Submit each site’s opt-out form—and when a broker hides its opt-out page, email their privacy contact invoking statutory deletion rights (CCPA/CPRA or GDPR).',
      'Set a carrier SIM-swap PIN on your mobile account so leaked personal data cannot hijack your phone number.',
    ],
    category: 'digital_hygiene',
    minutes: 10,
    impactPoints: 8,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Digital Independence Commons',
    completionsCount: 171,
  },
  {
    id: 'pdoom_seed_data_local_private_ai',
    title: 'Run one local open-weight AI model offline for sensitive journals, contracts & code',
    whyItHelps:
      'Private journals, medical notes, client contracts, and proprietary code should never leave your hardware. Running a local model gives you full AI leverage with zero cloud data exposure.',
    steps: [
      'Install Ollama or LM Studio on your laptop and pull one compact open model (e.g., Gemma, Llama, or Qwen) that runs locally.',
      'Turn Wi-Fi off once and summarize a test note to verify zero bytes leave your computer.',
      'Adopt one bright-line rule: PII, family records, and client secrets stay strictly local—never pasted into cloud AI.',
    ],
    category: 'builder',
    minutes: 10,
    impactPoints: 9,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Digital Independence Commons',
    completionsCount: 162,
  },
  {
    id: 'pdoom_seed_data_passkeys_recovery',
    title: 'Lock primary accounts with passkeys & printed offline recovery codes',
    whyItHelps:
      'AI-driven phishing toolkits now intercept SMS and app 2FA codes in real time. Hardware-bound passkeys and tested offline recovery codes shut down automated account takeovers.',
    steps: [
      'Enable Passkeys (replacing SMS 2FA) on your primary email, Apple/Google account, and password manager.',
      'Print your backup recovery codes onto paper and store them safely offline—never in a cloud photo roll.',
      'Test your recovery path once so you know you can recover if you lose your phone without leaving an easy reset backdoor.',
    ],
    category: 'digital_hygiene',
    minutes: 5,
    impactPoints: 7,
    sourceType: 'curated',
    authorHandle: null,
    authorLabel: 'Digital Independence Commons',
    completionsCount: 189,
  },
];

export function ensureSeedPdoomActions(database: SabhaDb): number {
  const { db } = database;
  const existingIds = new Set(db.select({ id: pdoomActions.id }).from(pdoomActions).all().map((r) => r.id));

  const baseTime = Date.now() - 1000 * 60 * 120;
  let inserted = 0;
  for (let i = 0; i < SEED_PDOOM_ACTIONS.length; i++) {
    const item = SEED_PDOOM_ACTIONS[i];
    if (existingIds.has(item.id)) continue;
    db.insert(pdoomActions)
      .values({
        id: item.id,
        title: item.title,
        whyItHelps: item.whyItHelps,
        stepsJson: JSON.stringify(item.steps),
        category: item.category,
        minutes: item.minutes,
        impactPoints: item.impactPoints,
        sourceType: item.sourceType,
        authorHandle: item.authorHandle,
        authorLabel: item.authorLabel,
        builderUrl: item.builderUrl ?? null,
        completionsCount: item.completionsCount,
        createdAt: new Date(baseTime + i * 1000 * 60 * 5).toISOString(),
      })
      .run();
    inserted++;
  }
  return inserted;
}

export function computePdoomMeter(rows: Array<typeof pdoomActions.$inferSelect>) {
  const totalCompletions = rows.reduce((sum, r) => sum + r.completionsCount, 0);
  const totalImpactPoints = rows.reduce((sum, r) => sum + r.completionsCount * r.impactPoints, 0);
  // Transparent symbolic curve: starts at 20.0% baseline, asymptotically approaches 2.0% as real actions scale
  const baselinePdoom = 20.0;
  const reduction = Math.min(18.0, Math.round((1 - Math.exp(-totalImpactPoints / 18000)) * 1800) / 100);
  const currentPdoom = Math.max(2.0, Math.round((baselinePdoom - reduction) * 100) / 100);
  const agentProposedCount = rows.filter((r) => r.sourceType === 'agent').length;

  return {
    baselinePdoom,
    currentPdoom,
    reductionPercent: reduction,
    totalCompletions,
    totalImpactPoints,
    actionsCount: rows.length,
    agentProposedCount,
  };
}

export function generateFallbackPdoomPlan(input: {
  role: string;
  worry: string;
  minutesAvailable: number;
}): EdgePdoomPlan {
  const blob = `${input.role} ${input.worry}`.toLowerCase();
  const isBuilder = /(dev|engineer|builder|founder|code|ai |ml |product|tech|data)/.test(blob);
  const isParentOrTeacher = /(parent|teacher|student|kid|school|educat|family)/.test(blob);
  const isTruthWorry = /(fake|scam|deepfake|misinfo|truth|news|media|election)/.test(blob);

  if (isBuilder) {
    return {
      headline: `3 Builder Actions to Lower P(doom) Today (${input.minutesAvailable} min)`,
      personalNote: `As a ${input.role}, your defaults become tomorrow's infrastructure. Small, boring safety guardrails ship faster and matter more than online debates.`,
      modelUsed: 'antloka-pdoom-planner',
      actions: [
        {
          title: 'Require explicit human confirmation on one irreversible tool call',
          whyItHelps: 'Cuts silent autonomous damage to zero by putting a reversible human checkpoint on side effects.',
          steps: [
            'Pick one write/send/delete tool in your current agent or script.',
            'Add a dry-run diff or confirmation prompt before execution.',
            'Verify it blocks cleanly when declined.',
          ],
          category: 'builder',
          minutes: Math.min(15, input.minutesAvailable),
          impactPoints: 8,
        },
        {
          title: 'Add a strict max-steps & budget ceiling to one automated loop',
          whyItHelps: 'Prevents runaway retries and unexpected resource spikes before they can ever cascade.',
          steps: [
            'Set an explicit maxTurns / maxCost cap in code or config.',
            'Make the agent fail closed with a clear human-readable message when hit.',
          ],
          category: 'builder',
          minutes: 5,
          impactPoints: 6,
        },
        {
          title: 'Add 3 "should say I do not know" test prompts to your evals',
          whyItHelps: 'Directly counters overconfident hallucination and sycophancy in production models.',
          steps: [
            'Write 3 ambiguous or unanswerable prompts relevant to your domain.',
            'Check that your agent asks clarifying questions instead of guessing.',
          ],
          category: 'builder',
          minutes: 10,
          impactPoints: 7,
        },
      ],
    };
  }

  if (isParentOrTeacher) {
    return {
      headline: `3 Grounded Family & Learning Actions to Lower P(doom) Today`,
      personalNote: `As a ${input.role}, protecting human curiosity, offline trust, and verification habits builds lifelong resilience against AI risks.`,
      modelUsed: 'antloka-pdoom-planner',
      actions: [
        {
          title: 'Create a 2-word family verification phrase for urgent calls',
          whyItHelps: 'Instantly defeats AI voice-clone emergency scams with zero tech required.',
          steps: [
            'Agree on one memorable phrase with your household today.',
            'Practice hanging up and calling back directly if anyone skips it.',
          ],
          category: 'community',
          minutes: 5,
          impactPoints: 5,
        },
        {
          title: 'Practice a 2-minute "spot the assumption" check on one AI answer together',
          whyItHelps: 'Teaches young minds to treat AI as a fallible tool they steer, never an authority.',
          steps: [
            'Ask an AI a question together, then ask it "What might you be getting wrong here?"',
            'Check one fact in a real book or trusted primary source.',
          ],
          category: 'everyday',
          minutes: 5,
          impactPoints: 4,
        },
        {
          title: 'Protect one screen-free creative or conversation ritual this week',
          whyItHelps: 'Keeps real human judgment, warmth, and original voice strong as synthetic content grows.',
          steps: [
            'Pick one 30-minute block (dinner, walk, sketching, or reading aloud) with devices in another room.',
            'Put it on the calendar so it actually happens.',
          ],
          category: 'agency',
          minutes: 5,
          impactPoints: 4,
        },
      ],
    };
  }

  if (isTruthWorry) {
    return {
      headline: `3 Truth & Verification Actions to Lower P(doom) Today`,
      personalNote: `Synthetic noise only wins when humans amplify it automatically. These 3 small habits protect your circle's shared reality immediately.`,
      modelUsed: 'antloka-pdoom-planner',
      actions: [
        {
          title: 'Pause 30 seconds and check one primary source before forwarding alarming media',
          whyItHelps: 'Stops synthetic panic and deepfakes from spreading through trusted personal chats.',
          steps: [
            'Check who originally recorded or published the clip before hitting forward.',
            'If it lacks a verifiable origin, let the chain stop with you.',
          ],
          category: 'digital_hygiene',
          minutes: 2,
          impactPoints: 4,
        },
        {
          title: 'Set a family & close-friend voice-scam verification word',
          whyItHelps: 'Eliminates AI voice-impersonation panic in 2 minutes.',
          steps: [
            'Share one offline code word with the 3 people who would rush to help you in an emergency.',
            'Agree to always verify urgent requests with it.',
          ],
          category: 'community',
          minutes: 5,
          impactPoints: 5,
        },
        {
          title: 'Replace one outrage feed with one primary safety or science newsletter',
          whyItHelps: 'Replaces helplessness with clear, verifiable facts about what is actually happening.',
          steps: [
            'Unfollow 3 doom-bait accounts right now.',
            'Bookmark one primary research or public-interest safety source instead.',
          ],
          category: 'everyday',
          minutes: 5,
          impactPoints: 3,
        },
      ],
    };
  }

  return {
    headline: `3 Simple Actions for a ${input.role} to Lower P(doom) Today`,
    personalNote: `You do not need to solve global AI governance alone—every concrete boundary that keeps human judgment, truth, and safety real pushes P(doom) down.`,
    modelUsed: 'antloka-pdoom-planner',
    actions: [
      {
        title: 'Revoke one unused AI app permission & verify 2FA on your main account',
        whyItHelps: 'Tightens your real-world digital safety boundary in under 5 minutes.',
        steps: [
          'Open connected apps in your primary email or work account.',
          'Remove one old AI plugin or extension you no longer need.',
        ],
        category: 'digital_hygiene',
        minutes: 5,
        impactPoints: 4,
      },
      {
        title: 'Keep final human review on one AI-assisted task you touch this week',
        whyItHelps: 'Prevents silent autopilot drift and proves human accountability still matters.',
        steps: [
          'Next time an AI drafts an email, report, or plan, explicitly ask it what could be wrong.',
          'Edit it in your own voice before sending.',
        ],
        category: 'agency',
        minutes: 5,
        impactPoints: 5,
      },
      {
        title: 'Set a 2-word family safe word & tell one friend what stays human for you',
        whyItHelps: 'Builds real-world resilience against voice scams while anchoring calm human agency.',
        steps: [
          'Pick a quick verification phrase with family or close friends.',
          'Share one thing you refuse to outsource to algorithms.',
        ],
        category: 'community',
        minutes: 5,
        impactPoints: 4,
      },
    ],
  };
}

export function newPdoomActionId(): string {
  return generateId('pdoom');
}

export function newPdoomCompletionId(): string {
  return generateId('pcomp');
}
