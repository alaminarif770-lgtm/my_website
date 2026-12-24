// Kenakata server for Render. Secrets live only in Render > Environment, never in this repository.
import http from 'node:http';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { mediaReady, signUpload, listMedia, deleteMedia } from './media.js';
import { telegramCreds, smsUrl, allow, orderText, telegram, sms, news, adminLink } from './notify.js';
import { get } from './firestore.js';
import { connect } from './connect.js';
import { trackOrder } from './public.js';
import * as gateway from './gateway.js';
import { startPayment, paymentBack } from './pay.js';
import { syncCouriers, startTracking } from './track.js';
import { backupReady, startBackups, listBackups, state as backup } from './backup.js';

const PORT = process.env.PORT || 10000;
const PROJECT = process.env.FIREBASE_PROJECT_ID || '';
const ADMIN = (process.env.ADMIN_EMAIL || '').toLowerCase();
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

// Staff emails (comma separated in Render) may upload pictures and send SMS, but not delete files.
const STAFF = (process.env.STAFF_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);

// Only a signed-in Firebase user whose email is ADMIN_EMAIL gets through (or STAFF_EMAILS when staff is true).
async function isAdmin(req, staff = false) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token || !PROJECT || !ADMIN) return false;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT, algorithms: ['RS256'] });
    const email = String(payload.email || '').toLowerCase();
    return email === ADMIN || (staff && STAFF.includes(email));
  } catch {
    return false;
  }
}

// Small JSON bodies only; files go straight from the browser to R2.
async function body(req, max = 4000) {
  let s = '';
  for await (const chunk of req) { s += chunk; if (s.length > max) return {}; }
  try { return JSON.parse(s) || {}; } catch { return {}; }
}

// New orders come from customers who are not signed in, so this is limited by shop address and by speed.
async function alerts(req, path) {
  if (path === '/sms') {
    if (!(await isAdmin(req, true))) return { code: 401, error: 'not admin' };
    return allow('sms', 30) ? sms(await body(req)) : { code: 429, error: 'too many messages, wait a minute' };
  }
  if (path === '/notify/test') return (await isAdmin(req)) ? telegram('Test from your shop admin ✅') : { code: 401, error: 'not admin' };
  if (!ORIGINS.includes(req.headers.origin)) return { code: 403, error: 'not allowed' };
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  if (!allow('ip ' + ip, 4) || !allow('orders', 30)) return { code: 429, error: 'too many' };
  const data = await body(req, 20000);
  if (path === '/notify/message') {
    if (!data.text) return { code: 400, error: 'no message' };
    const s = (v, n) => String(v || '').slice(0, n);
    return news('message', `✉️ New message\nName: ${s(data.name, 80)}\nPhone: ${s(data.phone, 20)}\n${s(data.text, 800)}`);
  }
  if (path === '/notify/cancel') {
    // only said when the database really shows a cancellation just now
    if (!/^[\w-]{4,30}$/.test(data.orderId || '')) return { code: 400, error: 'no order' };
    const o = await get('orders/' + data.orderId);
    if (!o || o.status !== 'cancelled' || !(Date.now() - o.cancelledAt < 600000)) return { code: 400, error: 'not cancelled' };
    return news('cancel', `❌ Cancelled by the customer: order ${data.orderId}\n${o.name || ''} · ${o.phone || ''}\nTotal: Tk ${Number(o.total) || 0}`
      + (o.paymentStatus === 'paid' ? `\n💸 REFUND DUE: Tk ${Number(o.paidAmount || o.total) || 0} to ${o.payFrom || 'the payer'} (TrxID ${o.trxId || '-'})` : ''));
  }
  if (!data.orderId) return { code: 400, error: 'no order' };
  // the money may have come before the order was placed
  if (/^[\w-]{4,30}$/.test(data.orderId)) gateway.matchOrder(data.orderId).catch((e) => console.error('match', e.message));
  return telegram(orderText({ ...data, link: adminLink(req.headers.origin, data.page, data.orderId) }));
}

