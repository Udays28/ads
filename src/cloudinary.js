import { createHash } from 'node:crypto';
import { config } from './config.js';

export function sign(params, secret) {
  const text = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return createHash('sha1').update(text + secret).digest('hex');
}

// Signed upload through Cloudinary's REST API. Returns the image's https address.
export async function uploadImage(buffer, type) {
  const { cloud, key, secret } = config.cloudinary;
  const params = { folder: 'newsbuddy', timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  form.set('file', new Blob([buffer], { type }), 'image');
  form.set('api_key', key);
  form.set('signature', sign(params, secret));
  for (const [k, v] of Object.entries(params)) form.set(k, String(v));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`,
    { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message || `HTTP ${res.status}`);
  return data.secure_url;
}
