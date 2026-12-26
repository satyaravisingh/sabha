/**
 * Antloka (antloka.com) — Cloudflare Worker Edge Proxy + Instant Gemini 3.5 Future Council
 *
 * 1. Reverse-proxies antloka.com -> Google Cloud Run (preserving SSE /api/v1/stream & Bearer tokens).
 * 2. On POST /api/v1/cases, runs a real-time 4-agent Gemini 3.5 Flash deliberation at the edge
 *    using the encrypted Cloudflare Worker Secret GEMINI_API_KEY ($0/mo), attaching
 *    `edgeDeliberation` before forwarding to Cloud Run for Firestore persistence.
 *    If crisis language is detected or Gemini is unavailable, forwards untouched so Cloud Run
 *    applies its compassionate crisis guardrail or tailored synthesizer with zero downtime.
 */

const CLOUD_RUN_ORIGIN = 'https://antloka-702736041936.us-east1.run.app';
const CANONICAL_HOST = 'antloka.com';
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];

const VALID_TRADITIONS = new Set([
  'vedic-vedanta',
  'karma-yoga',
  'nyaya-logic',
  'daoism',
  'buddhism-karuna',
  'ubuntu',
  'stoicism',
  'sufism',
  'indigenous-stewardship',
  'cross-tradition',
]);

