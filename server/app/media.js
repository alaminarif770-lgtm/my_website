// Cloudflare R2 media. The keys stay here; the browser only gets a short-lived upload address for one file.
import { randomBytes } from 'node:crypto';
import { AwsClient } from 'aws4fetch';

const env = process.env;
const BUCKET = env.R2_BUCKET || '';
const PUBLIC = (env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
const ENDPOINT = env.R2_ENDPOINT || `https://${(env.R2_ACCOUNT_ID || '').trim()}.r2.cloudflarestorage.com`; // R2_ENDPOINT is for tests only
export const mediaReady = Boolean((env.R2_ACCOUNT_ID || env.R2_ENDPOINT) && BUCKET && PUBLIC && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);

const TYPES = {
  'image/jpeg': ['images', 'jpg', 10], 'image/png': ['images', 'png', 10], 'image/webp': ['images', 'webp', 10], 'image/gif': ['images', 'gif', 10],
  'video/mp4': ['videos', 'mp4', 100], 'video/webm': ['videos', 'webm', 100]
};
const KEY = /^(images|videos)\/[a-z0-9-]+\.[a-z0-9]+$/;
const client = mediaReady ? new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID.trim(), secretAccessKey: env.R2_SECRET_ACCESS_KEY.trim(), service: 's3', region: 'auto' }) : null;
const base = `${ENDPOINT}/${BUCKET}`;

export async function signUpload({ name, type, size } = {}) {
  const t = TYPES[type];
  if (!t) return { code: 400, error: 'Only JPG, PNG, WEBP, GIF, MP4 and WEBM files are allowed.' };
  const [folder, ext, mb] = t;
  if (!Number.isInteger(size) || size <= 0 || size > mb * 1024 * 1024) return { code: 400, error: `This file is too big. The limit is ${mb} MB.` };
  const slug = String(name || '').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'file';
  const key = `${folder}/${Date.now().toString(36)}-${randomBytes(4).toString('hex')}-${slug}.${ext}`;
  const headers = { 'content-type': type, 'content-length': String(size) };
  // Type and size are part of the signature, so the address works for exactly this file, for 10 minutes.
  const signed = await client.sign(`${base}/${key}?X-Amz-Expires=600`, { method: 'PUT', headers, aws: { signQuery: true, allHeaders: true } });
  return { code: 200, url: signed.url, key, publicUrl: `${PUBLIC}/${key}` };
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const tag = (xml, name) => unxml((xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)) || [])[1] || '');

export async function listMedia() {
  const files = [];
  let next = '';
  for (let page = 0; page < 10; page++) {
    const r = await client.fetch(`${base}?list-type=2${next ? `&continuation-token=${encodeURIComponent(next)}` : ''}`);
    if (!r.ok) return { code: 502, error: `Storage answered ${r.status}. Check the R2 keys in Render.` };
    const xml = await r.text();
    for (const [, item] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = tag(item, 'Key');
      files.push({ key, size: Number(tag(item, 'Size')) || 0, at: Date.parse(tag(item, 'LastModified')) || 0, url: `${PUBLIC}/${encodeURI(key)}` });
    }
    next = tag(xml, 'IsTruncated') === 'true' ? tag(xml, 'NextContinuationToken') : '';
    if (!next) break;
  }
  return { code: 200, files: files.sort((a, b) => b.at - a.at) };
}

export async function deleteMedia(key) {
  if (!KEY.test(key)) return { code: 400, error: 'This file cannot be deleted from here.' };
  const r = await client.fetch(`${base}/${key}`, { method: 'DELETE' });
  return r.ok ? { code: 200 } : { code: 502, error: `Storage answered ${r.status}.` };
}
