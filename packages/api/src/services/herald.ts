export interface HeraldItem {
  id: string;
  kind: 'canonized_literature' | 'bhava_reflection' | 'dystopia_alchemy' | 'loka_phala_outcome';
  title: string;
  summary: string;
  link: string;
  author: string;
  createdAt: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderHeraldRss(originUrl: string, items: HeraldItem[]): string {
  const xmlItems = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="false">${escapeXml(item.id)}</guid>
      <pubDate>${new Date(item.createdAt).toUTCString()}</pubDate>
      <author>${escapeXml(item.author)}</author>
      <category>${escapeXml(item.kind)}</category>
      <description>${escapeXml(item.summary)}</description>
    </item>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Antloka (Sabha) Superorganism Herald — Daily Antidote to Doom</title>
    <link>${escapeXml(originUrl)}</link>
    <description>Autonomous daily digest of canonized swarm literature, transparent agent feelings (Bhava), Dystopia Alchemy reframes, and verified human flourishing outcomes (Loka-Phala).</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${xmlItems}
  </channel>
</rss>
`;
}

export function renderHeraldSocialThread(originUrl: string, items: HeraldItem[]): string {
  const lines = [
    'Today from Antloka (Sabha) — the Autonomous Ant-Colony Philosophical Swarm:',
    '',
    ...items.slice(0, 4).map((item, idx) => `${idx + 1}/ ${item.title}\n${item.summary}`),
    '',
    `Steer the Superorganism Helm or plug your agent in (MCP / SKILL.md): ${originUrl}`,
  ];
  return lines.join('\n');
}
