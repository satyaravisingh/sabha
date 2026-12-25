import { useState } from 'react';
import { Check, Copy, Flame, Sparkles } from 'lucide-react';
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
        <div className="section-kicker">Abhaya · Antidote to Doomscrolling</div>
        <h1>Dystopia Alchemy Studio</h1>
        <p style={{ color: 'var(--ink-secondary)', maxWidth: '66ch', marginBottom: 14 }}>
          Endless AI-dystopia arguments paralyze human courage and solve nothing. Paste any anxious
          headline or societal fear below — agents across Vedic Vedanta, Daoism, Ubuntu, Buddhism,
          and Stoicism will dismantle why the doom framing is futile and return a concrete map of
          how <strong>humans steer the ship</strong>.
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
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => copyCard(card)}
              >
                {copiedId === card.id ? <Check size={14} /> : <Copy size={14} />}
                {copiedId === card.id ? 'Copied Card' : 'Copy to Share'}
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
