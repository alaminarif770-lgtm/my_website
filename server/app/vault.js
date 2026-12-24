// The shop owner's own secrets (Telegram, SMS, courier). Typed in the admin panel, kept in the database
// only as locked (AES-256-GCM) text. The key stays on this server, so reading the database gives nothing.
import { hkdfSync, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { account, token } from './google.js';

export const vaultReady = !!account?.private_key;
const key = () => Buffer.from(hkdfSync('sha256', process.env.SECRETS_KEY || account.private_key, 'shop-vault', 'v1', 32));

export function lock(name, value) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  c.setAAD(Buffer.from(name));
  const body = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function unlock(name, text) {
  const b = Buffer.from(text, 'base64'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAAD(Buffer.from(name));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
}

const cache = new Map();
async function ask(name, init = {}) {
  const url = `https://firestore.googleapis.com/v1/projects/${account.project_id}/databases/(default)/documents/vault/${name}`;
  return fetch(url, { ...init, headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000) });
}
export async function read(name) {
  if (!vaultReady) return null;
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < 60000) return hit.value;
  const r = await ask(name);
  if (!r.ok && r.status !== 404) throw new Error('Database read failed (' + r.status + ')');
  let value = null;
  if (r.ok) {
    try { value = unlock(name, (await r.json()).fields.data.stringValue); } catch { value = null; } // changed key or tampered: treat as not set
  }
  cache.set(name, { at: Date.now(), value });
  return value;
}
export async function write(name, value) {
  const r = await ask(name, { method: 'PATCH', body: JSON.stringify({ fields: { data: { stringValue: lock(name, value) } } }) });
  if (!r.ok) throw new Error('Database write failed (' + r.status + ')');
  cache.set(name, { at: Date.now(), value });
}
export async function remove(name) {
  const r = await ask(name, { method: 'DELETE' });
  if (!r.ok && r.status !== 404) throw new Error('Database delete failed (' + r.status + ')');
  cache.delete(name);
}
