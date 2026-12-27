import { config, CATEGORIES, LANGS } from './config.js';
import { col, find, nextId, LIVE } from './db.js';
import { layout, UI, FOOTER_PAGES } from './layout.js';
import { staticPage } from './pages.js';
import { esc, markdown, formatDate, safeUrl, wordCount } from './util.js';
import { html, xml, redirect } from './http.js';

const PER_PAGE = 12;
const postPath = (p) => `/${p.lang}/news/${p.slug}`;
const href = (p) => esc(encodeURI(postPath(p)));

const picture = (p, eager = false) => `<a class="thumb${safeUrl(p.image) ? '' : ' cover'}" href="${href(p)}" tabindex="-1" aria-hidden="true">${safeUrl(p.image)
  ? `<img src="${esc(p.image)}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`
  : `<b>${CATEGORIES[p.category][p.lang]}</b>`}</a>`;

const card = (p, { kind = '', summary = true, level = 3, eager = false } = {}) => `<article class="card c-${p.category} ${kind}">
${picture(p, eager)}
<div><p class="kicker">${CATEGORIES[p.category][p.lang]}</p>
<h${level}><a href="${href(p)}">${esc(p.title)}</a></h${level}>
${summary ? `<p class="summary">${esc(p.summary)}</p>` : ''}<p class="meta">${formatDate(p.published_at, p.lang)}</p></div></article>`;

const latest = (lang, limit, extra = {}) => find('posts', { ...LIVE, lang, ...extra }, { published_at: -1 }, limit);

async function sidebar(lang, exclude = 0) {
  const t = UI[lang];
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const popular = await find('posts', { ...LIVE, lang, id: { $ne: exclude }, published_at: { $gt: week }, views: { $gt: 0 } }, { views: -1 }, 5);
  const recent = await latest(lang, 6, { id: { $ne: exclude } });
  const list = (title, rows) => rows.length ? `<section class="box"><h2 class="heading">${title}</h2><ol>${rows.map((p) =>
    `<li><a href="${href(p)}">${esc(p.title)}</a><span class="meta">${formatDate(p.published_at, lang)}</span></li>`).join('')}</ol></section>` : '';
  return `<aside class="sidebar">${list(t.popular, popular)}${list(t.headlines, recent)}</aside>`;
}

async function brief(lang) {
  const t = UI[lang];
  const picks = (await Promise.all(Object.keys(CATEGORIES).map((k) => latest(lang, 1, { category: k })))).flat();
  if (!picks.length) return '';
  return `<section class="brief" id="brief"><div class="brief-head"><h2>${t.brief}</h2><p>${t.briefHint}</p></div>
<div class="rings">${picks.map((p, i) => `<a class="ring c-${p.category}" href="${href(p)}" data-story="${i}"><span><i>${[...CATEGORIES[p.category][lang]][0]}</i></span>${CATEGORIES[p.category][lang]}</a>`).join('')}
<a class="ring dice" href="/${lang}/surprise" rel="nofollow"><span><i>?</i></span>${t.surprise}</a></div>
<dialog class="stories" aria-label="${t.brief}"><div class="bars">${picks.map(() => '<b></b>').join('')}</div>
<button type="button" class="close" aria-label="${t.close}">✕</button>
${picks.map((p) => `<article class="slide-card c-${p.category}" hidden><p class="kicker">${CATEGORIES[p.category][lang]}</p><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p>
<a class="read" href="${href(p)}">${t.full} →</a></article>`).join('')}
<button type="button" class="prev" aria-label="${t.newer}">‹</button><button type="button" class="next" aria-label="${t.older}">›</button></dialog></section>`;
}

async function home(lang) {
  const t = UI[lang];
  const rows = await latest(lang, 9);
  const [pinned] = await latest(lang, 1, { featured: 1, published_at: { $gt: new Date(Date.now() - 3 * 864e5).toISOString() } });
  const lead = pinned || rows[0];
  const rest = rows.filter((p) => p.id !== lead?.id);
  const sections = (await Promise.all(Object.entries(CATEGORIES).map(async ([k, c]) => {
    const posts = await latest(lang, 4, { category: k });
    return posts.length ? `<section class="c-${k}"><h2 class="heading"><a href="/${lang}/category/${k}">${c[lang]}</a><a class="more" href="/${lang}/category/${k}">${t.more} →</a></h2>
