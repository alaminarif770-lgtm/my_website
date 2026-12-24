// Sign-in of this server to the database, with the service account from Render > Environment.
import { SignJWT, importPKCS8 } from 'jose';

export let account = null;
try { account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || ''); } catch { /* not set */ }

let cached = { at: 0, value: '' };
export async function token() {
  if (cached.value && Date.now() - cached.at < 45 * 60000) return cached.value;
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore' })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(account.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('5m')
    .sign(await importPKCS8(account.private_key, 'RS256'));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!r.ok) throw new Error('Google did not accept the service account (' + r.status + ')');
  cached = { at: Date.now(), value: (await r.json()).access_token };
  return cached.value;
}
