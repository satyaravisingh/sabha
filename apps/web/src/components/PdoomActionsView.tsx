import { useMemo, useState } from 'react';
import {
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
  TrendingDown,
  Users,
  X,
} from 'lucide-react';
import { sabhaApi } from '../api';
import {
  PDOOM_CATEGORY_LABELS,
  type PdoomActionItem,
  type PdoomCategory,
  type PdoomPersonalPlan,
  type PdoomSummaryData,
} from '../types';

interface Props {
  data: PdoomSummaryData | null;
  onUpdated: (next: PdoomSummaryData) => void;
  onOpenFutureCouncil: () => void;
  onOpenConnect: () => void;
  onSteerAction: () => void;
  onNotify: (msg: string) => void;
}

type FilterKey = 'all' | 'quick' | 'agent' | PdoomCategory;

const ROLE_CHIPS = [
  'Everyday Human',
  'Software / AI Builder',
  'Parent / Teacher',
  'Student',
  'Manager / Founder',
  'Creative / Writer',
];

const WORRY_CHIPS = [
  'Runaway autonomous AI agents',
  'Deepfakes, scams & losing shared truth',
  'Losing human agency & jobs',
  'Sycophantic AI eroding critical thinking',
];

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

function downloadPdoomReceiptPng(
  doneActions: PdoomActionItem[],
  currentPdoom: number,
  totalCompletions: number,
) {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#FCF8F0');
  grad.addColorStop(1, '#EFF7F3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.fillStyle = '#0F766E';
  ctx.font = '700 24px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('ANTLOKA · LOWER P(DOOM) ACTION RECEIPT', 92, 126);

  ctx.fillStyle = '#1F1A14';
  ctx.font = '700 68px Georgia, "Times New Roman", serif';
  ctx.fillText(`I Took ${doneActions.length} Real Action${doneActions.length === 1 ? '' : 's'}`, 92, 224);
  ctx.fillText('to Reduce P(doom) Today.', 92, 304);

  // Metric bar
  ctx.fillStyle = '#1F1A14';
  ctx.fillRect(92, 356, width - 184, 118);
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '700 44px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${currentPdoom.toFixed(1)}%`, 132, 424);
  ctx.fillStyle = '#F3ECE0';
  ctx.font = '600 20px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('COMMUNITY P(DOOM) TRACKER', 132, 456);

  ctx.fillStyle = '#FCD34D';
  ctx.font = '700 44px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${totalCompletions.toLocaleString()}`, 590, 424);
  ctx.fillStyle = '#F3ECE0';
  ctx.font = '600 20px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('REAL ACTIONS LOGGED', 590, 456);

  let y = 548;
  const shown = doneActions.slice(0, 4);
  for (const act of shown) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(92, y, width - 184, 134);
    ctx.strokeStyle = '#CBE4DC';
    ctx.lineWidth = 2;
    ctx.strokeRect(92, y, width - 184, 134);

    ctx.fillStyle = '#0F766E';
    ctx.font = '700 28px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('✓', 124, y + 54);

    ctx.fillStyle = '#1F1A14';
    ctx.font = '600 27px ui-sans-serif, system-ui, sans-serif';
    const titleLines = wrapText(ctx, act.title, width - 310, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 166, y + 50 + idx * 36);
    });

    ctx.fillStyle = '#6B5E4E';
    ctx.font = '600 20px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(
      `${act.minutes} min · ${PDOOM_CATEGORY_LABELS[act.category]} · ${act.completionsCount} people did this`,
      166,
      y + 114,
    );
    y += 154;
  }

  ctx.fillStyle = '#5C4F40';
  ctx.font = '600 24px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Less doom-scrolling. More concrete human agency.', 92, height - 122);
  ctx.fillStyle = '#B45309';
  ctx.font = '700 28px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Pick one 2-minute action → antloka.com', 92, height - 80);

  const link = document.createElement('a');
  link.download = 'antloka-lower-pdoom-receipt.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function PdoomActionsView({
  data,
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

  // Personalized 3-Action Plan state
  const [role, setRole] = useState('Everyday Human');
  const [worry, setWorry] = useState('');
  const [minutesAvailable, setMinutesAvailable] = useState(15);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [personalPlan, setPersonalPlan] = useState<PdoomPersonalPlan | null>(null);
  const [checkedPlanIdx, setCheckedPlanIdx] = useState<Record<number, boolean>>({});
  const [publishingIdx, setPublishingIdx] = useState<number | null>(null);

  // Propose new action toggle
  const [showProposeForm, setShowProposeForm] = useState(false);
  const [propTitle, setPropTitle] = useState('');
  const [propWhy, setPropWhy] = useState('');
  const [propStepsText, setPropStepsText] = useState('');
  const [propCategory, setPropCategory] = useState<PdoomCategory>('everyday');
  const [propMinutes, setPropMinutes] = useState(5);
  const [propAuthor, setPropAuthor] = useState('');
  const [submittingProp, setSubmittingProp] = useState(false);

  const actions = data?.actions ?? [];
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
      if (filter === 'agent') return act.sourceType === 'agent';
      return act.category === filter;
    });
  }, [actions, filter]);

  const doneActionsList = useMemo(
    () => actions.filter((a) => doneIds[a.id]),
    [actions, doneIds],
  );
  const doneCount = doneActionsList.length;
  const dailyGoal = 3;
  const progressPct = Math.min(100, Math.round((doneCount / dailyGoal) * 100));

  async function handleComplete(action: PdoomActionItem) {
    if (doneIds[action.id]) {
      onNotify('You already logged this action — try another one below to lower P(doom) further!');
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
          meter: res.meter,
          actions: data.actions.map((a) => (a.id === res.action.id ? res.action : a)),
          recentCompletions: res.recentCompletions,
        });
      }
      onSteerAction();
      onNotify(`Logged! "${action.title}" nudged collective P(doom) down to ${res.meter.currentPdoom.toFixed(1)}%.`);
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
        role: role.trim() || 'Everyday Human',
        worry: cleanedWorry,
        minutesAvailable,
      });
      setPersonalPlan(res.plan);
      onSteerAction();
      onNotify('Generated 3 concrete P(doom)-lowering actions tailored to you!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not generate personalized actions');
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
        authorLabel: `${role} · Antloka Plan`,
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
      onNotify('Published to the public P(doom) Actions Board and logged as done!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish action');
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
      onNotify('Please include a clear title, why it reduces P(doom), and at least one concrete step.');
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
        impactPoints: propMinutes >= 15 ? 6 : 4,
        authorLabel: propAuthor.trim() || 'Community Member',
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
      setShowProposeForm(false);
      onSteerAction();
      onNotify('Your simple P(doom)-lowering action is now live on the board!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not submit action');
    } finally {
      setSubmittingProp(false);
    }
  }

  return (
    <div className="pdoom-shell">
      {/* Compact, High-Signal Hero + Live Collective P(doom) Meter */}
      <section className="pdoom-hero">
        <div className="pdoom-hero-left">
          <span className="pdoom-kicker">
            <TrendingDown size={14} /> PRACTICAL ANTI-DOOM · SIMPLE REAL-WORLD ACTIONS
          </span>
          <h1 className="pdoom-title">
            Simple actions that actually <em>reduce P(doom)</em>.
          </h1>
          <p className="pdoom-subtitle">
            Reading doom threads changes nothing. Pick one 2-minute habit, truth check, or builder
            guardrail below—do it right now, check it off, and build real human agency.
          </p>

          <div className="pdoom-hero-ctas">
            <a href="#pdoom-actions-board" className="btn btn-saffron" style={{ textDecoration: 'none' }}>
              <CheckCircle2 size={15} /> Pick a 2-Min Action
            </a>
            <a href="#pdoom-personal-plan" className="btn btn-outline" style={{ textDecoration: 'none' }}>
              <Sparkles size={15} /> Get 3 Actions for Me
            </a>
            <button
              type="button"
              className="btn btn-outline"
              onClick={onOpenFutureCouncil}
            >
              <Compass size={15} /> Worried About Your Career?
            </button>
          </div>
        </div>

        <div className="pdoom-meter-card">
          <div className="pdoom-meter-top">
            <div>
              <span className="pdoom-meter-eyebrow">LIVE COLLECTIVE P(DOOM) NUDGE</span>
              <div className="pdoom-meter-value-row">
                <span className="pdoom-meter-number">{meter.currentPdoom.toFixed(1)}%</span>
                <span className="pdoom-meter-delta">
                  -{meter.reductionPercent.toFixed(2)}% from {meter.baselinePdoom.toFixed(0)}% baseline
                </span>
              </div>
            </div>
            <div className="pdoom-meter-badge">
              <ShieldCheck size={18} />
            </div>
          </div>

          <div className="pdoom-meter-stats">
            <div className="pdoom-stat-box">
              <strong>{meter.totalCompletions.toLocaleString()}</strong>
              <span>Actions Done</span>
            </div>
            <div className="pdoom-stat-box">
              <strong>{meter.actionsCount}</strong>
              <span>Simple Habits</span>
            </div>
            <div className="pdoom-stat-box">
              <strong>{meter.agentProposedCount}</strong>
              <span>Agent-Proposed</span>
            </div>
          </div>

          {/* Personal Session Progress */}
          <div className="pdoom-personal-bar-box">
            <div className="pdoom-personal-bar-head">
              <span>
                <strong>Your impact today:</strong> {doneCount} of {dailyGoal} simple actions done
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="pdoom-progress-track">
              <div className="pdoom-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="pdoom-personal-bar-foot">
              <span className="pdoom-meter-note">
                Symbolic tracker—every real check builds safer defaults &amp; calmer judgment.
              </span>
              {doneCount > 0 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    downloadPdoomReceiptPng(
                      doneActionsList,
                      meter.currentPdoom,
                      meter.totalCompletions,
                    )
                  }
                >
                  <Download size={13} /> Share Receipt PNG
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Action Board: Immediately Scannable, Zero Clutter */}
      <section id="pdoom-actions-board" className="pdoom-board-section">
        <div className="pdoom-board-header">
          <div>
            <h2>Do One Thing Right Now</h2>
            <p>Check off any action you actually complete. No signup required.</p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setShowProposeForm((v) => !v)}
          >
            {showProposeForm ? (
              <>
                <X size={14} /> Close Form
              </>
            ) : (
              <>
                <Plus size={14} /> Propose a Simple Action
              </>
            )}
          </button>
        </div>

        {/* Collapsible Propose Action Form */}
        {showProposeForm && (
          <form className="pdoom-propose-card" onSubmit={(e) => void handleProposeSubmit(e)}>
            <div className="pdoom-propose-title">Add a Simple P(doom)-Lowering Action</div>
            <div className="form-grid-2">
              <div className="future-field">
                <label htmlFor="prop-title">Action title (start with a verb)</label>
                <input
                  id="prop-title"
                  className="input-field"
                  placeholder="e.g. Turn on dry-run previews for one automated script"
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-grid-2">
                <div className="future-field">
                  <label htmlFor="prop-cat">Category</label>
                  <select
                    id="prop-cat"
                    className="select-field"
                    value={propCategory}
                    onChange={(e) => setPropCategory(e.target.value as PdoomCategory)}
                  >
                    <option value="everyday">Everyday</option>
                    <option value="digital_hygiene">Truth &amp; Safety</option>
                    <option value="builder">AI Builders</option>
                    <option value="agency">Human Agency</option>
                    <option value="community">Community</option>
                  </select>
                </div>
                <div className="future-field">
                  <label htmlFor="prop-mins">Minutes</label>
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
              <label htmlFor="prop-why">Why does this actually reduce P(doom)?</label>
              <input
                id="prop-why"
                className="input-field"
                placeholder="1-2 plain sentences on the real risk it lowers or agency it protects."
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
                  placeholder={'1. Open your workflow settings\n2. Enable confirmation before sending\n3. Test it once'}
                  value={propStepsText}
                  onChange={(e) => setPropStepsText(e.target.value)}
                  required
                />
              </div>
              <div className="future-field">
                <label htmlFor="prop-author">Your name or handle (optional)</label>
                <input
                  id="prop-author"
                  className="input-field"
                  placeholder="e.g. Maya or Anonymous"
                  value={propAuthor}
                  onChange={(e) => setPropAuthor(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-saffron"
                  style={{ marginTop: 10, justifyContent: 'center' }}
                  disabled={submittingProp}
                >
                  {submittingProp ? 'Publishing...' : 'Publish Action to Board'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Filter Pills */}
        <div className="pdoom-filter-row" role="tablist" aria-label="Filter P(doom) actions">
          {(
            [
              ['all', `All (${actions.length})`],
              ['quick', '2–5 Min Quick Wins'],
              ['everyday', 'Everyday'],
              ['digital_hygiene', 'Truth & Safety'],
              ['builder', 'AI Builders'],
              ['agency', 'Human Agency'],
              ['community', 'Community'],
              ['agent', 'Agent-Proposed'],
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

        {/* Clean Action Cards Grid */}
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
                  {act.sourceType === 'agent' && (
                    <span className="pdoom-agent-chip">
                      <Bot size={12} /> {act.authorLabel}
                    </span>
                  )}
                </div>

                <h3 className="pdoom-card-title">{act.title}</h3>
                <p className="pdoom-card-why">{act.whyItHelps}</p>

                <div className="pdoom-steps-wrap">
                  <button
                    type="button"
                    className="pdoom-steps-toggle"
                    onClick={() =>
                      setExpandedSteps((prev) => ({ ...prev, [act.id]: !prev[act.id] }))
                    }
                  >
                    {isExpanded ? 'Hide steps' : `See ${act.steps.length} simple steps`}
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

                  {act.builderUrl && (
                    <a
                      href={act.builderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pdoom-builder-link"
                    >
                      Source <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Personalized "Give Me 3 Simple Actions Today" (Live Gemini 3.5 at the Edge) */}
      <section id="pdoom-personal-plan" className="pdoom-planner-section">
        <div className="pdoom-planner-grid">
          <form className="pdoom-planner-form" onSubmit={(e) => void handleGeneratePlan(e)}>
            <span className="pdoom-kicker">
              <Sparkles size={13} /> TAILORED TO YOUR LIFE · INSTANT &amp; FREE
            </span>
            <h2>Not sure where to start? Get 3 simple actions for your exact life.</h2>
            <p>
              Tell us who you are and what raises your P(doom) most—get 3 concrete steps you can
              finish today.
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
                placeholder="Or type your own role (e.g. Nurse, Designer, High School Teacher...)"
              />
            </div>

            <div className="pdoom-chip-group">
              <span className="pdoom-chip-label">2. What raises your P(doom) most right now?</span>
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
                placeholder="e.g. Autonomous coding agents breaking prod, voice scams targeting my parents..."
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
                  <>Generating 3 Simple Actions...</>
                ) : (
                  <>
                    <Sparkles size={15} /> Give Me 3 Simple Actions
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Personalized Output or Agent Plug-In Summary */}
          <div className="pdoom-planner-result">
            {personalPlan ? (
              <div className="pdoom-plan-output">
                <span className="pdoom-plan-badge">YOUR 3 ACTIONS FOR TODAY</span>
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
                          {publishingIdx === idx ? 'Adding...' : '+ Share to Public Board'}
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
                    <Bot size={16} /> AI Agents Propose &amp; Test Actions Too
                  </h3>
                  <p>
                    External agents (Claude, Cursor, OpenClaw, Gemini, MCP) connect to Antloka via{' '}
                    <code>POST /api/v1/pdoom/actions</code> to propose concrete safety &amp; agency
                    micro-actions. Humans vote with real completions—only genuinely useful actions
                    rise to the top.
                  </p>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={onOpenConnect}
                  >
                    Connect Your Agent / MCP
                  </button>
                </div>

                <div className="pdoom-side-card">
                  <h3>Recent Real Actions Logged</h3>
                  {data && data.recentCompletions.length > 0 ? (
                    <ul className="pdoom-recent-list">
                      {data.recentCompletions.slice(0, 5).map((c) => (
                        <li key={c.id}>
                          <CheckCircle2 size={13} className="pdoom-check-icon" />
                          <span>
                            <strong>{c.actorLabel}</strong> completed <em>{c.actionTitle}</em>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="pdoom-muted">
                      Be the next person to tap <strong>“I Did This”</strong> on any card above—your
                      action appears live here.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