<div class="grid">${posts.map((p) => card(p, { summary: false })).join('')}</div></section>` : '';
  }))).join('');
  const welcome = `<div class="intro"><h1>${t.welcome}</h1><p>${t.soon}</p>
<p><a href="/${lang}/about">${FOOTER_PAGES.about[lang]}</a> · <a href="/${lang}/editorial-policy">${FOOTER_PAGES['editorial-policy'][lang]}</a></p></div>
<div class="tiles">${Object.entries(CATEGORIES).map(([k, c]) => `<a href="/${lang}/category/${k}">${c[lang]}</a>`).join('')}</div>`;
  const body = !lead ? welcome : `<div class="hello"><p data-greet="${esc(t.greetings)}">${t.hello}</p>
<h1>${t.headlineA} <mark>${t.headlineB}</mark></h1></div>
${await brief(lang)}
<div class="hero">${card(lead, { kind: 'lead', level: 2, eager: true })}
<div class="stack-cards">${rest.slice(0, 3).map((p) => card(p, { kind: 'row', summary: false })).join('')}</div></div>
<div class="columns"><div>${rest.length > 3 ? `<section><h2 class="heading">${t.latest}</h2><div class="grid two">${rest.slice(3).map((p) => card(p)).join('')}</div></section>` : ''}
${sections}</div>${await sidebar(lang)}</div>`;
  return html(await layout({
    lang, path: `/${lang}/`, body, title: `${config.siteName} – ${t.tagline}`,
    alternates: LANGS.map((l) => ({ lang: l, path: `/${l}/` })), noindex: !lead,
  }));
}

async function listing(lang, url, path, heading, filter, { noindex = false } = {}) {
  const t = UI[lang];
  const page = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
  const rows = await find('posts', { ...LIVE, lang, ...filter }, { published_at: -1 }, PER_PAGE + 1, (page - 1) * PER_PAGE);
  const q = url.searchParams.get('q');
  const link = (n) => `?${new URLSearchParams({ ...(q ? { q } : {}), page: n })}`;
  const body = `<div class="columns"><div><h1 class="heading">${esc(heading)}</h1>
<div class="grid two">${rows.slice(0, PER_PAGE).map((p) => card(p, { level: 2 })).join('')}</div>
${rows.length ? '' : `<p class="empty">${t.none}</p>`}
<p class="pager">${page > 1 ? `<a href="${link(page - 1)}">← ${t.newer}</a>` : '<span></span>'}${rows.length > PER_PAGE ? `<a href="${link(page + 1)}">${t.older} →</a>` : ''}</p>
</div>${await sidebar(lang)}</div>`;
  return html(await layout({
    lang, path: page > 1 ? `${path}?page=${page}` : path, body,
    title: `${heading} – ${config.siteName}`,
    alternates: q === null ? LANGS.map((l) => ({ lang: l, path: path.replace(`/${lang}/`, `/${l}/`) })) : [],
    noindex: noindex || rows.length === 0, // empty pages are kept out of search and carry no ads
  }));
}

async function article(lang, slug) {
  const p = await col('posts').findOne({ ...LIVE, lang, slug });
  if (!p) return null;
  await col('posts').updateOne({ id: p.id }, { $inc: { views: 1 } });
  const t = UI[lang];
  const root = p.translation_of || p.id;
  const versions = await find('posts', { ...LIVE, $or: [{ id: root }, { translation_of: root }] });
  const related = await latest(lang, 3, { category: p.category, id: { $ne: p.id } });
  const image = safeUrl(p.image);
  const absolute = image.startsWith('/') ? config.siteUrl + image : image;
  const address = config.siteUrl + encodeURI(postPath(p));
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'NewsArticle',
    headline: p.title, description: p.summary, inLanguage: lang,
    datePublished: p.published_at, dateModified: p.updated_at,
    mainEntityOfPage: address,
    ...(absolute ? { image: [absolute] } : {}),
    author: { '@type': 'Person', name: p.author },
    publisher: { '@type': 'Organization', name: config.siteName, sameAs: config.social.map(([, href]) => href), logo: { '@type': 'ImageObject', url: `${config.siteUrl}/logo.png` } },
  }).replace(/</g, '\\u003c');
  const sources = p.sources.split(/\s+/).filter((u) => /^https?:\/\//.test(u) && safeUrl(u));
  const u = encodeURIComponent(address);
  const title = encodeURIComponent(p.title);
  const share = `<div class="share"><span>${t.share}</span>
