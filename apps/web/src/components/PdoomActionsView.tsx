import { useMemo, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  ExternalLink,
  Plus,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { sabhaApi } from '../api';
import { StoryFilmHero } from './StoryFilmHero';
import { TikTokShareStudio } from './TikTokShareStudio';
import { RevealSection } from './RevealSection';
import { drawAntlokaLogoSeal, drawAntlokaWatermarkPill } from '../lib/drawAntlokaWatermark';
import {
  PDOOM_CATEGORY_LABELS,
  type PdoomActionItem,
  type PdoomCategory,
  type PdoomPersonalPlan,
  type PdoomSummaryData,
} from '../types';

interface Props {
  data: PdoomSummaryData | null;
  voiceoverTrigger?: number;
  onUpdated: (next: PdoomSummaryData) => void;
  onOpenFutureCouncil: () => void;
  onOpenConnect: () => void;
  onSteerAction: () => void;
  onNotify: (msg: string) => void;
}

type FilterKey = 'all' | 'quick' | PdoomCategory;

const ROLE_CHIPS = [
  'SaaS Founder',
  'TikTok / X Creator',
  'AI / Software Builder',
  'Everyday Human',
  'Parent / Teacher',
  'Student',
];

const WORRY_CHIPS = [
  'AI companies scraping or training on my personal data',
  'Foundation models killing my SaaS',
  'AI slop & algorithms erasing my audience',
  'Deepfakes, voice scams & losing human control',
];

function getSovereigntyLevel(doneCount: number) {
  if (doneCount >= 8) return { level: 4, label: 'Civilization Builder', nextGoal: 12 };
  if (doneCount >= 5) return { level: 3, label: 'Sovereign Human', nextGoal: 8 };
  if (doneCount >= 3) return { level: 2, label: 'Guarded', nextGoal: 5 };
  if (doneCount >= 1) return { level: 1, label: 'Awake', nextGoal: 3 };
  return { level: 0, label: 'Start Your First Playbook', nextGoal: 3 };
}

function loadDoneIds(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem('antloka_pdoom_done_v1');
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveDoneIds(map: Record<string, boolean>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem('antloka_pdoom_done_v1', JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function downloadSovereigntyCardPng(
  doneActions: PdoomActionItem[],
  totalCompletions: number,
  format: 'tiktok' | 'x',
) {
  const isVertical = format === 'tiktok';
  const width = isVertical ? 1080 : 1200;
  const height = isVertical ? 1920 : 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const sov = getSovereigntyLevel(doneActions.length);
  const pad = isVertical ? 60 : 42;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#FAF6EE');
  grad.addColorStop(0.6, '#F2F8F5');
  grad.addColorStop(1, '#E6F3EC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#0D6E5B';
  ctx.lineWidth = isVertical ? 5 : 3;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Header brand + Antloka Sovereign Queen Logo Seal
  const hdrLogoSize = isVertical ? 56 : 40;
  const hdrLogoY = pad + (isVertical ? 44 : 24);
  drawAntlokaLogoSeal(ctx, pad + 40, hdrLogoY, hdrLogoSize);
  ctx.fillStyle = '#0D6E5B';
  ctx.font = `700 ${isVertical ? 26 : 19}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText(
    'ANTLOKA · HUMAN AI SOVEREIGNTY',
    pad + 40 + hdrLogoSize + (isVertical ? 18 : 12),
    hdrLogoY + (isVertical ? 37 : 27),
  );

  // Level badge top-right
  const badgeW = isVertical ? 320 : 250;
  const badgeH = isVertical ? 68 : 48;
  const badgeX = width - pad - 40 - badgeW;
  const badgeY = pad + (isVertical ? 34 : 22);
  ctx.fillStyle = '#14110E';
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
  ctx.fillStyle = '#6EE7B7';
  ctx.font = `700 ${isVertical ? 24 : 18}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(
    `LEVEL ${sov.level} · ${sov.label.toUpperCase()}`,
    badgeX + badgeW / 2,
    badgeY + (isVertical ? 43 : 31),
  );
  ctx.textAlign = 'left';

  // Bold TikTok / X hook headline
  let y = pad + (isVertical ? 220 : 132);
  ctx.fillStyle = '#14110E';
  ctx.font = `700 ${isVertical ? 84 : 52}px Georgia, "Times New Roman", serif`;
  ctx.fillText('Not AI Doom.', pad + 40, y);
  y += isVertical ? 96 : 60;
  ctx.fillStyle = '#0D6E5B';
  ctx.fillText('Human Sovereignty.', pad + 40, y);

  y += isVertical ? 76 : 46;
  ctx.fillStyle = '#4A4036';
  ctx.font = `600 ${isVertical ? 34 : 22}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText(
    `I completed ${doneActions.length} real playbook${doneActions.length === 1 ? '' : 's'} to take power back today.`,
    pad + 40,
    y,
  );

  y += isVertical ? 64 : 34;
  const shown = doneActions.slice(0, isVertical ? 4 : 2);
  for (const act of shown) {
    const cardH = isVertical ? 210 : 112;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(pad + 40, y, width - pad * 2 - 80, cardH);
    ctx.strokeStyle = '#C4DED5';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 40, y, width - pad * 2 - 80, cardH);

    ctx.fillStyle = '#0D6E5B';
    ctx.font = `700 ${isVertical ? 38 : 26}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText('✓', pad + 72, y + (isVertical ? 76 : 48));

    ctx.fillStyle = '#14110E';
    ctx.font = `600 ${isVertical ? 34 : 23}px ui-sans-serif, system-ui, sans-serif`;
    const titleLines = wrapText(ctx, act.title, width - pad * 2 - 200, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, pad + 126, y + (isVertical ? 72 + idx * 44 : 44 + idx * 30));
    });

    ctx.fillStyle = '#6B5E4E';
    ctx.font = `600 ${isVertical ? 24 : 16}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(
      `${PDOOM_CATEGORY_LABELS[act.category]} · ${act.minutes} min · ${act.completionsCount} humans did this`,
      pad + 126,
      y + cardH - (isVertical ? 32 : 18),
    );
    y += cardH + (isVertical ? 26 : 16);
  }

  // Footer CTA + Watermark Logo Pill
  const footY = height - pad - (isVertical ? 94 : 40);
  ctx.fillStyle = '#5C4F40';
  ctx.font = `600 ${isVertical ? 26 : 18}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText(
    `${totalCompletions.toLocaleString()} real actions logged by founders, creators & humans`,
    pad + 40,
    footY - (isVertical ? 48 : 0),
  );

  if (isVertical) {
    ctx.fillStyle = '#C85A17';
    ctx.font = `700 32px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText('Take the power back →', pad + 40, footY + 14);
    drawAntlokaWatermarkPill(ctx, width - pad - 40, footY + 2, 62);
  } else {
    drawAntlokaWatermarkPill(ctx, width - pad - 40, footY - 4, 46);
  }

  const link = document.createElement('a');
  link.download = `antloka-sovereignty-${format}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function PdoomActionsView({
  data,
  voiceoverTrigger = 0,
  onUpdated,
  onOpenFutureCouncil,
  onOpenConnect,
  onSteerAction,
  onNotify,
}: Props) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>(loadDoneIds);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});

  // Personalized 3-Step Sovereignty Plan state
  const [role, setRole] = useState('SaaS Founder');
  const [worry, setWorry] = useState('');
  const [minutesAvailable, setMinutesAvailable] = useState(15);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [personalPlan, setPersonalPlan] = useState<PdoomPersonalPlan | null>(null);
  const [checkedPlanIdx, setCheckedPlanIdx] = useState<Record<number, boolean>>({});
  const [publishingIdx, setPublishingIdx] = useState<number | null>(null);

  // Marketplace Supply Form (+ List Your Playbook)
  const [showProposeForm, setShowProposeForm] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propWhy, setPropWhy] = useState('');
  const [propStepsText, setPropStepsText] = useState('');
  const [propCategory, setPropCategory] = useState<PdoomCategory>('saas_founder');
  const [propMinutes, setPropMinutes] = useState(10);
  const [propAuthor, setPropAuthor] = useState('');
  const [propUrl, setPropUrl] = useState('');
  const [submittingProp, setSubmittingProp] = useState(false);

  const actions = data?.actions ?? [];
  const contributors = data?.topContributors ?? [];
  const meter = data?.meter ?? {
    baselinePdoom: 20.0,
    currentPdoom: 16.5,
    reductionPercent: 3.5,
    totalCompletions: 0,
    totalImpactPoints: 0,
    actionsCount: 0,
    agentProposedCount: 0,
  };

  const filteredActions = useMemo(() => {
    return actions.filter((act) => {
      if (filter === 'all') return true;
      if (filter === 'quick') return act.minutes <= 5;
      return act.category === filter;
    });
  }, [actions, filter]);

  const doneActionsList = useMemo(
    () => actions.filter((a) => doneIds[a.id]),
    [actions, doneIds],
  );
  const doneCount = doneActionsList.length;
  const sov = getSovereigntyLevel(doneCount);
  const progressPct = Math.min(100, Math.round((doneCount / sov.nextGoal) * 100));

  async function handleComplete(action: PdoomActionItem) {
    if (doneIds[action.id]) {
      onNotify('Already completed! Pick another playbook below to level up.');
      return;
    }
    setCompletingId(action.id);
    try {
      const res = await sabhaApi.completePdoomAction(action.id, {});
      const nextDone = { ...doneIds, [action.id]: true };
      setDoneIds(nextDone);
      saveDoneIds(nextDone);
      if (data) {
        onUpdated({
          ...data,
          meter: res.meter,
          actions: data.actions.map((a) => (a.id === res.action.id ? res.action : a)),
          recentCompletions: res.recentCompletions,
        });
      }
      onSteerAction();
      onNotify(`Done! "${action.title}" — ${res.action.completionsCount} humans took this action.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not log action right now');
    } finally {
      setCompletingId(null);
    }
  }

  async function handleGeneratePlan(e: React.FormEvent) {
    e.preventDefault();
    const cleanedWorry = worry.trim() || WORRY_CHIPS[0];
    setGeneratingPlan(true);
    setCheckedPlanIdx({});
    try {
      const res = await sabhaApi.generatePdoomPlan({
        role: role.trim() || 'Human Builder',
        worry: cleanedWorry,
        minutesAvailable,
      });
      setPersonalPlan(res.plan);
      onSteerAction();
      onNotify('Built your 3-step AI Sovereignty plan!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not generate sovereignty plan');
    } finally {
      setGeneratingPlan(false);
    }
  }

  async function handlePublishPlanAction(idx: number) {
    if (!personalPlan) return;
    const item = personalPlan.actions[idx];
    if (!item) return;
    setPublishingIdx(idx);
    try {
      const res = await sabhaApi.createPdoomAction({
        title: item.title,
        whyItHelps: item.whyItHelps,
        steps: item.steps,
        category: item.category,
        minutes: item.minutes,
        impactPoints: item.impactPoints,
        authorLabel: `${role} · Antloka Member`,
      });
      if (data) {
        onUpdated({
          ...data,
          meter: res.meter,
          actions: [res.action, ...data.actions],
        });
      }
      const nextDone = { ...doneIds, [res.action.id]: true };
      setDoneIds(nextDone);
      saveDoneIds(nextDone);
      setCheckedPlanIdx((prev) => ({ ...prev, [idx]: true }));
      onNotify('Listed your playbook on the public Marketplace!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish playbook');
    } finally {
      setPublishingIdx(null);
    }
  }

  async function handleProposeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const steps = propStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length >= 4)
      .slice(0, 4);
    if (propTitle.trim().length < 6 || propWhy.trim().length < 12 || steps.length === 0) {
      onNotify('Include a clear playbook title, why it gives power back, and at least 1 step.');
      return;
    }
    setSubmittingProp(true);
    try {
      const res = await sabhaApi.createPdoomAction({
        title: propTitle.trim(),
        whyItHelps: propWhy.trim(),
        steps,
        category: propCategory,
        minutes: propMinutes,
        impactPoints: propMinutes >= 10 ? 7 : 5,
        authorLabel: propAuthor.trim() || 'Sovereign Builder',
        builderUrl: propUrl.trim() || undefined,
      });
      if (data) {
        onUpdated({
          ...data,
          meter: res.meter,
          actions: [res.action, ...data.actions],
        });
      }
      setPropTitle('');
      setPropWhy('');
      setPropStepsText('');
      setPropUrl('');
      setShowProposeForm(false);
      onSteerAction();
      onNotify('Your Sovereignty Playbook is now live on the Marketplace!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not list playbook');
    } finally {
      setSubmittingProp(false);
    }
  }

  return (
    <div className="pdoom-shell">
      {/* Chapter I: 5-Act Narrated Origin Story Cinema Film */}
      <RevealSection>
        <StoryFilmHero voiceoverTrigger={voiceoverTrigger} />
      </RevealSection>

      {/* Chapter II: Human AI Sovereignty Manifesto & Personal Status */}
      <RevealSection>
      <section className="pdoom-hero">
        <div className="pdoom-hero-left">
          <span className="pdoom-kicker">
            <ShieldCheck size={14} /> HUMAN AI SOVEREIGNTY · NOT AI DOOM
          </span>
          <h1 className="pdoom-title">
            Take the power back <em>from AI</em>.
          </h1>
          <p className="pdoom-subtitle">
            Stop asking chatbots if you&apos;re doomed. Antloka is the open playbook marketplace
            where <strong>SaaS founders, creators, builders, and humans</strong> share real
            5-minute moves to stay un-killable, own their audience, and keep civilization human-led.
          </p>

          <div className="pdoom-hero-ctas">
            <a href="#pdoom-actions-board" className="btn btn-saffron" style={{ textDecoration: 'none' }}>
              <CheckCircle2 size={15} /> Browse Playbooks
            </a>
            <a href="#pdoom-personal-plan" className="btn btn-outline">
              <Sparkles size={15} /> My 3-Step Plan
            </a>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onOpenFutureCouncil}
            >
              <Compass size={15} /> Enter War Room
            </button>
          </div>
        </div>

        {/* Personal Sovereignty Identity & Community Proof Card */}
        <div className="pdoom-meter-card">
          <div className="pdoom-meter-top">
            <div>
              <span className="pdoom-meter-eyebrow">YOUR HUMAN SOVEREIGNTY STATUS</span>
              <div className="pdoom-meter-value-row">
                <span className="pdoom-meter-number">
                  {doneCount > 0 ? `Level ${sov.level}` : meter.totalCompletions.toLocaleString()}
                </span>
                <span className="pdoom-meter-delta">
                  {doneCount > 0 ? sov.label : 'human actions completed'}
                </span>
              </div>
            </div>
            <div className="pdoom-meter-badge">
              <Award size={18} />
            </div>
          </div>

          <div className="pdoom-meter-stats">
            <div className="pdoom-stat-box">
              <strong>{meter.totalCompletions.toLocaleString()}</strong>
              <span>Real Actions Done</span>
            </div>
            <div className="pdoom-stat-box">
              <strong>{meter.actionsCount}</strong>
              <span>Playbooks Live</span>
            </div>
            <div className="pdoom-stat-box">
              <strong>{contributors.length || 6}</strong>
              <span>Playbook Makers</span>
            </div>
          </div>

          <div className="pdoom-personal-bar-box">
            <div className="pdoom-personal-bar-head">
              <span>
                <strong>Your Sovereignty Progress:</strong> {doneCount} / {sov.nextGoal} playbooks done
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="pdoom-progress-track">
              <div className="pdoom-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="pdoom-personal-bar-foot">
              <span className="pdoom-meter-note">
                Check off any playbook below to unlock your TikTok &amp; X Sovereignty Card.
              </span>
              {doneCount > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-saffron btn-sm"
                    onClick={() =>
                      downloadSovereigntyCardPng(doneActionsList, meter.totalCompletions, 'tiktok')
                    }
                  >
                    <Download size={13} /> 9:16 TikTok PNG
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      downloadSovereigntyCardPng(doneActionsList, meter.totalCompletions, 'x')
                    }
                  >
                    <Download size={13} /> 16:9 X Card
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      </RevealSection>

      {/* Main Playbook Marketplace Board */}
      <RevealSection>
      <section id="pdoom-actions-board" className="pdoom-board-section">
        <div className="pdoom-board-header">
          <div>
            <h2>Human Sovereignty Playbook Marketplace</h2>
            <p>
              Real 2–15 minute moves contributed by founders, creators, and agents. Ranked by real
              human completions.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-saffron btn-sm"
            onClick={() => setShowProposeForm((v) => !v)}
          >
            {showProposeForm ? (
              <>
                <X size={14} /> Close
              </>
            ) : (
              <>
                <Plus size={14} /> List Your Playbook (+ Link Your Site/X)
              </>
            )}
          </button>
        </div>

        {/* Two-Sided Marketplace Listing Form */}
        {showProposeForm && (
          <form className="pdoom-propose-card" onSubmit={(e) => void handleProposeSubmit(e)}>
            <div className="pdoom-propose-title">
              List a Sovereignty Playbook — Earn Attribution &amp; Clicks as Humans Complete It
            </div>
            <div className="form-grid-2">
              <div className="future-field">
                <label htmlFor="prop-title">Playbook title (start with an action verb)</label>
                <input
                  id="prop-title"
                  className="input-field"
                  placeholder="e.g. Lock in an open-weights fallback so one AI API never holds your SaaS hostage"
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-grid-2">
                <div className="future-field">
                  <label htmlFor="prop-cat">Who is this for?</label>
                  <select
                    id="prop-cat"
                    className="select-field"
                    value={propCategory}
                    onChange={(e) => setPropCategory(e.target.value as PdoomCategory)}
                  >
                    <option value="saas_founder">SaaS Founders</option>
                    <option value="creator">Creators &amp; Influencers</option>
                    <option value="builder">AI Builders</option>
                    <option value="digital_hygiene">Data Privacy &amp; Defense</option>
                    <option value="agency">Human Agency</option>
                    <option value="community">Community</option>
                    <option value="everyday">Everyday</option>
                  </select>
                </div>
                <div className="future-field">
                  <label htmlFor="prop-mins">Time needed</label>
                  <select
                    id="prop-mins"
                    className="select-field"
                    value={propMinutes}
                    onChange={(e) => setPropMinutes(Number(e.target.value))}
                  >
                    <option value={2}>2 min</option>
                    <option value={5}>5 min</option>
                    <option value={10}>10 min</option>
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="future-field">
              <label htmlFor="prop-why">Why does this give humans real power back?</label>
              <input
                id="prop-why"
                className="input-field"
                placeholder="1-2 plain sentences on the moat, safety guardrail, or leverage it creates."
                value={propWhy}
                onChange={(e) => setPropWhy(e.target.value)}
                required
              />
            </div>
            <div className="form-grid-2">
              <div className="future-field">
                <label htmlFor="prop-steps">Concrete steps (one per line, up to 3)</label>
                <textarea
                  id="prop-steps"
                  className="textarea-field"
                  rows={3}
                  placeholder={'Step 1...\nStep 2...\nStep 3...'}
                  value={propStepsText}
                  onChange={(e) => setPropStepsText(e.target.value)}
                  required
                />
              </div>
              <div className="future-field">
                <label htmlFor="prop-author">Your Name / Handle (shown on your card)</label>
                <input
                  id="prop-author"
                  className="input-field"
                  placeholder="e.g. @alexbuilds · SaaS Founder"
                  value={propAuthor}
                  onChange={(e) => setPropAuthor(e.target.value)}
                />
                <label htmlFor="prop-url" style={{ marginTop: 8 }}>
                  Your Website, X, or TikTok URL (optional — clickable referral link)
                </label>
                <input
                  id="prop-url"
                  type="url"
                  className="input-field"
                  placeholder="https://x.com/yourhandle or https://yoursaas.com"
                  value={propUrl}
                  onChange={(e) => setPropUrl(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-saffron"
                  style={{ marginTop: 10, justifyContent: 'center' }}
                  disabled={submittingProp}
                >
                  {submittingProp ? 'Listing Playbook...' : 'Publish to Marketplace'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Audience-First Track Filters */}
        <div className="pdoom-filter-row" role="tablist" aria-label="Filter playbooks by audience">
          {(
            [
              ['all', `All Playbooks (${actions.length})`],
              ['saas_founder', 'SaaS Founders'],
              ['creator', 'Creators & Influencers'],
              ['builder', 'AI Builders'],
              ['quick', '2–5 Min Quick Wins'],
              ['digital_hygiene', 'Data Privacy & Defense'],
              ['agency', 'Human Agency'],
              ['community', 'Community'],
            ] as Array<[FilterKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`pdoom-filter-pill ${filter === key ? 'active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Clean Playbook Marketplace Cards */}
        <div className="pdoom-cards-grid">
          {filteredActions.map((act) => {
            const isDone = Boolean(doneIds[act.id]);
            const isExpanded = Boolean(expandedSteps[act.id]);
            return (
              <article
                key={act.id}
                className={`pdoom-action-card ${isDone ? 'pdoom-action-done' : ''}`}
              >
                <div className="pdoom-card-meta">
                  <span className={`pdoom-cat-chip cat-${act.category}`}>
                    {PDOOM_CATEGORY_LABELS[act.category]}
                  </span>
                  <span className="pdoom-time-chip">
                    <Clock size={12} /> {act.minutes} min
                  </span>
                </div>

                <h3 className="pdoom-card-title">{act.title}</h3>
                <p className="pdoom-card-why">{act.whyItHelps}</p>

                <div className="pdoom-author-line">
                  <span>
                    {act.sourceType === 'agent' ? (
                      <>
                        <Bot size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                        {act.authorLabel}
                      </>
                    ) : (
                      <>By {act.authorLabel}</>
                    )}
                  </span>
                  {act.builderUrl && (
                    <a
                      href={act.builderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pdoom-builder-link"
                    >
                      Visit <ExternalLink size={11} />
                    </a>
                  )}
                </div>

                <div className="pdoom-steps-wrap">
                  <button
                    type="button"
                    className="pdoom-steps-toggle"
                    onClick={() =>
                      setExpandedSteps((prev) => ({ ...prev, [act.id]: !prev[act.id] }))
                    }
                  >
                    {isExpanded ? 'Hide steps' : `See ${act.steps.length} steps`}
                  </button>
                  {isExpanded && (
                    <ol className="pdoom-steps-list">
                      {act.steps.map((step, sIdx) => (
                        <li key={sIdx}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="pdoom-card-footer">
                  <button
                    type="button"
                    className={`pdoom-done-btn ${isDone ? 'done' : ''}`}
                    disabled={completingId === act.id}
                    onClick={() => void handleComplete(act)}
                  >
                    {isDone ? (
                      <>
                        <Check size={15} /> Done!
                      </>
                    ) : completingId === act.id ? (
                      <>Logging...</>
                    ) : (
                      <>
                        <CheckCircle2 size={15} /> I Did This
                      </>
                    )}
                  </button>

                  <div className="pdoom-card-count">
                    <Users size={13} />
                    <span>{act.completionsCount.toLocaleString()} did this</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Personalized 3-Step Sovereignty Plan + Marketplace Top Contributors */}
      <section id="pdoom-personal-plan" className="pdoom-planner-section">
        <div className="pdoom-planner-grid">
          <form className="pdoom-planner-form" onSubmit={(e) => void handleGeneratePlan(e)}>
            <span className="pdoom-kicker">
              <Sparkles size={13} /> CUSTOM SOVEREIGNTY PLAN · LIVE &amp; FREE
            </span>
            <h2>Build Your 3-Step AI Sovereignty Plan</h2>
            <p>
              Pick your role and biggest AI threat right now—get 3 concrete moves you can execute
              today instead of spiraling.
            </p>

            <div className="pdoom-chip-group">
              <span className="pdoom-chip-label">1. Who are you?</span>
              <div className="pdoom-chip-row">
                {ROLE_CHIPS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`preset-chip ${role === r ? 'preset-chip-active' : ''}`}
                    onClick={() => setRole(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                className="input-field"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Or type your role (e.g. Indie Hacker, YouTuber, Agency Owner...)"
              />
            </div>

            <div className="pdoom-chip-group">
              <span className="pdoom-chip-label">2. What feels most threatening right now?</span>
              <div className="pdoom-chip-row">
                {WORRY_CHIPS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={`preset-chip ${worry === w ? 'preset-chip-active' : ''}`}
                    onClick={() => setWorry(w)}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <input
                id="pdoom-worry-input"
                className="input-field"
                value={worry}
                onChange={(e) => setWorry(e.target.value)}
                placeholder="e.g. OpenAI/Anthropic copying my SaaS feature, AI clones stealing my audience..."
              />
            </div>

            <div className="pdoom-planner-row">
              <label className="pdoom-mins-select">
                <span>Time I have today:</span>
                <select
                  className="select-field"
                  value={minutesAvailable}
                  onChange={(e) => setMinutesAvailable(Number(e.target.value))}
                >
                  <option value={5}>5 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </label>

              <button
                id="pdoom-plan-submit"
                type="submit"
                className="btn btn-saffron"
                disabled={generatingPlan}
              >
                {generatingPlan ? (
                  <>Building Your 3 Moves...</>
                ) : (
                  <>
                    <Sparkles size={15} /> Build My 3-Step Plan
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Right Column: Live Custom Plan OR Marketplace Top Contributors */}
          <div className="pdoom-planner-result">
            {personalPlan ? (
              <div className="pdoom-plan-output">
                <span className="pdoom-plan-badge">YOUR 3 SOVEREIGNTY MOVES TODAY</span>
                <h3>{personalPlan.headline}</h3>
                <p className="pdoom-plan-note">{personalPlan.personalNote}</p>

                <div className="pdoom-plan-items">
                  {personalPlan.actions.map((item, idx) => (
                    <div
                      key={idx}
                      className={`pdoom-plan-item ${checkedPlanIdx[idx] ? 'checked' : ''}`}
                    >
                      <div className="pdoom-plan-item-head">
                        <strong>
                          {idx + 1}. {item.title}
                        </strong>
                        <span className="pdoom-time-chip">
                          <Clock size={11} /> {item.minutes} min
                        </span>
                      </div>
                      <p>{item.whyItHelps}</p>
                      <ol className="pdoom-steps-list">
                        {item.steps.map((s, sIdx) => (
                          <li key={sIdx}>{s}</li>
                        ))}
                      </ol>
                      <div className="pdoom-plan-item-actions">
                        <button
                          type="button"
                          className={`pdoom-done-btn ${checkedPlanIdx[idx] ? 'done' : ''}`}
                          onClick={() =>
                            setCheckedPlanIdx((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                        >
                          <Check size={14} /> {checkedPlanIdx[idx] ? 'Done!' : 'Mark Done'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={publishingIdx === idx}
                          onClick={() => void handlePublishPlanAction(idx)}
                        >
                          {publishingIdx === idx ? 'Listing...' : '+ List on Marketplace'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pdoom-side-stack">
                <div className="pdoom-side-card">
                  <h3>
                    <Trophy size={16} /> Top Sovereignty Playbook Makers
                  </h3>
                  <p>
                    Founders, creators, and agents ranked purely by how many real humans completed
                    their playbooks.
                  </p>
                  <div className="marketplace-makers-list">
                    {contributors.slice(0, 5).map((c, idx) => (
                      <div key={c.authorLabel} className="maker-row">
                        <span className="maker-rank">#{idx + 1}</span>
                        <div className="maker-info">
                          <strong>{c.authorLabel}</strong>
                          <span>
                            {c.totalCompletions.toLocaleString()} completions · {c.playbooksCount}{' '}
                            playbook{c.playbooksCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        {c.builderUrl && (
                          <a
                            href={c.builderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pdoom-builder-link"
                          >
                            Visit <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-saffron btn-sm"
                      onClick={() => {
                        setShowProposeForm(true);
                        document
                          .getElementById('pdoom-actions-board')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                    >
                      <Plus size={13} /> List Your Playbook
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={onOpenConnect}
                    >
                      Plug In an Agent
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      </RevealSection>

      <RevealSection>
        <TikTokShareStudio onNotify={onNotify} />
      </RevealSection>
    </div>
  );
}