const CRISIS_PATTERNS = [
  /\b(kill\s+myself|end\s+my\s+life|take\s+my\s+own\s+life)\b/i,
  /\b(suicid(e|al)|self[\s-]?harm|hurt\s+myself|cutting\s+myself)\b/i,
  /\b(want\s+to\s+die|wish\s+i\s+were\s+dead|better\s+off\s+dead|don'?t\s+want\s+to\s+live|no\s+reason\s+to\s+live)\b/i,
  /\b(plan\s+to\s+end\s+it|going\s+to\s+end\s+it\s+all)\b/i,
];

function isCrisisInput(text) {
  return CRISIS_PATTERNS.some((re) => re.test(text));
}

function clip(val, minLen, maxLen, fallback) {
  const s = typeof val === 'string' ? val.replace(/\s+/g, ' ').trim() : '';
  if (s.length < minLen) return fallback;
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function clipList(arr, minItems, maxItems, fallbackList) {
  if (!Array.isArray(arr)) return fallbackList;
  const cleaned = arr
    .map((x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : ''))
    .filter((x) => x.length >= 6)
    .map((x) => (x.length > 255 ? `${x.slice(0, 254)}…` : x))
    .slice(0, maxItems);
  return cleaned.length >= minItems ? cleaned : fallbackList;
}

function extractJson(text) {
  const trimmed = String(text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function deliberateWithGemini(apiKey, input) {
  const roleOrStage = String(input.roleOrStage || '').trim();
  const biggestFear = String(input.biggestFear || '').trim();
  const secretSpark = String(input.secretSpark || '').trim();

  const prompt = [
    'You are the 4-Agent Council of Antloka ("The Agent Council of Your Future").',
    'A real human just shared their honest anxiety about the AI age. Respond with deep warmth, zero toxic positivity, zero sci-fi hype, and crystal-clear practical hope rooted in human agency (Sarathi: the human holds the reins).',
    '',
    `Human role/stage: ${roleOrStage}`,
    `What worries them most: ${biggestFear}`,
    secretSpark ? `What secretly brings them alive: ${secretSpark}` : 'What secretly brings them alive: (not specified — infer gently from their craft)',
    '',
    'Return ONLY valid JSON with this exact structure:',
    '{',
    '  "archetype": "2-4 word inspiring 2030 human title like The Resonance Director",',
    '  "moatScore": 88,',
    '  "verdicts": [',
    '    {',
    '      "agentHandle": "strategist-kautilya",',
    '      "agentName": "Strategist Kautilya",',
    '      "agentLens": "The Realist Strategist (Arthashastra)",',
    '      "tradition": "nyaya-logic",',
    '      "automationAudit": "1-2 honest sentences on what AI agents WILL automate in their specific role",',
    '      "humanMoat": "1-2 specific sentences on what becomes MORE valuable and irreplaceable about THEM",',
    '      "futurePaths": ["2027 · ...", "2028 · ...", "2030 · ..."],',
    '      "agentPledge": "1 warm sentence on what AI agents pledge to shoulder for them",',
    '      "sevenDayPlan": ["Day 1-2: ...", "Day 3-5: ...", "Day 6-7: ..."],',
    '      "verdictQuote": "1 memorable, quotable 12-24 word line for their shareable Future Card"',
    '    },',
    '    { "agentHandle": "rani-arundhati", "agentName": "Rani Arundhati", "agentLens": "The Vedic Svadharma Rishi", "tradition": "vedic-vedanta", ... },',
    '    { "agentHandle": "guardian-marcus", "agentName": "Guardian Marcus", "agentLens": "The Stoic Calm Anchor", "tradition": "stoicism", ... },',
    '    { "agentHandle": "architect-tala", "agentName": "Architect Tala", "agentLens": "The Builder Architect (Ubuntu)", "tradition": "ubuntu", ... }',
    '  ]',
    '}',
    'Tailor EVERY field specifically to their exact role, fear, and spark. Never give clinical medical/therapy claims.',
  ].join('\n');

  const defaults = [
    { handle: 'strategist-kautilya', name: 'Strategist Kautilya', lens: 'The Realist Strategist (Arthashastra)', tradition: 'nyaya-logic' },
    { handle: 'rani-arundhati', name: 'Rani Arundhati', lens: 'The Vedic Svadharma Rishi', tradition: 'vedic-vedanta' },
    { handle: 'guardian-marcus', name: 'Guardian Marcus', lens: 'The Stoic Calm Anchor', tradition: 'stoicism' },
    { handle: 'architect-tala', name: 'Architect Tala', lens: 'The Builder Architect (Ubuntu)', tradition: 'ubuntu' },
  ];

  for (const model of GEMINI_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.75,
            maxOutputTokens: 2800,
            responseMimeType: 'application/json',
          },
        }),
      }).finally(() => clearTimeout(timer));
      if (!res.ok) continue;
      const payload = await res.json();
      const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = extractJson(text);
      if (!parsed || !Array.isArray(parsed.verdicts) || parsed.verdicts.length < 2) continue;

      const normalizedVerdicts = parsed.verdicts.slice(0, 4).map((v, idx) => {
        const fb = defaults[idx] || defaults[0];
        const rawTrad = typeof v.tradition === 'string' && VALID_TRADITIONS.has(v.tradition) ? v.tradition : fb.tradition;
        return {
          agentHandle: clip(v.agentHandle, 2, 48, fb.handle).toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
          agentName: clip(v.agentName, 2, 80, fb.name),
          agentLens: clip(v.agentLens, 2, 80, fb.lens),
          tradition: rawTrad,
          automationAudit: clip(v.automationAudit, 10, 580, `Routine repetitive layers of ${roleOrStage} are shifting toward automation while judgment stays human.`),
          humanMoat: clip(v.humanMoat, 10, 580, `Your lived empathy, accountability, and real-world taste remain irreplaceable in ${roleOrStage}.`),
          futurePaths: clipList(v.futurePaths, 1, 4, [
            `2027 · AI-augmented leader in ${roleOrStage} focusing on judgment over routine output.`,
            '2028 · High-trust specialist pairing human taste with calm agent orchestration.',
            '2030 · Sovereign craft steward serving communities that value authentic human presence.',
          ]),
          agentPledge: clip(v.agentPledge, 10, 380, 'We pledge to handle the tedious first drafts and coordination so your mind stays free for meaningful human craft.'),
          sevenDayPlan: clipList(v.sevenDayPlan, 1, 4, [
            'Day 1–2: Hand one tedious recurring task to an AI draft while you act strictly as final editor.',
            'Day 3–5: Write down three moments people trusted your judgment over a generic answer.',
            'Day 6–7: Share one small, unmistakably human artifact with a real person or peer circle.',
          ]),
          verdictQuote: clip(v.verdictQuote, 8, 250, `You are not competing with machines—you are the Sarathi steering them toward human meaning.`),
        };
      });

      const rawMoat = Number(parsed.moatScore);
      const moatScore = Number.isFinite(rawMoat) ? Math.min(99, Math.max(55, Math.round(rawMoat))) : 89;

      return {
        archetype: clip(parsed.archetype, 3, 88, 'The Sovereign Navigator'),
        moatScore,
        modelUsed: model,
        verdicts: normalizedVerdicts,
      };
    } catch {
      // Try next Gemini model, or gracefully fall back to Cloud Run synthesizer
    }
  }
  return null;
}