async function media(req, path) {
  if (!(await isAdmin(req, req.method !== 'DELETE'))) return { code: 401, error: 'not admin' };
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
  if (read && (path === '/' || path === '/health')) return send(200, { ok: true, service: 'kenakata-server', media: mediaReady, telegram: !!(await telegramCreds()), sms: !!(await smsUrl()), backup: backupReady, lastBackup: backup.last, backupError: backup.error });
  if (read && path === '/admin/check') return (await isAdmin(req)) ? send(200, { ok: true }) : send(401, { ok: false, error: 'not admin' });
  if (read && path === '/backups') {
    if (!(await isAdmin(req))) return send(401, { ok: false, error: 'not admin' });
    if (!backupReady) return send(200, { ok: true, ready: false, list: [], error: '' });
    try {
      return send(200, { ok: true, ready: true, list: await listBackups(), error: backup.error });
    } catch (e) {
      console.error('backups', e.message);
      return send(502, { ok: false, error: 'Could not reach the backup storage.' });
    }
  }
  if (path === '/config' || path.startsWith('/config/') || /^\/courier\/(steadfast|pathao|redx|redx\/areas)$/.test(path) || path === '/fraud/check') {
    if (!(await isAdmin(req))) return send(401, { ok: false, error: 'not admin' });
    try {
      const { code, ...data } = await connect(req.method, path, req.method === 'POST' ? await body(req) : {});
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('connect', e.message);
      return send(502, { ok: false, error: 'Could not reach the service. Try again.' });
    }
  }
  // the payment phones: no browser, so no origin; each request is signed by the phone
  const phone = req.method === 'POST' && /^\/sms-app\/(pair|push|ping)$/.exec(path);
  if (phone) {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
    const pairing = phone[1] === 'pair';
    if (!allow(phone[1] + ' ' + ip, pairing ? 5 : 60) || !allow('phone ' + phone[1], pairing ? 20 : 300)) return send(429, { ok: false, error: 'too many' });
    try {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 60000) return send(413, { ok: false, error: 'too big' }); }
      let data = {};
      if (pairing) { try { data = JSON.parse(raw) || {}; } catch { data = {}; } }
      const { code, ...out } = pairing ? await gateway.pair(data) : await gateway[phone[1]](req.headers, raw);
      return send(code, { ok: code === 200, ...out });
    } catch (e) {
      console.error('sms-app', e.message);
      return send(502, { ok: false, error: 'Try again.' });
    }
  }
  if (path.startsWith('/gateway/')) {
    if (!(await isAdmin(req))) return send(401, { ok: false, error: 'not admin' });
    try {
      const { code, ...data } = await gateway.admin(req.method, path, req.method === 'POST' ? await body(req) : {}, new URL(req.url, 'http://x').searchParams);
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('gateway', e.message);
      return send(502, { ok: false, error: 'Could not reach the database. Try again.' });
    }
  }
  if (req.method === 'POST' && path === '/track') {
    if (!ORIGINS.includes(origin)) return send(403, { ok: false, error: 'not allowed' });
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
    if (!allow('track ' + ip, 8) || !allow('track', 60)) return send(429, { ok: false, error: 'Too many tries. Wait a minute.' });
    try {
      const { code, ...data } = await trackOrder(await body(req));
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('track', e.message);
      return send(502, { ok: false, error: 'Could not check the order. Try again.' });
    }
  }
  if (req.method === 'POST' && path === '/pay/start') {
    if (!ORIGINS.includes(origin)) return send(403, { ok: false, error: 'not allowed' });
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
    if (!allow('pay ' + ip, 6) || !allow('pay', 60)) return send(429, { ok: false, error: 'too many' });
    try {
      const self = (process.env.RENDER_EXTERNAL_URL || 'https://' + req.headers.host).replace(/\/+$/, '');
      const { code, ...data } = await startPayment(await body(req), self, ORIGINS);
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('pay', e.message);
      return send(502, { ok: false, error: 'Could not start the payment.' });
    }
  }
  // SSLCommerz sends the customer (and its own notice) here as a form, not as JSON
  const back = req.method === 'POST' && /^\/pay\/(success|fail|cancel|ipn)$/.exec(path);
  if (back) {
    try {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 20000) break; }
      const to = await paymentBack(back[1], new URLSearchParams(raw));
      if (to) { res.writeHead(303, { Location: to }); return res.end(); }
      return send(200, { ok: true });
    } catch (e) {
      console.error('pay', e.message);
      return send(502, { ok: false, error: 'Could not confirm the payment.' });
    }
  }
  if (req.method === 'POST' && path === '/courier/sync') {
    if (!(await isAdmin(req))) return send(401, { ok: false, error: 'not admin' });
    try {
      const { code, ...data } = await syncCouriers();
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('courier', e.message);
      return send(502, { ok: false, error: 'Could not check the courier.' });
    }
  }
  if (path === '/media' || path === '/media/sign') {
    try {
      const { code, ...data } = await media(req, path);
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('media', e.message);
      return send(502, { ok: false, error: 'Could not reach the storage.' });
    }
  }
  if (req.method === 'POST' && (path === '/sms' || path === '/notify/order' || path === '/notify/test' || path === '/notify/cancel' || path === '/notify/message')) {
    try {
      const { code, ...data } = await alerts(req, path);
      return send(code, { ok: code === 200, ...data });
    } catch (e) {
      console.error('alerts', e.message);
      return send(502, { ok: false, error: 'Could not send.' });
    }
  }
  send(404, { ok: false, error: 'not found' });
}).listen(PORT, () => console.log('listening on', PORT));
startBackups();
startTracking();
if (gateway) gateway.startGateway();