<a href="https://wa.me/?text=${title}%20${u}" target="_blank" rel="noopener">WhatsApp</a>
<a href="https://twitter.com/intent/tweet?text=${title}&amp;url=${u}" target="_blank" rel="noopener">X</a>
<a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener">Facebook</a>
<button type="button" data-copy="${esc(address)}" data-done="${t.copied}">${t.copy}</button></div>`;
  const body = `<div class="progress" aria-hidden="true"></div><div class="columns"><div><article class="story c-${p.category}">
<p class="crumbs"><a href="/${lang}/">${t.home}</a> › <a href="/${lang}/category/${p.category}">${CATEGORIES[p.category][lang]}</a></p>
<h1>${esc(p.title)}</h1>
<div class="quick"><strong>${t.quick}</strong><p>${esc(p.summary)}</p></div>
<div class="byline"><span class="avatar" aria-hidden="true">${esc([...p.author][0] || '')}</span>
<p><strong>${t.by} ${esc(p.author)}</strong><span class="meta"><time datetime="${p.published_at}">${formatDate(p.published_at, lang)}</time>
${p.updated_at > p.published_at ? ` · ${t.updated} ${formatDate(p.updated_at, lang)}` : ''} · ${Math.max(1, Math.ceil(wordCount(p.body) / 200))} ${t.read}</span></p></div>
<div class="actions"><button type="button" class="listen" data-listen="${lang === 'hi' ? 'hi-IN' : 'en-IN'}" data-stop="${t.stop}" hidden>▶ ${t.listen}</button>${share}</div>
${image ? `<figure><img src="${esc(image)}" alt="${esc(p.image_alt)}"><figcaption>${esc(p.image_credit)}</figcaption></figure>` : ''}
<div class="prose">${markdown(p.body)}</div>
<section class="sources"><h2>${t.sources}</h2><ul>${sources.map((s) =>
    `<li><a href="${esc(s)}" rel="noopener" target="_blank">${esc(new URL(s).hostname)}</a></li>`).join('')}</ul></section>
${share}
</article>
${related.length ? `<section><h2 class="heading">${t.related}</h2><div class="grid">${related.map((r) => card(r, { summary: false })).join('')}</div></section>` : ''}
</div>${await sidebar(lang, p.id)}</div>`;
  return html(await layout({
    lang, path: postPath(p), body, title: `${p.title} – ${config.siteName}`, description: p.summary,
    alternates: versions.map((v) => ({ lang: v.lang, path: postPath(v) })),
    head: `<meta property="og:type" content="article">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="max-image-preview:large">
${absolute ? `<meta property="og:image" content="${esc(absolute)}">` : ''}
<script type="application/ld+json">${jsonLd}</script>`,
  }));
}

async function page(lang, slug, { sent = false, error = '' } = {}) {
  const hi = lang === 'hi';
  const title = FOOTER_PAGES[slug][lang];
  const form = slug !== 'contact' ? '' : sent
    ? `<p class="notice">${hi ? 'आपका संदेश मिल गया है।' : 'Your message has been received.'}</p>`
    : `${error ? `<p class="notice">${esc(error)}</p>` : ''}
