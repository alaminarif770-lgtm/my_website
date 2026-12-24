// Kenakata server for Render. Secrets live only in Render > Environment, never in this repository.
import http from 'node:http';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { mediaReady, signUpload, listMedia, deleteMedia } from './media.js';

const PORT = process.env.PORT || 10000;
const PROJECT = process.env.FIREBASE_PROJECT_ID || '';
const ADMIN = (process.env.ADMIN_EMAIL || '').toLowerCase();
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

// Only a signed-in Firebase user whose email is ADMIN_EMAIL gets through.
async function isAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token || !PROJECT || !ADMIN) return false;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT, algorithms: ['RS256'] });
    return String(payload.email || '').toLowerCase() === ADMIN;
  } catch {
    return false;
  }
}

// Small JSON bodies only; files go straight from the browser to R2.
async function body(req) {
  let s = '';
  for await (const chunk of req) { s += chunk; if (s.length > 4000) return {}; }
  try { return JSON.parse(s) || {}; } catch { return {}; }
}

async function media(req, path) {
  if (!(await isAdmin(req))) return { code: 401, error: 'not admin' };
  if (!mediaReady) return { code: 503, error: 'Storage is not set up. Add the R2 variables in Render.' };
  if (req.method === 'POST' && path === '/media/sign') return signUpload(await body(req));
  if (req.method === 'GET' && path === '/media') return listMedia();
  if (req.method === 'DELETE' && path === '/media') return deleteMedia(new URL(req.url, 'http://x').searchParams.get('key') || '');
  return { code: 404, error: 'not found' };
}

http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  }
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const path = req.url.split('?')[0];
  const read = req.method === 'GET' || req.method === 'HEAD';
  if (read && (path === '/' || path === '/health')) return send(200, { ok: true, service: 'kenakata-server', media: mediaReady });
  if (read && path === '/admin/check') return (await isAdmin(req)) ? send(200, { ok: true }) : send(401, { ok: false, error: 'not admin' });
  if (path === '/media' || path === '/media/sign') {
    try {
      const { code, ...data } = await media(req, path);
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('media', e.message);
      return send(502, { ok: false, error: 'Could not reach the storage.' });
    }
  }
  send(404, { ok: false, error: 'not found' });
}).listen(PORT, () => console.log('listening on', PORT));