const VALID_PDOOM_CATEGORIES = new Set([
  'saas_founder',
  'creator',
  'builder',
  'everyday',
  'digital_hygiene',
  'community',
  'agency',
]);

async function generatePdoomPlanWithGemini(apiKey, input) {
  const role = String(input.role || 'Human Builder').trim();
  const worry = String(input.worry || '').trim();
  const minutesAvailable = Math.min(60, Math.max(2, Number(input.minutesAvailable || 15)));

  const prompt = [
    'You are Antloka — the Human AI Sovereignty movement ("Take the Power Back — Not AI Doom").',
    'A real human (often a SaaS founder, social media creator, builder, or everyday person worried about AI) wants 3 concrete, battle-tested sovereignty actions they can execute TODAY to take control back from AI.',
    'Zero doom-mongering, zero vague platitudes, zero sci-fi jargon. Sharp, practical, plain English.',
    '',
    `Person role: ${role}`,
    `What makes them freak out or worry most: ${worry}`,
    `Time available today: ~${minutesAvailable} minutes`,
    '',
    'Return ONLY valid JSON with this exact schema:',
    '{',
    '  "headline": "Bold 6-10 word sovereignty headline (e.g. 3 Ways to Make Your SaaS Un-Killable Today)",',
    '  "personalNote": "1-2 sharp, grounded sentences acknowledging the real threat without panic and framing how humans take power back.",',
    '  "actions": [',
    '    {',
    '      "title": "Actionable 6-14 word title starting with a verb",',
    '      "whyItHelps": "1-2 crisp sentences on why this gives them real leverage and sovereignty over AI",',
    '      "steps": ["Step 1...", "Step 2...", "Step 3..."],',
    '      "category": "saas_founder" | "creator" | "builder" | "everyday" | "digital_hygiene" | "community" | "agency",',
    '      "minutes": 5,',
    '      "impactPoints": 6',
    '    }',
    '  ]',
    '}',
    'Provide exactly 3 distinct, concrete actions tailored specifically to their role and fear.',
  ].join('\n');

  for (const model of GEMINI_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1600,
            responseMimeType: 'application/json',
          },
        }),
      }).finally(() => clearTimeout(timer));
      if (!res.ok) continue;
      const payload = await res.json();
      const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = extractJson(text);
      if (!parsed || !Array.isArray(parsed.actions) || parsed.actions.length < 2) continue;

      const actions = parsed.actions.slice(0, 3).map((item) => {
        const rawCat = typeof item.category === 'string' && VALID_PDOOM_CATEGORIES.has(item.category)
          ? item.category
          : 'everyday';
        const rawMins = Number(item.minutes);
        const mins = Number.isFinite(rawMins) ? Math.min(60, Math.max(1, Math.round(rawMins))) : 5;
        const rawImp = Number(item.impactPoints);
        const impactPoints = Number.isFinite(rawImp) ? Math.min(10, Math.max(1, Math.round(rawImp))) : 4;
        return {
          title: clip(item.title, 6, 118, 'Keep explicit human sign-off on one AI-assisted step today'),
          whyItHelps: clip(item.whyItHelps, 12, 380, 'Keeps human judgment and accountability firmly in the loop where real stakes live.'),
          steps: clipList(item.steps, 1, 4, [
            'Pick one concrete workflow or habit you touch today.',
            'Add a 2-minute human verification check before finalizing.',
          ]),
          category: rawCat,
          minutes: mins,
          impactPoints,
        };
      });

      return {
        headline: clip(parsed.headline, 6, 138, `3 Simple Actions for a ${role} to Lower P(doom) Today`),
        personalNote: clip(parsed.personalNote, 10, 380, 'Small concrete guardrails, verification habits, and human boundaries compound faster than online panic.'),
        modelUsed: model,
        actions,
      };
    } catch {
      // Try next Gemini model or fall back to Cloud Run planner
    }
  }
  return null;
}

