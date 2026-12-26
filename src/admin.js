import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config, CATEGORIES, LANGS } from './config.js';
import { col, find, nextId, LIVE } from './db.js';
import { uploadImage } from './cloudinary.js';
import { fetchLeads } from './feeds.js';
import { esc, slugify, wordCount, safeUrl } from './util.js';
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

const shell = (title, body, nav = true) => html(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} – Admin</title><link rel="stylesheet" href="/style.css"></head><body class="admin"><main class="wrap">
${nav ? '<nav><a href="/admin">Headlines</a><a href="/admin/posts">Posts</a><a href="/admin/edit">New post</a><a href="/admin/messages">Messages</a><a href="/admin/checklist">AdSense checklist</a><a href="/en/">View site</a></nav>' : ''}
<h1>${esc(title)}</h1>${body}</main></body></html>`, 200, { 'cache-control': 'no-store' });

const login = (error = '') => shell('Sign in', `${error ? `<p class="notice">${esc(error)}</p>` : ''}
${config.adminPassword.length < 12 ? '<p class="notice">Set ADMIN_PASSWORD (12+ characters) in .env, then restart.</p>' : `
<form method="post" action="/admin/login" class="stack"><label>Password<input type="password" name="password" required autofocus></label><button>Sign in</button></form>`}`, false);

const hidden = (csrf) => `<input type="hidden" name="csrf" value="${csrf}">`;

async function queue(url, csrf) {
  const lang = LANGS.includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'en';
  const leads = await find('leads', { state: 'new', lang }, { seen_at: -1, id: 1 }, 90);
  return shell('Headlines to cover', `
