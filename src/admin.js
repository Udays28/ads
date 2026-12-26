import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config, CATEGORIES, LANGS } from './config.js';
import { col, find, nextId, LIVE } from './db.js';
import { uploadImage } from './cloudinary.js';
import { fetchLeads } from './feeds.js';
import { esc, slugify, wordCount, safeUrl, markdown } from './util.js';
import { html, redirect } from './http.js';

const secret = randomBytes(32); // sessions end when the server restarts
const sign = (v) => createHmac('sha256', secret).update(v).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(sign(a)), Buffer.from(sign(b)));

function session(req) {
  const token = req.headers.get('cookie')?.match(/(?:^|;\s*)nb=([^;]+)/)?.[1];
  if (!token) return null;
  const [expires, mac] = token.split('.');
  return mac && Number(expires) > Date.now() && same(mac, sign(expires)) ? { csrf: sign(`csrf${token}`) } : null;
}

const NAV = [['/admin', 'Dashboard'], ['/admin/posts', 'Stories'], ['/admin/headlines', 'Headline desk'],
  ['/admin/messages', 'Messages'], ['/admin/checklist', 'AdSense checklist']];

const page = (title, body) => html(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} – ${esc(config.siteName)} Newsroom</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/admin.css">
<script src="/site.js"></script><script src="/admin.js" defer></script></head><body class="admin">${body}</body></html>`, 200, { 'cache-control': 'no-store' });

const shell = (title, body, active = '', action = '<a class="btn" href="/admin/edit">+ New story</a>') => page(title, `
<aside class="side"><a class="brand" href="/admin"><img src="/logo.png" width="640" height="352" alt="${esc(config.siteName)}"><span>Newsroom</span></a>
<nav>${NAV.map(([href, label]) => `<a href="${href}"${href === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
<div class="side-foot"><a href="/en/" target="_blank">View site ↗</a><button type="button" id="theme" class="plain">Light / dark</button><a href="/admin/logout">Sign out</a></div></aside>
<main class="main"><header class="bar"><h1>${esc(title)}</h1>${action}</header>${body}</main>`);

const login = (error = '') => page('Sign in', `<main class="signin"><div class="panel">
<img src="/logo.png" width="640" height="352" alt="${esc(config.siteName)}"><h1>Newsroom sign in</h1>
${error ? `<p class="notice">${esc(error)}</p>` : ''}
${config.adminPassword.length < 12 ? '<p class="notice">Set ADMIN_PASSWORD (12+ characters) in .env, then restart.</p>' : `
<form method="post" action="/admin/login" class="stack"><label>Password<input type="password" name="password" autocomplete="current-password" required autofocus></label><button>Sign in</button></form>`}</div></main>`);

const hidden = (csrf) => `<input type="hidden" name="csrf" value="${csrf}">`;
const date = (iso) => iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—';
const badge = (status) => `<span class="badge ${status === 'published' ? 'live' : ''}">${status === 'published' ? 'Published' : 'Draft'}</span>`;
const options = (list, selected) => list.map(([v, t]) =>
  `<option value="${v}"${String(selected ?? '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const LANG_OPTIONS = [['en', 'English'], ['hi', 'हिंदी']];
const CATEGORY_OPTIONS = Object.entries(CATEGORIES).map(([k, c]) => [k, c.en]);
const viewLink = (p) => p.status === 'published' ? `/${p.lang}/news/${encodeURIComponent(p.slug)}` : `/admin/preview?id=${p.id}`;

const table = (posts) => posts.length ? `<div class="scroll"><table><thead><tr><th>Story</th><th>Section</th><th>Status</th><th class="num">Views</th><th>Updated</th><th></th></tr></thead><tbody>
${posts.map((p) => `<tr><td class="title">${safeUrl(p.image) ? `<img src="${esc(p.image)}" alt="">` : `<span class="noimg">${esc(p.lang)}</span>`}
<div><a href="/admin/edit?id=${p.id}">${esc(p.title)}</a><small>${p.lang === 'hi' ? 'हिंदी' : 'English'}${p.featured ? ' · Lead story' : ''}${p.breaking ? ' · Breaking' : ''} · ${wordCount(p.body)} words</small></div></td>
<td>${esc(CATEGORIES[p.category]?.en || p.category)}</td><td>${badge(p.status)}</td><td class="num">${Number(p.views) || 0}</td><td class="nowrap">${date(p.updated_at)}</td>
<td class="nowrap"><div class="row-actions"><a href="/admin/edit?id=${p.id}">Edit</a><a href="${viewLink(p)}" target="_blank">${p.status === 'published' ? 'View' : 'Preview'}</a></div></td></tr>`).join('')}
</tbody></table></div>` : '<p class="empty">No stories found.</p>';

async function dashboard() {
  const posts = await find('posts', {}, { updated_at: -1 });
  const live = posts.filter((p) => p.status === 'published');
  const [waiting, messages] = await Promise.all([col('leads').countDocuments({ state: 'new' }), col('messages').countDocuments({})]);
  const stats = [['Published', live.length, '/admin/posts?status=published'], ['Drafts', posts.length - live.length, '/admin/posts?status=draft'],
    ['Total views', live.reduce((n, p) => n + (Number(p.views) || 0), 0), '/admin/posts'], ['Headlines waiting', waiting, '/admin/headlines'],
    ['Messages', messages, '/admin/messages']];
  const top = [...live].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  const sections = CATEGORY_OPTIONS.map(([k, label]) => [k, label, live.filter((p) => p.category === k).length]);
  const max = Math.max(1, ...sections.map((x) => x[2]));
  return shell('Dashboard', `
<div class="stats">${stats.map(([label, value, href]) => `<a class="panel" href="${href}"><strong>${value.toLocaleString('en-IN')}</strong><span>${label}</span></a>`).join('')}</div>
<div class="two"><section class="panel"><h2>Most read</h2><ol class="rank">${top.map((p) => `<li><a href="/admin/edit?id=${p.id}">${esc(p.title)}</a><span>${p.views || 0} views</span></li>`).join('') || '<li>No published stories yet.</li>'}</ol></section>
<section class="panel"><h2>Published by section</h2>${sections.map(([k, label, n]) => `<a class="meter" href="/admin/posts?category=${k}"><span>${label}</span><progress max="${max}" value="${n}"></progress><b>${n}</b></a>`).join('')}</section></div>
<section class="panel"><h2>Recently updated <a href="/admin/posts">All stories →</a></h2>${table(posts.slice(0, 8))}</section>`, '/admin');
}

async function stories(url) {
  const get = (k) => url.searchParams.get(k) || '';
  const q = get('q').trim().toLowerCase();
  const filter = {};
  if (['draft', 'published'].includes(get('status'))) filter.status = get('status');
  if (LANGS.includes(get('lang'))) filter.lang = get('lang');
  if (Object.hasOwn(CATEGORIES, get('category'))) filter.category = get('category');
  const all = (await find('posts', filter, { updated_at: -1 })).filter((p) => !q || p.title.toLowerCase().includes(q));
  const size = 20;
  const pages = Math.max(1, Math.ceil(all.length / size));
  const n = Math.min(pages, Math.max(1, Math.floor(Number(get('page'))) || 1));
  const link = (to) => { const u = new URLSearchParams(url.searchParams); u.set('page', to); return `?${esc(u.toString())}`; };
  const filterBox = (name, label, list) => `<select name="${name}" aria-label="${label}">${options([['', label], ...list], get(name))}</select>`;
  return shell('Stories', `<section class="panel"><form class="filters" method="get">
<input type="search" name="q" value="${esc(get('q'))}" placeholder="Search headlines" aria-label="Search headlines">
${filterBox('status', 'All statuses', [['published', 'Published'], ['draft', 'Draft']])}
${filterBox('lang', 'All languages', LANG_OPTIONS)}${filterBox('category', 'All sections', CATEGORY_OPTIONS)}<button>Filter</button></form>
<p class="meta">${all.length} ${all.length === 1 ? 'story' : 'stories'}</p>${table(all.slice((n - 1) * size, n * size))}
${pages > 1 ? `<p class="pager">${n > 1 ? `<a href="${link(n - 1)}">← Newer</a>` : ''}<span>Page ${n} of ${pages}</span>${n < pages ? `<a href="${link(n + 1)}">Older →</a>` : ''}</p>` : ''}</section>`, '/admin/posts');
}

async function queue(url, csrf) {
  const lang = LANGS.includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'en';
  const category = Object.hasOwn(CATEGORIES, url.searchParams.get('category') || '') ? url.searchParams.get('category') : '';
  const leads = await find('leads', { state: 'new', lang, ...(category && { category }) }, { seen_at: -1, id: 1 }, 90);
  const tab = (href, label, on) => `<a href="${href}"${on ? ' aria-current="page"' : ''}>${label}</a>`;
  return shell('Headline desk', `
<p class="meta">Private list of ideas, never shown to visitors. Open the source, check the facts, and write the story in your own words.</p>
${url.searchParams.has('added') ? `<p class="notice">${Number(url.searchParams.get('added'))} new headlines. ${Number(url.searchParams.get('failed'))} feeds failed.</p>` : ''}
<div class="tabs">${LANG_OPTIONS.map(([l, label]) => tab(`?lang=${l}`, label, l === lang)).join('')}<span></span>
${[['', 'All'], ...CATEGORY_OPTIONS].map(([k, label]) => tab(`?lang=${lang}&category=${k}`, label, k === category)).join('')}</div>
<ul class="leads">${leads.map((l) => `<li class="panel"><span class="meta">${CATEGORIES[l.category].en} · ${esc(l.publisher)}</span>
<a href="${esc(l.link)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a>
<div class="row-actions"><a class="btn" href="/admin/edit?lead=${l.id}">Write story</a>
<form method="post" action="/admin/dismiss">${hidden(csrf)}<input type="hidden" name="id" value="${l.id}"><button class="plain">Dismiss</button></form></div></li>`).join('') || '<li class="empty">Nothing here yet. Press “Fetch headlines”.</li>'}</ul>`,
  '/admin/headlines', `<form method="post" action="/admin/fetch">${hidden(csrf)}<button>Fetch headlines</button></form>`);
}

const EMPTY = { id: '', lang: 'en', category: 'india', title: '', summary: '', body: '', image: '', image_alt: '', image_credit: '',
  sources: '', author: '', source_title: '', translation_of: '', status: 'draft' };

async function editor(post, csrf, errors = [], saved = false) {
  const p = { ...EMPTY, author: config.ownerName, ...post };
  const field = (name, label, extra = '') => `<label>${label}<input name="${name}" value="${esc(p[name])}" ${extra}></label>`;
  const select = (name, label, list) => `<label>${label}<select name="${name}">${options(list, p[name])}</select></label>`;
  const check = (name, label, on) => `<label class="check"><input type="checkbox" name="${name}" value="1"${on ? ' checked' : ''}> ${label}</label>`;
  const originals = await find('posts', { translation_of: null, id: { $ne: Number(p.id) || 0 } }, { id: -1 }, 100);
  const isLive = p.status === 'published';
  // The first button is what Enter presses, so a live story must list Update first.
  const buttons = [`<button name="action" value="publish">${isLive ? 'Update' : 'Publish'}</button>`,
    `<button name="action" value="draft" class="plain">${isLive ? 'Unpublish to draft' : 'Save draft'}</button>`];
  if (!isLive) buttons.reverse();
  const format = [['## ', '', 'Subheading'], ['- ', '', 'List'], ['**', '**', 'Bold'], ['> ', '', 'Quote'], ['[', '](https://)', 'Link']];
  return shell(p.id ? 'Edit story' : 'New story', `
${errors.length ? `<div class="notice"><strong>Saved as draft, not published:</strong><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
${saved ? '<p class="notice ok">Saved.</p>' : ''}
${p.source_title ? `<p class="notice">Based on headline: ${esc(p.source_title)}${safeUrl(p.lead_link) ? ` · <a href="${esc(p.lead_link)}" target="_blank" rel="noopener noreferrer">Open the report</a>, then paste its address under Source links.` : ''}</p>` : ''}
<form method="post" action="/admin/save" enctype="multipart/form-data" class="editor" data-guard>${hidden(csrf)}
<input type="hidden" name="id" value="${p.id}"><input type="hidden" name="source_title" value="${esc(p.source_title)}">
<div class="column"><section class="panel stack">
${field('title', 'Headline (your own)', 'required maxlength="150" class="headline" data-count="150"')}
<label>Summary (1–2 sentences)<textarea name="summary" rows="2" maxlength="300" data-count="300">${esc(p.summary)}</textarea></label>
<div><div class="toolbar">${format.map(([before, after, label]) => `<button type="button" class="plain" data-before="${before}" data-after="${after}">${label}</button>`).join('')}
<span id="words" data-min="${config.minWords}">${wordCount(p.body)} / ${config.minWords} words</span></div>
<textarea id="body" name="body" rows="22" aria-label="Story" placeholder="Write the story. Leave a blank line between paragraphs.">${esc(p.body)}</textarea></div>
<label>Source links (one per line)<textarea name="sources" rows="3">${esc(p.sources)}</textarea></label></section></div>
<div class="column">
<section class="panel stack"><h2>Publish ${badge(p.status)}</h2>
${p.id ? `<p class="meta">Updated ${date(p.updated_at)} · ${Number(p.views) || 0} views<br><a href="${viewLink(p)}" target="_blank">${isLive ? 'View on site ↗' : 'Preview draft ↗'}</a></p>` : ''}
${check('checked', 'I wrote or rewrote this, checked it against the sources, and may use the image.', false)}
<div class="row-actions">${buttons.join('')}</div></section>
<section class="panel stack"><h2>Details</h2>
${select('lang', 'Language', LANG_OPTIONS)}${select('category', 'Section', CATEGORY_OPTIONS)}${field('author', 'Author name')}
${select('translation_of', 'Translation of (optional)', [['', '—'], ...originals.map((o) => [o.id, `[${o.lang}] ${o.title}`])])}
${check('featured', 'Lead story on the home page', p.featured)}
${check('breaking', 'Breaking news (top ticker, 24 hours)', p.breaking)}</section>
<section class="panel stack"><h2>Image</h2>
<img id="preview" alt="" ${safeUrl(p.image) ? `src="${esc(p.image)}"` : 'hidden'}>
${config.cloudinary ? '' : '<p class="notice">Image upload is off: set CLOUDINARY_URL.</p>'}
<label>Upload (JPG, PNG or WebP, under 3 MB; only images you may use)<input type="file" name="upload" accept="image/jpeg,image/png,image/webp"></label>
${field('image', 'or image address')}${field('image_alt', 'Image description')}${field('image_credit', 'Image credit and licence')}</section>
${p.id ? '<button name="action" value="delete" class="danger" formnovalidate data-confirm="Delete this story for good? This cannot be undone.">Delete story</button>' : ''}
</div></form>`, '/admin/posts', '<a href="/admin/posts">← All stories</a>');
}

export function publishErrors(p, checked) {
  const errors = [];
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  if (wordCount(p.body) < config.minWords) errors.push(`Story has ${wordCount(p.body)} words; needs ${config.minWords}.`);
  if (p.source_title && norm(p.title) === norm(p.source_title)) errors.push('Headline is copied from the source. Write your own.');
  if (!p.summary) errors.push('Add a summary.');
  if (!p.author) errors.push('Add an author name.');
  if (!/https?:\/\//.test(p.sources)) errors.push('Add at least one source link.');
  if (/news\.google\.com/i.test(p.sources)) errors.push('Replace the Google News link with the publisher’s own page address.');
  if (p.image && !safeUrl(p.image)) errors.push('Image address is not valid.');
  if (p.image && (!p.image_alt || !p.image_credit)) errors.push('Image needs a description and a credit.');
  if (!checked) errors.push('Tick the confirmation box.');
  return errors;
}

async function saveImage(file) {
  if (!file || typeof file === 'string' || !file.size) return {};
  const buf = Buffer.from(await file.arrayBuffer());
  const type = buf.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'image/jpeg'
    : buf.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png'
    : buf.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : '';
  if (!type || buf.length > 3e6) return { error: 'Image not uploaded: use a JPG, PNG or WebP under 3 MB.' };
  if (!config.cloudinary) return { error: 'Image not uploaded: CLOUDINARY_URL is not set.' };
  try {
    return { url: await uploadImage(buf, type) };
  } catch (e) {
    console.error('Cloudinary upload failed:', e.message);
    return { error: `Image not uploaded: ${e.message}` };
  }
}

async function save(form, csrf) {
  const get = (k) => String(form.get(k) || '').trim();
  const id = Number(get('id')) || null;
  const action = get('action');
  if (action === 'delete' && id) {
    await col('posts').updateMany({ translation_of: id }, { $set: { translation_of: null } });
    await col('posts').deleteOne({ id });
    return redirect('/admin/posts');
  }
  const p = Object.fromEntries(['title', 'summary', 'body', 'image', 'image_alt', 'image_credit', 'sources', 'author', 'source_title']
    .map((k) => [k, get(k)]));
  p.lang = LANGS.includes(get('lang')) ? get('lang') : 'en';
  p.category = Object.hasOwn(CATEGORIES, get('category')) ? get('category') : 'india';
  p.translation_of = Number(get('translation_of')) || null;
  p.featured = form.get('featured') ? 1 : 0;
  p.breaking = form.get('breaking') ? 1 : 0;
  const upload = await saveImage(form.get('upload'));
  p.image = upload.url || p.image;
  if (!p.title) return editor({ ...p, id }, csrf, ['Add a headline.']);

  const old = id ? await col('posts').findOne({ id }) : null;
  const errors = action === 'publish' ? publishErrors(p, form.get('checked')) : [];
  if (upload.error) errors.push(upload.error);
  const status = action === 'publish' && !errors.length ? 'published' : 'draft';
  // A live post that fails a check keeps its published version untouched.
  if (errors.length && old?.status === 'published')
    return editor({ ...p, id, status: 'published' }, csrf, ['Live version unchanged.', ...errors]);

  const now = new Date().toISOString();
  let slug = old?.published_at ? old.slug : slugify(p.title); // published addresses never change
  if (await col('posts').findOne({ lang: p.lang, slug, id: { $ne: id || 0 } }))
    slug += `-${randomBytes(3).toString('hex')}`;
  const row = { ...p, slug, status, updated_at: now, published_at: old?.published_at ?? (status === 'published' ? now : null) };
  const newId = old ? id : await nextId('posts');
  if (old) await col('posts').updateOne({ id }, { $set: row });
  else await col('posts').insertOne({ id: newId, ...row, views: 0 });
  if (errors.length) return editor({ ...row, id: newId }, csrf, errors);
  return redirect(`/admin/edit?id=${newId}&saved=1`);
}

async function checklist() {
  const count = await col('posts').countDocuments(LIVE);
  const items = [
    ['Owner name set', !!config.ownerName], ['Contact email set', !!config.email],
    ['Own domain with https in SITE_URL', /^https:\/\/(?!localhost)/.test(config.siteUrl)],
    [`At least 25 published stories (now ${count}). This is our target, not a Google rule`, count >= 25],
    ['AdSense publisher ID set', !!config.adsense],
  ];
  return shell('AdSense checklist', `<section class="panel"><ul class="list">${items.map(([t, ok]) => `<li>${ok ? '✅' : '⬜'} ${esc(t)}</li>`).join('')}</ul>
<p>Also by hand: add the site to Google Search Console and submit both sitemaps; in AdSense turn on the consent message under Privacy &amp; messaging; check that the pages in the footer describe you truthfully.</p></section>`, '/admin/checklist');
}

let failures = [];
export async function adminRoute(req, url, form) {
  const path = url.pathname;
  if (req.method === 'POST' && path === '/admin/login') {
    failures = failures.filter((t) => t > Date.now() - 9e5);
    if (failures.length >= 10) return login('Too many attempts. Wait 15 minutes.');
    if (config.adminPassword.length < 12 || !same(String(form.get('password') || ''), config.adminPassword)) {
      failures.push(Date.now());
      return login('Wrong password.');
    }
    const expires = String(Date.now() + 12 * 36e5);
    const secure = config.siteUrl.startsWith('https') ? '; Secure' : '';
    return redirect('/admin', { 'set-cookie': `nb=${expires}.${sign(expires)}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=43200${secure}` });
  }
  const s = session(req);
  if (!s) return login();

  if (req.method === 'POST') {
    if (!same(String(form.get('csrf') || ''), s.csrf)) return new Response('Session expired. Go back and reload.', { status: 403 });
    if (path === '/admin/save') return save(form, s.csrf);
    if (path === '/admin/fetch') {
      const { added, errors } = await fetchLeads();
      return redirect(`/admin/headlines?added=${added}&failed=${errors.length}`);
    }
    if (path === '/admin/dismiss') {
      await col('leads').updateOne({ id: Number(form.get('id')) }, { $set: { state: 'dismissed' } });
      return redirect('/admin/headlines');
    }
    return null;
  }
  if (path === '/admin') return dashboard();
  if (path === '/admin/headlines') return queue(url, s.csrf);
  if (path === '/admin/logout') return redirect('/admin', { 'set-cookie': 'nb=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0' });
  if (path === '/admin/preview') {
    const p = await col('posts').findOne({ id: Number(url.searchParams.get('id')) });
    return p ? shell('Preview', `<article class="panel preview"><span class="meta">${esc(CATEGORIES[p.category].en)} · ${esc(p.author)} · not public</span>
<h2>${esc(p.title)}</h2><p class="lede">${esc(p.summary)}</p>${safeUrl(p.image) ? `<img src="${esc(p.image)}" alt="${esc(p.image_alt)}">` : ''}
<div class="prose">${markdown(p.body)}</div></article>`, '/admin/posts', `<a class="btn" href="/admin/edit?id=${p.id}">Edit story</a>`) : null;
  }
  if (path === '/admin') return queue(url, s.csrf);
  if (path === '/admin/edit') {
    const lead = url.searchParams.has('lead') && await col('leads').findOne({ id: Number(url.searchParams.get('lead')) });
    if (lead) return editor({ lang: lead.lang, category: lead.category, source_title: lead.title, lead_link: lead.link }, s.csrf);
    const post = url.searchParams.has('id') ? await col('posts').findOne({ id: Number(url.searchParams.get('id')) }) : {};
    return post ? editor(post, s.csrf, [], url.searchParams.has('saved')) : null;
  }
  if (path === '/admin/posts') return stories(url);
  if (path === '/admin/messages') {
    const messages = await find('messages', {}, { id: -1 }, 200);
    return shell('Messages', `<ul class="leads">${messages.map((m) => `<li class="panel"><span class="meta">${esc(m.name)} · ${date(m.sent_at)}</span>
<p>${esc(m.body)}</p><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></li>`).join('') || '<li class="empty">No messages yet.</li>'}</ul>`, '/admin/messages');
  }
  if (path === '/admin/checklist') return checklist();
  return null;
}