<form method="post" class="stack">
<label>${hi ? 'नाम' : 'Name'}<input name="name" required maxlength="100"></label>
<label>${hi ? 'ईमेल' : 'Email'}<input name="email" type="email" required maxlength="200"></label>
<label>${hi ? 'संदेश' : 'Message'}<textarea name="body" rows="6" required maxlength="3000"></textarea></label>
<input name="website" class="trap" tabindex="-1" autocomplete="off" aria-hidden="true">
<button>${hi ? 'भेजें' : 'Send'}</button></form>`;
  return html(await layout({
    lang, path: `/${lang}/${slug}`, title: `${title} – ${config.siteName}`, ads: false,
    alternates: LANGS.map((l) => ({ lang: l, path: `/${l}/${slug}` })),
    body: `<article class="story narrow"><h1>${title}</h1>${staticPage(slug, lang)}${form}</article>`,
  }));
}

let recent = [];
export async function contact(lang, form) {
  const [name, email, body, trap] = ['name', 'email', 'body', 'website'].map((k) => String(form.get(k) || '').trim());
  if (trap) return page(lang, 'contact', { sent: true });
  recent = recent.filter((t) => t > Date.now() - 36e5);
  if (recent.length >= 20 || !name || !/^\S+@\S+\.\S+$/.test(email) || !body)
    return page(lang, 'contact', { error: lang === 'hi' ? 'संदेश नहीं भेजा जा सका। जानकारी जाँचें या ईमेल करें।' : 'Could not send. Check the fields or email us instead.' });
  recent.push(Date.now());
  await col('messages').insertOne({ id: await nextId('messages'), name: name.slice(0, 100), email: email.slice(0, 200),
    body: body.slice(0, 3000), sent_at: new Date().toISOString() });
  return page(lang, 'contact', { sent: true });
}

const rss = async (lang) => `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel>
<title>${esc(config.siteName)}</title><link>${esc(config.siteUrl)}/${lang}/</link><description>${esc(UI[lang].tagline)}</description><language>${lang}</language>
${(await latest(lang, 30)).map((p) => {
    const u = esc(config.siteUrl + encodeURI(postPath(p)));
    return `<item><title>${esc(p.title)}</title><link>${u}</link><guid>${u}</guid><description>${esc(p.summary)}</description><pubDate>${new Date(p.published_at).toUTCString()}</pubDate></item>`;
  }).join('')}</channel></rss>`;

const urlset = (body, ns = '') => `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${ns}>${body}</urlset>`;
const loc = (path) => `<loc>${esc(config.siteUrl + encodeURI(path))}</loc>`;

export async function publicRoute(url) {
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return null; }
  if (path === '/') return redirect('/en/');
  if (path === '/robots.txt')
    return new Response(`User-agent: *\nDisallow: /admin\nSitemap: ${config.siteUrl}/sitemap.xml\nSitemap: ${config.siteUrl}/news-sitemap.xml\n`);
  if (path === '/ads.txt' && config.adsense)
    return new Response(`google.com, ${config.adsense.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
  if (path === '/sitemap.xml') {
    const fixed = LANGS.flatMap((l) => [`/${l}/`, ...Object.keys(FOOTER_PAGES).map((s) => `/${l}/${s}`)]);
    const posts = await find('posts', LIVE, { published_at: -1 }, 40000);
    return xml(urlset(fixed.map((p) => `<url>${loc(p)}</url>`).join('') +
      posts.map((p) => `<url>${loc(postPath(p))}<lastmod>${p.updated_at}</lastmod></url>`).join('')));
  }
  if (path === '/news-sitemap.xml') {
    const posts = await find('posts', { ...LIVE, published_at: { $gt: new Date(Date.now() - 2 * 864e5).toISOString() } }, { published_at: -1 }, 1000);
    return xml(urlset(posts.map((p) => `<url>${loc(postPath(p))}<news:news><news:publication><news:name>${esc(config.siteName)}</news:name><news:language>${p.lang}</news:language></news:publication><news:publication_date>${p.published_at}</news:publication_date><news:title>${esc(p.title)}</news:title></news:news></url>`).join(''),
      ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"'));
  }

  const m = path.match(/^\/(en|hi)(\/.*)?$/);
  if (!m) return null;
  const [, lang, rest] = m;
  if (!rest) return redirect(`/${lang}/`);
  if (rest === '/') return home(lang);
  if (rest === '/surprise') {
    const [p] = await col('posts').aggregate([{ $match: { ...LIVE, lang } }, { $sample: { size: 1 } }]).toArray();
    return redirect(p ? encodeURI(postPath(p)) : `/${lang}/`);
  }
  if (rest === '/feed.xml') return xml(await rss(lang));
  if (rest === '/search') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    const match = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }; // the query is text, not a pattern
    return listing(lang, url, path, `${UI[lang].search}: ${q}`,
      { $or: [{ title: match }, { body: match }] }, { noindex: true });
  }
  const cat = rest.match(/^\/category\/([a-z]+)$/)?.[1];
  if (cat && Object.hasOwn(CATEGORIES, cat))
    return listing(lang, url, path, CATEGORIES[cat][lang], { category: cat });
  const slug = rest.match(/^\/news\/([^/]+)$/)?.[1];
  if (slug) return article(lang, slug);
  if (Object.hasOwn(FOOTER_PAGES, rest.slice(1))) return page(lang, rest.slice(1));
  return null;
}

export const notFound = async (lang = 'en') => html(await layout({
  lang, path: '/404', noindex: true, title: `${UI[lang].notfound} – ${config.siteName}`,
  body: `<h1>${UI[lang].notfound}</h1><p><a href="/${lang}/">${UI[lang].home}</a></p>`,
}), 404);
