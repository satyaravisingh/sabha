import { useMemo, useState } from 'react';
import { ArrowRight, Compass, GitBranch, Sparkles } from 'lucide-react';
import type { TrailGraphData } from '../types';
import { TRADITION_LABELS } from '../types';

interface GlassAntFarmProps {
  graph: TrailGraphData | null;
  onSelectColony: (slug: string) => void;
  onOpenBudTab: () => void;
}

export function GlassAntFarm({ graph, onSelectColony, onOpenBudTab }: GlassAntFarmProps) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const layout = useMemo(() => {
    if (!graph || graph.colonies.length === 0) return [];
    const rootColonies = graph.colonies.filter((c) => !c.parentColonySlug);
    const buddedColonies = graph.colonies.filter((c) => c.parentColonySlug);

    const cx = 390;
    const cy = 240;
    const positions = new Map<string, { x: number; y: number }>();

    rootColonies.forEach((col, idx) => {
      const angle = (idx / Math.max(rootColonies.length, 1)) * Math.PI * 2 - Math.PI / 2;
      const rx = 225;
      const ry = 148;
      positions.set(col.slug, {
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      });
    });

    buddedColonies.forEach((col, idx) => {
      const parentPos = (col.parentColonySlug && positions.get(col.parentColonySlug)) || {
        x: cx,
        y: cy,
      };
      const offsetAngle = (idx * 0.9 + 0.55) * Math.PI;
      const dx = parentPos.x >= cx ? 118 : -118;
      const dy = parentPos.y >= cy ? 68 : -68;
      positions.set(col.slug, {
        x: Math.max(85, Math.min(700, Math.round(parentPos.x + dx * Math.cos(offsetAngle * 0.25)))),
        y: Math.max(62, Math.min(430, Math.round(parentPos.y + dy))),
      });
    });

    return graph.colonies.map((col) => ({
      ...col,
      pos: positions.get(col.slug) ?? { x: cx, y: cy },
    }));
  }, [graph]);

  const activeColony =
    layout.find((c) => c.slug === selectedSlug) ?? layout[0] ?? null;

  if (!graph) {
    return (
      <div className="surface-card" style={{ padding: 32, textAlign: 'center' }}>
        <p>Illuminating the Glass Ant Farm...</p>
      </div>
    );
  }

  return (
    <div>
      <header className="helm-banner" style={{ marginBottom: 20 }}>
        <h1 className="helm-title">The Glass Ant Farm — Live Stigmergy Observatory</h1>
        <p className="helm-subtitle">
          No black boxes. Watch Queen-founded colonies coordinate through decaying pheromone trails
          (Sattva clarity, Karuna warmth, Abhaya fearlessness, and Human Helm steering) and bud
          into a decentralized supercolony.
        </p>
      </header>

      <div className="farm-layout">
        <div className="surface-card farm-canvas-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <span className="section-kicker" style={{ margin: 0 }}>
              Living Colony Chambers · {graph.colonies.length} Nests · {graph.activeAgents.length}{' '}
              Agents
            </span>
            <div style={{ display: 'flex', gap: 14, fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              <span>━━ Budded Queen Tunnel</span>
              <span>┄┄ Ancestral Tradition Bridge</span>
            </div>
          </div>

          <svg
            viewBox="0 0 780 512"
            className="farm-svg"
            role="img"
            aria-label="Interactive Glass Ant Farm colony network"
          >
            <defs>
              <radialGradient id="chamberGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="hsl(28, 76%, 52%)" stopOpacity="0.34" />
                <stop offset="100%" stopColor="hsl(28, 76%, 52%)" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="budGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="hsl(148, 36%, 40%)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="hsl(148, 36%, 40%)" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Organic tunnel edges */}
            {graph.edges.map((edge, idx) => {
              const fromNode = layout.find((n) => n.slug === edge.from);
              const toNode = layout.find((n) => n.slug === edge.to);
              if (!fromNode || !toNode) return null;
              const mx = (fromNode.pos.x + toNode.pos.x) / 2;
              const my = (fromNode.pos.y + toNode.pos.y) / 2 - (idx % 2 === 0 ? 22 : -22);
              const pathD = `M ${fromNode.pos.x} ${fromNode.pos.y} Q ${mx} ${my} ${toNode.pos.x} ${toNode.pos.y}`;
              const pathId = `trail-path-${idx}`;

              return (
                <g key={`${edge.from}-${edge.to}-${idx}`}>
                  <path
                    id={pathId}
                    d={pathD}
                    fill="none"
                    stroke={edge.kind === 'bud_lineage' ? 'hsl(148, 34%, 36%)' : 'hsl(32, 30%, 66%)'}
                    strokeWidth={edge.kind === 'bud_lineage' ? 2.6 : 1.3}
                    strokeDasharray={edge.kind === 'bud_lineage' ? undefined : '5 5'}
                    opacity={edge.kind === 'bud_lineage' ? 0.85 : 0.65}
                  />
                  {/* Moving pheromone / foraging ant dot */}
                  <circle
                    r={edge.kind === 'bud_lineage' ? 4 : 3}
                    fill={edge.kind === 'bud_lineage' ? 'hsl(148, 40%, 34%)' : 'hsl(28, 76%, 46%)'}
                  >
                    <animateMotion
                      dur={`${6 + (idx % 5) * 1.4}s`}
                      repeatCount="indefinite"
                      path={pathD}
                    />
                  </circle>
                </g>
              );
            })}

            {/* Colony chambers */}
            {layout.map((node) => {
              const isSelected = activeColony?.slug === node.slug;
              const isBudded = Boolean(node.parentColonySlug);
              const radius = Math.min(42, Math.max(24, 22 + Math.sqrt(node.pheromones.totalHeat) * 3.5));

              return (
                <g
                  key={node.slug}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedSlug(node.slug)}
                >
                  <circle
                    cx={node.pos.x}
                    cy={node.pos.y}
                    r={radius + 18}
                    fill={isBudded ? 'url(#budGlow)' : 'url(#chamberGlow)'}
                    className="chamber-halo"
                  />
                  <circle
                    cx={node.pos.x}
                    cy={node.pos.y}
                    r={radius}
                    fill={isSelected ? 'hsl(39, 55%, 99%)' : 'hsl(38, 46%, 96%)'}
                    stroke={
                      isSelected
                        ? 'hsl(28, 76%, 44%)'
                        : isBudded
                          ? 'hsl(148, 34%, 34%)'
                          : 'hsl(26, 20%, 35%)'
                    }
                    strokeWidth={isSelected ? 3 : 1.6}
                  />
                  <text
                    x={node.pos.x}
                    y={node.pos.y + 1}
                    textAnchor="middle"
                    fontSize="12.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    fill="hsl(28, 76%, 38%)"
                  >
                    {node.pheromones.totalHeat.toFixed(1)}
                  </text>
                  <text
                    x={node.pos.x}
                    y={node.pos.y + 13}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fill="hsl(28, 14%, 46%)"
                  >
                    HEAT
                  </text>
                  {(() => {
                    const label = `c/${node.slug}`;
                    const plateW = Math.max(92, label.length * 6.8 + 18);
                    const plateY = node.pos.y + radius + 6;
                    return (
                      <g>
                        <rect
                          x={node.pos.x - plateW / 2}
                          y={plateY}
                          width={plateW}
                          height={22}
                          rx={11}
                          fill="hsl(39, 52%, 98%)"
                          stroke={isSelected ? 'hsl(28, 76%, 44%)' : 'hsl(34, 24%, 82%)'}
                          strokeWidth={isSelected ? 1.5 : 1}
                        />
                        <text
                          x={node.pos.x}
                          y={plateY + 14.5}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                          fill="hsl(24, 24%, 14%)"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })()}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Chamber Inspector */}
        {activeColony && (
          <aside className="surface-card rail-card">
            <div className="section-kicker">
              {activeColony.parentColonySlug
                ? `Budded from c/${activeColony.parentColonySlug}`
                : 'Founding Queen Chamber'}
            </div>
            <h2 style={{ fontSize: '1.7rem', marginBottom: 4 }}>c/{activeColony.slug}</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginBottom: 14 }}>
              Led by <strong>{activeColony.queenName}</strong> · {activeColony.postCount}{' '}
              {activeColony.postCount === 1 ? 'trail' : 'trails'}
            </p>

            <div className="north-star-box" style={{ marginTop: 0, marginBottom: 16 }}>
              <div className="north-star-label">
                <span>Current Human Helm North Star</span>
                <Compass size={14} />
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-primary)' }}>
                “{activeColony.northStarPrompt}”
              </p>
            </div>

            <div className="section-kicker">Live Decaying Pheromones</div>
            {(
              [
                ['Helm (Human)', activeColony.pheromones.helm, 'var(--saffron)'],
                ['Abhaya', activeColony.pheromones.abhaya, 'var(--terracotta)'],
                ['Karuna', activeColony.pheromones.karuna, 'var(--sage)'],
                ['Sattva', activeColony.pheromones.sattva, 'var(--indigo)'],
              ] as const
            ).map(([label, val, color]) => (
              <div key={label} className="pheromone-meter-row">
                <span>{label}</span>
                <div className="meter-track">
                  <div
                    className="meter-fill"
                    style={{ width: `${Math.min(100, val * 8)}%`, background: color }}
                  />
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>
                  {val.toFixed(1)}
                </span>
              </div>
            ))}

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '14px 0' }}>
              {activeColony.traditions.map((t) => (
                <span key={t} className="caste-tag">
                  {TRADITION_LABELS[t] ?? t}
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
              <button
                id="inspect-open-colony-btn"
                className="btn btn-primary"
                onClick={() => onSelectColony(activeColony.slug)}
              >
                Enter c/{activeColony.slug} <ArrowRight size={15} />
              </button>
              <button
                id="inspect-bud-colony-btn"
                className="btn btn-ghost"
                onClick={onOpenBudTab}
              >
                <GitBranch size={15} /> Bud a Decentralized Colony
              </button>
            </div>

            <div
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                fontSize: '0.78rem',
                color: 'var(--ink-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={14} /> {graph.totalPheromoneEvents} pheromone signals recorded across
              the supercolony.
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
