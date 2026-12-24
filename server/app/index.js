// Kenakata server for Render. Secrets live only in Render > Environment, never in this repository.
import http from 'node:http';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { startCache } from './cache.js';

const PORT = process.env.PORT || 10000;
const PROJECT = process.env.FIREBASE_PROJECT_ID || '';
const ADMIN = (process.env.ADMIN_EMAIL || '').toLowerCase();
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

// The Firebase web key is public (it is also in js/config.js).
const API_KEY = process.env.FIREBASE_API_KEY || 'AIzaSyC6hb39V-USPWEHNmW5Euo6XxTE53QcxoI';
const cache = PROJECT ? startCache({ projectId: PROJECT, apiKey: API_KEY }).start() : null;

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

http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const path = req.url.split('?')[0];
  const read = req.method === 'GET' || req.method === 'HEAD';
  if (read && (path === '/' || path === '/health')) return send(200, { ok: true, service: 'kenakata-server' });
  if (read && path === '/admin/check') return (await isAdmin(req)) ? send(200, { ok: true }) : send(401, { ok: false, error: 'not admin' });
  if (read && path === '/catalog') {
    const c = cache && cache.get();
    if (!c) return send(503, { ok: false, error: 'cache not ready' });
    const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', ETag: c.etag, Vary: 'Origin, Accept-Encoding' };
    if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, head); return res.end(); }
    const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, zip ? { ...head, 'Content-Encoding': 'gzip' } : head);
    return res.end(zip ? c.gzip : c.json);
  }
  send(404, { ok: false, error: 'not found' });
}).listen(PORT, () => console.log('listening on', PORT));
