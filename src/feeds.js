import { CATEGORIES, LANGS } from './config.js';
import { run } from './db.js';

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  .trim();

// Only headline, link and publisher are kept. Article text and images are never copied.
export function parseFeed(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const tag = (name) => decode(item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1] ?? '');
    const publisher = tag('source');
    let title = tag('title');
    if (publisher && title.endsWith(` - ${publisher}`)) title = title.slice(0, -publisher.length - 3);
    return { title, link: tag('link'), publisher };
  }).filter((i) => i.title && /^https?:\/\//.test(i.link));
}

export const feedUrl = (lang, category) =>
  `https://news.google.com/rss/headlines/section/topic/${CATEGORIES[category].topic}?hl=${lang}-IN&gl=IN&ceid=IN:${lang}`;

export async function fetchLeads() {
  let added = 0;
  const errors = [];
  for (const lang of LANGS) {
    for (const category of Object.keys(CATEGORIES)) {
      try {
        const res = await fetch(feedUrl(lang, category), { signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        for (const i of parseFeed(await res.text()).slice(0, 15)) {
          added += Number(run(
            'INSERT OR IGNORE INTO leads (lang, category, title, link, publisher, seen_at) VALUES (?,?,?,?,?,?)',
            lang, category, i.title, i.link, i.publisher, new Date().toISOString()).changes);
        }
      } catch (e) {
        errors.push(`${lang}/${category}: ${e.message}`);
      }
    }
  }
  run("DELETE FROM leads WHERE seen_at < ?", new Date(Date.now() - 3 * 864e5).toISOString());
  return { added, errors };
}
