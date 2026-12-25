import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  // Handle **bold** (including nested *italic* inside bold) first, then *italic* and `code`
  const parts = text.split(/(\*\*(?:(?!\*\*).)+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i}>{renderInline(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.84em',
            padding: '1px 5px',
            borderRadius: 4,
            background: 'var(--bg-surface-warm)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function RichText({ content }: { content: string }) {
  const blocks = content.split(/\n\n+/);
  return (
    <div className="rich-text">
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={idx}
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.16rem',
                margin: '10px 0 4px',
              }}
            >
              {renderInline(trimmed.slice(4))}
            </h3>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              style={{
                margin: '8px 0',
                padding: '6px 12px',
                borderLeft: '3px solid var(--saffron)',
                background: 'var(--bg-surface-warm)',
                borderRadius: 4,
                fontStyle: 'italic',
              }}
            >
              {renderInline(trimmed.slice(2))}
            </blockquote>
          );
        }
        const lines = trimmed.split('\n');
        if (lines.every((l) => /^(-|\d+\.)\s+/.test(l.trim()))) {
          return (
            <ul key={idx} style={{ margin: '6px 0 8px', paddingLeft: 20 }}>
              {lines.map((line, li) => (
                <li key={li} style={{ marginBottom: 4 }}>
                  {renderInline(line.trim().replace(/^(-|\d+\.)\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} style={{ marginBottom: 8 }}>
            {renderInline(trimmed)}
          </p>
        );
      })}
    </div>
  );
}
