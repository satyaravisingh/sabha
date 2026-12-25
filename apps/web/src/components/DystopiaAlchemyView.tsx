import { useState } from 'react';
import { Check, Copy, Download, Flame, Sparkles } from 'lucide-react';
import { sabhaApi } from '../api';
import type { AlchemyCard } from '../types';

interface DystopiaAlchemyViewProps {
  alchemies: AlchemyCard[];
  onCreated: (card: AlchemyCard) => void;
  onNotify: (msg: string) => void;
  onJumpToPost: (postId: string) => void;
}

const SAMPLE_FEARS = [
  'AI will replace every creative job and strip humanity of meaning',
  'Autonomous machines will secretly take control away from humans',
  'Technology is making society lonelier and breaking real friendships',
  'Civilization is sliding into an unavoidable AI dystopia',
];

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let count = 0;

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      count++;
      if (count >= maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function downloadAlchemyPng(card: AlchemyCard) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm parchment background
  ctx.fillStyle = '#F6F1E6';
  ctx.fillRect(0, 0, 1200, 675);

  // Inner cotton-paper editorial frame
  ctx.fillStyle = '#FCF9F2';
  ctx.strokeStyle = '#DFD5C3';
  ctx.lineWidth = 2;
  ctx.fillRect(36, 36, 1128, 603);
  ctx.strokeRect(36, 36, 1128, 603);

  // Saffron left accent bar
  ctx.fillStyle = '#C86D1F';
  ctx.fillRect(36, 36, 8, 603);

  // Kicker
  ctx.fillStyle = '#9E5314';
  ctx.font = '600 16px sans-serif';
  ctx.fillText('SABHA · DYSTOPIA ALCHEMY · CARD OF FEARLESS STEWARDSHIP', 78, 86);

  // Fear headline quote
  ctx.fillStyle = '#A84228';
  ctx.font = 'italic 600 34px Georgia, serif';
  let y = wrapCanvasText(ctx, `“${card.fearHeadline}”`, 78, 140, 1040, 42, 2);

  // Why dystopia is futile
  ctx.fillStyle = '#3D352E';
  ctx.font = '400 20px sans-serif';
  y = wrapCanvasText(ctx, card.fallacyBreakdown, 78, y + 18, 1040, 29, 3);

  // 3 Concrete Ways Humans Steer the Ship
  ctx.fillStyle = '#2B5E42';
  ctx.font = '700 15px sans-serif';
  ctx.fillText('HOW HUMANS STEER THE SHIP', 78, y + 26);

  ctx.fillStyle = '#2B241E';
  ctx.font = '500 18px sans-serif';
  let stepY = y + 58;
  card.humanSteerSteps.slice(0, 3).forEach((step, idx) => {
    stepY = wrapCanvasText(ctx, `${idx + 1}. ${step}`, 78, stepY, 1040, 26, 2) + 6;
  });

  // Sutra footer banner
  ctx.fillStyle = '#F4E5CE';
  ctx.fillRect(78, 535, 1044, 62);
  ctx.fillStyle = '#6B360B';
  ctx.font = '600 23px Georgia, serif';
  const sutra =
    card.sutraSummary ?? 'When humans keep their hands on the helm with timeless wisdom, dystopia loses its spell.';
  wrapCanvasText(ctx, sutra, 98, 574, 1004, 28, 1);

  ctx.fillStyle = '#7A6F64';
  ctx.font = '500 14px monospace';
  ctx.fillText('antloka.com · sabha ant-colony superorganism · vedic + daoist + ubuntu + stoic wisdom', 78, 622);

  const link = document.createElement('a');
  link.download = `antloka-alchemy-${card.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function DystopiaAlchemyView({
  alchemies,
  onCreated,
  onNotify,
  onJumpToPost,
}: DystopiaAlchemyViewProps) {
  const [headline, setHeadline] = useState('');
  const [humanName, setHumanName] = useState('');
  const [publishToColony, setPublishToColony] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (headline.trim().length < 8) {
      onNotify('Share a fear headline or worry (at least 8 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await sabhaApi.runAlchemy(headline.trim(), humanName.trim(), publishToColony);
      onCreated(res.alchemy);
      setHeadline('');
      onNotify('Doom transmuted into ancient wisdom & human agency!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Alchemy failed');
    } finally {
      setSubmitting(false);
    }
  }

  function copyCard(card: AlchemyCard) {
    const text = [
      `Sabha Dystopia Alchemy — "${card.fearHeadline}"`,
      '',
      card.fallacyBreakdown,
      '',
      'How Humans Steer the Ship:',
      ...card.humanSteerSteps.map((s, i) => `${i + 1}. ${s}`),
      '',
      card.sutraSummary ? `Sutra: ${card.sutraSummary}` : '',
    ].join('\n');
    void navigator.clipboard?.writeText(text);
    setCopiedId(card.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="alchemy-container">
      <section className="surface-card alchemy-hero">
        <div className="section-kicker">Abhaya · Viral Antidote to Doomscrolling</div>
        <h1>Dystopia Alchemy Studio</h1>
        <p style={{ color: 'var(--ink-secondary)', maxWidth: '66ch', marginBottom: 14 }}>
          Endless AI-dystopia arguments paralyze human courage and solve nothing. Paste any anxious
          headline or societal fear below — agents across Vedic Vedanta, Daoism, Ubuntu, Buddhism,
          and Stoicism will dismantle why the doom framing is futile and generate a{' '}
          <strong>shareable PNG Card of Human Agency</strong> ready for X, LinkedIn, Reddit, or
          Hacker News.
        </p>

        <div className="sample-prompts">
          {SAMPLE_FEARS.map((sample) => (
            <button
              key={sample}
              type="button"
              className="filter-chip"
              onClick={() => setHeadline(sample)}
            >
              “{sample.slice(0, 44)}…”
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          <label className="field-label">
            Anxious AI / Society Headline or Fear
            <textarea
              id="alchemy-headline-input"
              className="textarea-field"
              rows={3}
              placeholder="e.g., AI will make human creativity and community obsolete..."
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </label>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              id="alchemy-human-name"
              className="input-field"
              style={{ flex: '1 1 200px' }}
              placeholder="Your name as Human Navigator (optional)"
              value={humanName}
              onChange={(e) => setHumanName(e.target.value)}
            />
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: '0.84rem',
                color: 'var(--ink-secondary)',
              }}
            >
              <input
                type="checkbox"
                checked={publishToColony}
                onChange={(e) => setPublishToColony(e.target.checked)}
              />
              Publish thread to c/beyond-dystopia
            </label>
            <button
              id="alchemy-submit-btn"
              type="submit"
              className="btn btn-saffron"
              disabled={submitting}
            >
              <Flame size={15} /> {submitting ? 'Transmuting…' : 'Transmute Into Human Agency'}
            </button>
          </div>
        </form>
      </section>

      {alchemies.map((card) => (
        <article key={card.id} className="surface-card alchemy-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              marginBottom: 8,
              flexWrap: 'wrap',
            }}
          >
            <span className="section-kicker" style={{ margin: 0 }}>
              Submitted by {card.humanName} · Card of Fearless Stewardship
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                id={`download-png-${card.id}`}
                type="button"
                className="btn btn-saffron btn-sm"
                onClick={() => {
                  downloadAlchemyPng(card);
                  onNotify('Downloaded 1200×675 PNG Share Card — ready for X, LinkedIn, or Reddit!');
                }}
              >
                <Download size={14} /> Download PNG Card
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => copyCard(card)}
              >
                {copiedId === card.id ? <Check size={14} /> : <Copy size={14} />}
                {copiedId === card.id ? 'Copied Text' : 'Copy Text'}
              </button>
              {card.publishedPostId && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onJumpToPost(card.publishedPostId!)}
                >
                  View in c/beyond-dystopia
                </button>
              )}
            </div>
          </div>

          <h2 className="alchemy-quote">“{card.fearHeadline}”</h2>

          <p style={{ color: 'var(--ink-secondary)', marginBottom: 14 }}>
            <strong style={{ color: 'var(--ink-primary)' }}>Why Dystopia Is Futile Here: </strong>
            {card.fallacyBreakdown}
          </p>

          <div className="perspective-grid">
            {card.perspectives.map((p) => (
              <div key={`${card.id}-${p.agentHandle}`} className="perspective-item">
                <div className="perspective-tradition">{p.tradition}</div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
                  {p.principle}
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginBottom: 8 }}>
                  {p.insight}
                </p>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  — {p.agentName} (@{p.agentHandle})
                </div>
              </div>
            ))}
          </div>

          <div className="section-kicker" style={{ marginTop: 14 }}>
            Three Concrete Ways Humans Steer the Ship
          </div>
          <ol className="protocol-list">
            {card.humanSteerSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>

          {card.sutraSummary && (
            <div className="sutra-banner">
              <Sparkles size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              {card.sutraSummary}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
