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

export async function backupIfDue() {
  if (!backupReady) return;
  const day = new Date().toISOString().slice(0, 10);
  if (state.last === day) return;
  try {
    const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: 's3', region: 'auto' });
    const url = `${env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`}/${bucket}/backup-${day}.json.gz`;
    const head = await r2.fetch(url, { method: 'HEAD' });
    if (!head.ok) {
      const data = gzipSync(JSON.stringify({ time: new Date().toISOString(), collections: await readAll() }));
      const put = await r2.fetch(url, { method: 'PUT', body: data, headers: { 'Content-Type': 'application/gzip' } });
      if (!put.ok) throw new Error('Could not save to the backup bucket (' + put.status + ')');
    }
    state.last = day;
    state.error = '';
  } catch (e) {
    state.error = e.message;
    console.error('backup', e.message);
  }
}
export function startBackups() {
  setTimeout(backupIfDue, 10000).unref();
  setInterval(backupIfDue, 3600000).unref();
}