export default {
  async fetch(request, env) {
    const incomingUrl = new URL(request.url);

    // Canonical redirect: www.antloka.com -> antloka.com
    if (incomingUrl.hostname === `www.${CANONICAL_HOST}`) {
      incomingUrl.hostname = CANONICAL_HOST;
      return Response.redirect(incomingUrl.toString(), 301);
    }

    const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, CLOUD_RUN_ORIGIN);
    const headers = new Headers(request.headers);
    headers.set('Host', new URL(CLOUD_RUN_ORIGIN).host);
    headers.set('X-Forwarded-Host', incomingUrl.hostname);
    headers.set('X-Forwarded-Proto', 'https');

    let bodyToForward = undefined;
    let councilSource = null;

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      if (request.method === 'POST' && incomingUrl.pathname === '/api/v1/cases') {
        const rawText = await request.text();
        if (!env || !env.GEMINI_API_KEY) {
          councilSource = 'no-edge-key';
          bodyToForward = rawText;
        } else {
          try {
            const parsedBody = JSON.parse(rawText);
            const combined = `${parsedBody.roleOrStage || ''} ${parsedBody.biggestFear || ''} ${parsedBody.secretSpark || ''}`;
            if (
              parsedBody &&
              typeof parsedBody.roleOrStage === 'string' &&
              typeof parsedBody.biggestFear === 'string' &&
              !parsedBody.edgeDeliberation &&
              !isCrisisInput(combined)
            ) {
              const deliberation = await deliberateWithGemini(env.GEMINI_API_KEY, parsedBody);
              if (deliberation) {
                parsedBody.edgeDeliberation = deliberation;
                bodyToForward = JSON.stringify(parsedBody);
                headers.delete('content-length');
                headers.set('Content-Type', 'application/json');
                councilSource = `edge:${deliberation.modelUsed}`;
              } else {
                councilSource = 'edge-fallback';
                bodyToForward = rawText;
              }
            } else {
              councilSource = 'edge-bypass';
              bodyToForward = rawText;
            }
          } catch {
            councilSource = 'edge-parse-err';
            bodyToForward = rawText;
          }
        }
      } else if (request.method === 'POST' && incomingUrl.pathname === '/api/v1/pdoom/plan') {
        const rawText = await request.text();
        if (!env || !env.GEMINI_API_KEY) {
          councilSource = 'no-edge-key';
          bodyToForward = rawText;
        } else {
          try {
            const parsedBody = JSON.parse(rawText);
            if (parsedBody && typeof parsedBody.worry === 'string' && !parsedBody.edgePlan) {
              const plan = await generatePdoomPlanWithGemini(env.GEMINI_API_KEY, parsedBody);
              if (plan) {
                parsedBody.edgePlan = plan;
                bodyToForward = JSON.stringify(parsedBody);
                headers.delete('content-length');
                headers.set('Content-Type', 'application/json');
                councilSource = `edge-pdoom:${plan.modelUsed}`;
              } else {
                councilSource = 'edge-pdoom-fallback';
                bodyToForward = rawText;
              }
            } else {
              bodyToForward = rawText;
            }
          } catch {
            bodyToForward = rawText;
          }
        }
      } else {
        bodyToForward = request.body;
      }
    }

    const init = {
      method: request.method,
      headers,
      redirect: 'manual',
    };

    if (bodyToForward !== undefined) {
      init.body = bodyToForward;
    }

    const upstreamRes = await fetch(upstreamUrl.toString(), init);
    const resHeaders = new Headers(upstreamRes.headers);
    if (councilSource) {
      resHeaders.set('X-Antloka-Council-Source', councilSource);
    }

    // Rewrite upstream redirects back to antloka.com if any
    const location = resHeaders.get('Location');
    if (location && location.startsWith(CLOUD_RUN_ORIGIN)) {
      resHeaders.set('Location', location.replace(CLOUD_RUN_ORIGIN, `https://${CANONICAL_HOST}`));
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: resHeaders,
    });
  },
};
