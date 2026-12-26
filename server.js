import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { config } from './src/config.js';
import { connect } from './src/db.js';
import { fetchLeads } from './src/feeds.js';
import { publicRoute, contact, notFound } from './src/public.js';
import { adminRoute } from './src/admin.js';

const TYPES = { css: 'text/css', js: 'text/javascript; charset=utf-8', png: 'image/png' };

async function file(path) {
  try {
    return new Response(await readFile(path), {
      headers: { 'content-type': TYPES[path.split('.').pop()], 'cache-control': 'public, max-age=3600' },
    });
  } catch {
    return null;
  }
}

async function readForm(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 4e6) return null;
    chunks.push(c);
  }
  return new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type'] || '' } })
    .formData().catch(() => new FormData());
}

async function handle(req) {
  const url = new URL(`http://local${req.url.startsWith('/') ? req.url : '/'}`);
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  if (method !== 'GET' && method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const form = method === 'POST' ? await readForm(req) : null;
  if (method === 'POST' && !form) return new Response('Too large', { status: 413 });

  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
    const request = { method, headers: new Headers({ cookie: req.headers.cookie || '' }) };
    return (await adminRoute(request, url, form)) || notFound();
  }
  const lang = url.pathname.startsWith('/hi') ? 'hi' : 'en';
  if (method === 'POST') return /^\/(en|hi)\/contact$/.test(url.pathname) ? contact(lang, form) : notFound(lang);
  if (['/style.css', '/site.js', '/admin.css', '/admin.js', '/logo.png', '/icon.png'].includes(url.pathname)) return file(`public${url.pathname}`);
  return (await publicRoute(url)) || notFound(lang);
}

export const server = createServer(async (req, res) => {
  try {
    const out = await handle(req);
    const headers = Object.fromEntries(out.headers);
    headers['x-content-type-options'] = 'nosniff';
    headers['referrer-policy'] = 'strict-origin-when-cross-origin';
    headers['x-frame-options'] = 'SAMEORIGIN';
    res.writeHead(out.status, headers);
    res.end(req.method === 'HEAD' ? undefined : Buffer.from(await out.arrayBuffer()));
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end('Something went wrong');
  }
});

try {
  await connect();
} catch (e) {
  console.error(`Could not connect to MongoDB: ${e.message.replace(/\/\/[^@\s]+@/g, '//***@')}`);
  process.exit(1);
}

server.listen(config.port, () => {
  console.log(`${config.siteName} running at ${config.siteUrl} (port ${config.port})`);
  if (process.env.NO_FETCH) return;
  const tick = () => fetchLeads().then((r) => console.log(`Headlines: ${r.added} new, ${r.errors.length} feeds failed`))
    .catch((e) => console.error('Headline fetch failed:', e.message));
  tick();
  setInterval(tick, config.fetchMinutes * 60e3).unref();
});