<p>Private list of ideas, never shown to visitors. Open the source, check the facts, and write the story in your own words.</p>
<p>${LANGS.map((l) => `<a href="?lang=${l}">${l === lang ? `<strong>${l.toUpperCase()}</strong>` : l.toUpperCase()}</a>`).join(' · ')}</p>
<form method="post" action="/admin/fetch">${hidden(csrf)}<button>Fetch now</button></form>
${url.searchParams.has('added') ? `<p class="notice">${Number(url.searchParams.get('added'))} new headlines. ${Number(url.searchParams.get('failed'))} feeds failed.</p>` : ''}
<ul class="list">${leads.map((l) => `<li><span class="meta">${CATEGORIES[l.category].en} · ${esc(l.publisher)}</span>
<a href="${esc(l.link)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a>
<span class="actions"><a href="/admin/edit?lead=${l.id}">Write</a>
<form method="post" action="/admin/dismiss">${hidden(csrf)}<input type="hidden" name="id" value="${l.id}"><button class="plain">Dismiss</button></form></span></li>`).join('') || '<li>Nothing yet. Press “Fetch now”.</li>'}</ul>`);
}

const EMPTY = { id: '', lang: 'en', category: 'india', title: '', summary: '', body: '', image: '', image_alt: '', image_credit: '',
  sources: '', author: '', source_title: '', translation_of: '', status: 'draft' };

async function editor(post, csrf, errors = [], saved = false) {
  const p = { ...EMPTY, author: config.ownerName, ...post };
  const field = (name, label, extra = '') => `<label>${label}<input name="${name}" value="${esc(p[name])}" ${extra}></label>`;
  const select = (name, label, options) => `<label>${label}<select name="${name}">${options.map(([v, t]) =>
    `<option value="${v}"${String(p[name] ?? '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const originals = await find('posts', { translation_of: null, id: { $ne: Number(p.id) || 0 } }, { id: -1 }, 100);
  return shell(p.id ? 'Edit post' : 'New post', `
${errors.length ? `<div class="notice"><strong>Saved as draft, not published:</strong><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
${saved ? '<p class="notice">Saved.</p>' : ''}
${p.source_title ? `<p class="meta">Based on headline: ${esc(p.source_title)}${safeUrl(p.lead_link) ? ` · <a href="${esc(p.lead_link)}" target="_blank" rel="noopener noreferrer">Open the report</a>, then paste its address under Source links.` : ''}</p>` : ''}
<form method="post" action="/admin/save" enctype="multipart/form-data" class="stack">${hidden(csrf)}
<input type="hidden" name="id" value="${p.id}"><input type="hidden" name="source_title" value="${esc(p.source_title)}">
${select('lang', 'Language', [['en', 'English'], ['hi', 'हिंदी']])}
${select('category', 'Category', Object.entries(CATEGORIES).map(([k, c]) => [k, c.en]))}
${field('title', 'Headline (your own)', 'required maxlength="150"')}
${field('summary', 'Summary (1–2 sentences)', 'maxlength="300"')}
<label>Story (at least ${config.minWords} words. Blank line between paragraphs, ## subheading, - list, [text](https://link))<textarea name="body" rows="20">${esc(p.body)}</textarea></label>
<label>Source links (one per line)<textarea name="sources" rows="3">${esc(p.sources)}</textarea></label>
${field('author', 'Author name')}
${config.cloudinary ? '' : '<p class="notice">Image upload is off: set CLOUDINARY_URL.</p>'}
<label>Upload image (JPG, PNG or WebP, under 3 MB; only images you may use)<input type="file" name="upload" accept="image/jpeg,image/png,image/webp"></label>
${field('image', 'or image address')}${field('image_alt', 'Image description')}${field('image_credit', 'Image credit and licence')}
${select('translation_of', 'Translation of (optional)', [['', '—'], ...originals.map((o) => [o.id, `[${o.lang}] ${o.title}`])])}
<label class="check"><input type="checkbox" name="featured" value="1"${p.featured ? ' checked' : ''}> Lead story on the home page (the newest ticked story wins)</label>
<label class="check"><input type="checkbox" name="breaking" value="1"${p.breaking ? ' checked' : ''}> Breaking news: show in the top ticker for 24 hours</label>
<label class="check"><input type="checkbox" name="checked" value="1"> I wrote or rewrote this, checked it against the sources, and may use the image.</label>
<div class="actions"><button name="action" value="draft">${p.status === 'published' ? 'Unpublish to draft' : 'Save draft'}</button>
<button name="action" value="publish">${p.status === 'published' ? 'Update' : 'Publish'}</button>
${p.id ? '<button name="action" value="delete" class="plain">Delete</button>' : ''}</div></form>`);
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
    ['AdSense publisher ID set (after you apply)', !!config.adsense],
  ];
  return shell('AdSense checklist', `<ul class="list">${items.map(([t, ok]) => `<li>${ok ? '✅' : '⬜'} ${esc(t)}</li>`).join('')}</ul>
<p>Also by hand: add the site to Google Search Console and submit both sitemaps; in AdSense turn on the consent message under Privacy &amp; messaging; check that the pages in the footer describe you truthfully.</p>`);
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
      return redirect(`/admin?added=${added}&failed=${errors.length}`);
    }
    if (path === '/admin/dismiss') {
      await col('leads').updateOne({ id: Number(form.get('id')) }, { $set: { state: 'dismissed' } });
      return redirect('/admin');
    }
    return null;
  }
  if (path === '/admin') return queue(url, s.csrf);
  if (path === '/admin/edit') {
    const lead = url.searchParams.has('lead') && await col('leads').findOne({ id: Number(url.searchParams.get('lead')) });
    if (lead) return editor({ lang: lead.lang, category: lead.category, source_title: lead.title, lead_link: lead.link }, s.csrf);
    const post = url.searchParams.has('id') ? await col('posts').findOne({ id: Number(url.searchParams.get('id')) }) : {};
    return post ? editor(post, s.csrf, [], url.searchParams.has('saved')) : null;
  }
  if (path === '/admin/posts') {
    return shell('Posts', `<ul class="list">${(await find('posts', {}, { updated_at: -1 }, 200)).map((p) =>
      `<li><span class="meta">${p.status} · ${p.lang} · ${CATEGORIES[p.category].en}</span><a href="/admin/edit?id=${p.id}">${esc(p.title)}</a></li>`).join('') || '<li>No posts yet.</li>'}</ul>`);
  }
  if (path === '/admin/messages') {
    return shell('Messages', `<ul class="list">${(await find('messages', {}, { id: -1 }, 200)).map((m) =>
      `<li><span class="meta">${esc(m.name)} · ${esc(m.email)} · ${esc(m.sent_at.slice(0, 10))}</span>${esc(m.body)}</li>`).join('') || '<li>No messages.</li>'}</ul>`);
  }
  if (path === '/admin/checklist') return checklist();
  return null;
}
