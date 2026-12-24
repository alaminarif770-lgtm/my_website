// One copy of the whole database every day, stored in a PRIVATE R2 bucket.
// Needs FIREBASE_SERVICE_ACCOUNT (the key file's full text) and R2_BACKUP_BUCKET in Render > Environment.
import { gzipSync } from 'node:zlib';
import { SignJWT, importPKCS8 } from 'jose';
import { AwsClient } from 'aws4fetch';

const env = process.env;
let account = null;
try { account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || ''); } catch { /* not set */ }
const bucket = env.R2_BACKUP_BUCKET || '';
// The media bucket is public on the internet, so backups must never go there.
export const backupReady = !!(account?.private_key && bucket && bucket !== env.R2_BUCKET && env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);
export const state = { last: '', error: '' };

async function token() {
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore' })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(account.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('5m')
    .sign(await importPKCS8(account.private_key, 'RS256'));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!r.ok) throw new Error('Google did not accept the service account (' + r.status + ')');
  return (await r.json()).access_token;
}

async function readAll() {
  const base = `https://firestore.googleapis.com/v1/projects/${account.project_id}/databases/(default)/documents`;
  const headers = { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' };
  const ask = async (url, init) => {
    const r = await fetch(url, { headers, ...init });
    if (!r.ok) throw new Error('Database read failed (' + r.status + ')');
    return r.json();
  };
  const names = (await ask(base + ':listCollectionIds', { method: 'POST', body: '{"pageSize":100}' })).collectionIds || [];
  const out = {};
  for (const name of names) {
    out[name] = [];
    let page = '';
    do {
      const d = await ask(`${base}/${encodeURIComponent(name)}?pageSize=300${page ? '&pageToken=' + encodeURIComponent(page) : ''}`);
      out[name].push(...(d.documents || []));
      page = d.nextPageToken || '';
    } while (page);
  }
  return out;
}

// The last 7 daily copies are kept in the folder daily/. An older one is removed only after the new one is
// safely stored. If the new one holds less than half as many records as a copy that is due for removal
// (data lost or wiped), that older copy is kept too. Nothing in the shop or admin panel can delete a backup.
const FOLDER = 'daily/';
const KEEP = 7;
const NAME = /^daily\/backup-[\d-]+\.json\.gz$/;
const tag = (xml, name) => [...xml.matchAll(new RegExp(`<${name}>([^<]*)</${name}>`, 'g'))].map((m) => m[1]);
const client = () => new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: 's3', region: 'auto' });
const rootUrl = () => `${env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`}/${bucket}`;

// Every stored copy, newest first, with when it was saved, its size and how many records it holds.
export async function listBackups() {
  const r2 = client(), root = rootUrl();
  const list = await r2.fetch(`${root}?list-type=2&prefix=${encodeURIComponent(FOLDER)}`);
  if (!list.ok) throw new Error('Could not list the backups (' + list.status + ')');
  const out = [];
  for (const key of tag(await list.text(), 'Key').filter((k) => NAME.test(k)).sort().reverse()) {
    const h = await r2.fetch(`${root}/${key}`, { method: 'HEAD' });
    if (h.ok) out.push({ key, day: key.slice(13, 23), time: h.headers.get('last-modified') || '', size: Number(h.headers.get('content-length')) || 0, docs: Number(h.headers.get('x-amz-meta-docs')) || 0 });
  }
  return out;
}

async function removeOld(count) {
  const old = (await listBackups()).slice(KEEP);
  const biggest = old.reduce((a, b) => (b.docs > (a?.docs || 0) ? b : a), null);
  const saved = biggest && biggest.docs > count * 2 ? biggest.key : '';
  for (const o of old) {
    if (o.key === saved) continue;
    const del = await client().fetch(`${rootUrl()}/${o.key}`, { method: 'DELETE' });
    if (!del.ok) throw new Error('Could not remove an old backup (' + del.status + ')');
  }
  return saved;
}

export async function backupIfDue() {
  if (!backupReady) return;
  const day = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); // the date in Bangladesh
  if (state.last === day) return;
  try {
    const r2 = client();
    const key = `${FOLDER}backup-${day}.json.gz`;
    const url = `${rootUrl()}/${key}`;
    let head = await r2.fetch(url, { method: 'HEAD' });
    let warning = '';
    if (!head.ok) {
      const collections = await readAll();
      const count = Object.values(collections).reduce((t, l) => t + l.length, 0);
      if (!count) throw new Error('The database came back empty, so no old backup was removed');
      const data = gzipSync(JSON.stringify({ time: new Date().toISOString(), collections }));
      const put = await r2.fetch(url, { method: 'PUT', body: data, headers: { 'Content-Type': 'application/gzip', 'x-amz-meta-docs': String(count) } });
      if (!put.ok) throw new Error('Could not save to the backup bucket (' + put.status + ')');
      head = await r2.fetch(url, { method: 'HEAD' });
      if (!head.ok || Number(head.headers.get('content-length')) !== data.length) throw new Error('The new backup did not arrive complete, so no old one was removed');
      const saved = await removeOld(count);
      if (saved) warning = `The newest backup is much smaller than before. An older, bigger one (${saved}) was also kept.`;
    }
    state.last = day;
    state.error = warning;
  } catch (e) {
    state.error = e.message;
    console.error('backup', e.message);
  }
}
export function startBackups() {
  setTimeout(backupIfDue, 10000).unref();
  setInterval(backupIfDue, 3600000).unref();
}
