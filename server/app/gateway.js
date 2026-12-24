// Our own payment gateway: the owner's phones send their bKash, Nagad and Rocket messages here, and an order
// is marked paid when its TrxID and amount agree with a real message. Everything is kept locked in the vault.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { get, patch, where } from './firestore.js';
import { read, write } from './vault.js';
import { parseSms } from './sms-parse.js';
import { news } from './notify.js';
import { fairTotal } from './pay.js';

const WALLETS = ['bKash', 'Nagad', 'Rocket'];
const PART = 1200;
const sha = (s) => createHash('sha256').update(s).digest('hex');
const text = (v, n) => String(v ?? '').trim().slice(0, n);
const month = (ms) => new Date(ms + 6 * 36e5).toISOString().slice(0, 7);

// one change at a time, so two messages arriving together cannot overwrite each other
let line = Promise.resolve();
const queued = (fn) => { const run = line.then(fn, fn); line = run.catch(() => {}); return run; };

const shopName = async () => text((await get('settings/site').catch(() => null))?.siteName, 60);
const devices = async () => structuredClone((await read('sms_devices')) || { list: [] });
const index = async () => structuredClone((await read('sms_index')) || { months: {} });
const partName = (m, n) => `sms_${m}_${n}`;
const readPart = async (m, n) => structuredClone((await read(partName(m, n))) || { list: [] });

/* ---------- the records ---------- */
// Calls fn for each stored part from the newest month back to `from`; fn returning true stops.
async function eachPart(from, fn) {
  const { months } = await index();
  for (const m of Object.keys(months).sort().reverse()) {
    if (m < from) break;
    for (let n = months[m]; n >= 1; n--) if (await fn(await readPart(m, n), m, n)) return;
  }
}
async function add(rec) {
  const idx = await index();
  const m = month(rec.at);
  let n = idx.months[m] || 1;
  let part = await readPart(m, n);
  if (part.list.length >= PART) { n++; part = { list: [] }; }
  part.list.push(rec);
  await write(partName(m, n), part);
  if (idx.months[m] !== n) { idx.months[m] = n; await write('sms_index', idx); }
}
async function change(id, fn) {
  let done = null;
  await eachPart('', async (part, m, n) => {
    const rec = part.list.find((r) => r.id === id);
    if (!rec) return false;
    await fn(rec);
    await write(partName(m, n), part);
    done = rec;
    return true;
  });
  return done;
}

/* ---------- matching an order ---------- */
async function markPaid(orderId, rec, how) {
  await patch('orders/' + orderId, { paymentStatus: 'paid', paidAmount: rec.amount, payVerified: how });
  await news('paid', `✅ ${rec.wallet} Tk ${rec.amount} matched with order ${orderId} (TrxID ${rec.trx})`).catch(() => {});
}
// Changes rec (state, orderId, note) and the order. Returns true when something changed.
async function match(rec, order) {
  if (rec.type !== 'in' || !['new', 'check'].includes(rec.state) || rec.orderId) return false;
  const found = order ? [order] : await where('orders', 'trxId', [rec.trx, rec.trx.toLowerCase()]);
  const o = found.find((x) => x.payment === 'online' && !['cancelled', 'returned'].includes(x.status) && String(x.trxId || '').toUpperCase() === rec.trx);
  if (!o) return false;
  rec.orderId = o.id;
  if (o.paymentStatus === 'paid') { rec.note = 'This order was already marked paid.'; rec.state = 'matched'; return true; }
  const total = Number(o.total) || 0;
  const fair = await fairTotal(o);
  if (rec.amount + 0.5 < total) {
    rec.state = 'short';
    rec.note = `Order total is Tk ${total}, only Tk ${rec.amount} came.`;
    await news('paid', `⚠️ Order ${o.id}: Tk ${total} needed but Tk ${rec.amount} came by ${rec.wallet} (TrxID ${rec.trx})`).catch(() => {});
  } else if (rec.state === 'check' || (fair !== null && total < fair - 1)) {
    if (rec.state !== 'check') rec.note = `Order total Tk ${total} is less than the shop's price Tk ${fair}.`;
    rec.state = 'check';
    await news('paid', `⚠️ Order ${o.id}: check the ${rec.wallet} payment before accepting it (TrxID ${rec.trx})`).catch(() => {});
  } else {
    rec.state = 'matched';
    await markPaid(o.id, rec, 'SMS');
  }
  return true;
}
// Messages that came before their order was placed are tried again for two days.
async function rematch(order) {
  const since = Date.now() - 48 * 36e5;
  await eachPart(month(since), async (part, m, n) => {
    let touched = false;
    for (const rec of part.list) {
      if (rec.at < since || (order && rec.trx !== String(order.trxId || '').toUpperCase())) continue;
      touched = (await match(rec, order)) || touched;
    }
    if (touched) await write(partName(m, n), part);
    return false;
  });
}
export const matchOrder = (orderId) => queued(async () => {
  const o = await get('orders/' + orderId);
  if (o?.payment === 'online' && o.trxId) await rematch({ ...o, id: orderId });
});

// not every order announces itself, so unmatched messages are looked at again every few minutes
export function startGateway() {
  setInterval(() => queued(() => rematch()).catch((e) => console.error('rematch', e.message)), 5 * 60000).unref();
}

/* ---------- what the phone calls ---------- */
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const pair = (body) => queued(async () => {
  const code = text(body.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const store = await devices();
  const d = store.list.find((x) => x.codeHash && x.codeHash === sha(code) && x.codeUntil > Date.now() && !x.disabled);
  if (code.length !== 8 || !d) return { code: 404, error: 'wrong or old code' };
  d.secret = randomBytes(32).toString('hex');
  delete d.codeHash; delete d.codeUntil;
  d.model = text(body.model, 60);
  d.lastSeen = Date.now();
  await write('sms_devices', store);
  return { code: 200, shop: await shopName(), deviceId: d.id, secret: d.secret, name: d.name, wallets: d.wallets, serverTime: Date.now() };
});

// The request is signed with the secret only this phone and the server know.
async function who(headers, raw) {
  const time = Number(headers['x-time']);
  const store = await devices();
  const d = store.list.find((x) => x.id === headers['x-device'] && x.secret);
  if (!d) return { code: 401, error: 'this phone is not activated' };
  if (d.disabled) return { code: 403, error: 'this phone is switched off in the admin panel' };
  const want = createHmac('sha256', d.secret).update(`${headers['x-time']}\n`).update(raw).digest();
  const got = Buffer.from(String(headers['x-sign'] || ''), 'hex');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return { code: 401, error: 'bad signature' };
  if (!(Math.abs(Date.now() - time) < 10 * 60000)) return { code: 409, error: 'phone clock differs', serverTime: Date.now() };
  return { d, store };
}

async function take(d, m) {
  const p = parseSms(m.from, m.body);
  if (!p || !d.wallets.includes(p.wallet)) return 'ignored';
  const at = Number(m.time) > 0 && Number(m.time) <= Date.now() + 10 * 60000 ? Number(m.time) : Date.now();
  if (at < Date.now() - 7 * 864e5) return 'ignored';
  const id = `${p.wallet}-${p.trx}`;
  let seen = false;
  await eachPart(month(at - 40 * 864e5), (part) => (seen = part.list.some((r) => r.id === id)));
  if (seen) return 'duplicate';
  const rec = { id, ...p, at, got: Date.now(), device: d.id, deviceName: d.name, state: 'new', orderId: '', note: '', sms: text(m.body, 300) };
  // a made-up message cannot know the wallet's real balance
  const last = d.balance?.[p.wallet];
  if (p.type === 'in' && p.balance !== null && last && at >= last.at && Math.abs(last.value + p.amount - p.balance) > 1) {
    rec.state = 'check';
    rec.note = `The balance does not follow: expected Tk ${Math.round((last.value + p.amount) * 100) / 100}, the message says Tk ${p.balance}.`;
  }
  if (p.balance !== null && (!last || at >= last.at)) d.balance = { ...d.balance, [p.wallet]: { value: p.balance, at } };
  await match(rec).catch((e) => console.error('match', e.message)); // tried again later if the database is busy
  await add(rec);
  return 'saved';
}

export const push = (headers, raw) => queued(async () => {
  const { d, store, ...refused } = await who(headers, raw);
  if (!d) return refused;
  let list;
  try { list = JSON.parse(raw).messages; } catch { list = null; }
  if (!Array.isArray(list) || list.length > 50) return { code: 400, error: 'bad request' };
  const results = [];
  for (const m of [...list].sort((a, b) => a.time - b.time)) results.push(await take(d, m || {}));
  d.lastSeen = Date.now();
  await write('sms_devices', store);
  return { code: 200, results };
});

let rematched = 0;
export const ping = (headers, raw) => queued(async () => {
  const { d, store, ...refused } = await who(headers, raw);
  if (!d) return refused;
  if (!(Date.now() - d.lastSeen < 4 * 60000)) {
    d.lastSeen = Date.now();
    await write('sms_devices', store);
  }
  if (Date.now() - rematched > 2 * 60000) { rematched = Date.now(); await rematch().catch((e) => console.error('rematch', e.message)); }
  const recent = [];
  await eachPart(month(Date.now() - 40 * 864e5), (part) => {
    recent.push(...part.list.filter((r) => r.device === d.id && r.type === 'in').reverse());
    return recent.length >= 30;
  });
  return { code: 200, shop: await shopName(), name: d.name, wallets: d.wallets, serverTime: Date.now(),
    recent: recent.sort((a, b) => b.at - a.at).slice(0, 30).map(({ wallet, amount, trx, from, at, state, orderId }) => ({ wallet, amount, trx, from, at, state, orderId })) };
});

/* ---------- what the admin panel calls ---------- */
const newCode = () => Array.from({ length: 8 }, () => CODE[randomInt(CODE.length)]).join('');
const shown = (d) => ({ id: d.id, name: d.name, wallets: d.wallets, numbers: d.numbers || '', model: d.model || '', lastSeen: d.lastSeen || 0, disabled: !!d.disabled, active: !!d.secret, balance: d.balance || {} });

export async function admin(method, path, body, query) {
  if (method === 'GET' && path === '/gateway/devices') return { code: 200, devices: (await devices()).list.map(shown) };
  if (method === 'GET' && path === '/gateway/tx') {
    await queued(() => rematch()).catch((e) => console.error('rematch', e.message));
    const days = Number(query.get('days')) || 0;
    const since = days ? Date.now() - days * 864e5 : 0;
    const list = [];
    await eachPart(since ? month(since) : '', (part) => { list.push(...part.list.filter((r) => r.at >= since)); return list.length >= 5000; });
    return { code: 200, list: list.sort((a, b) => b.at - a.at) };
  }
  if (method !== 'POST') return { code: 404, error: 'not found' };
  if (path === '/gateway/device') return queued(async () => {
    const store = await devices();
    let d = store.list.find((x) => x.id === body.id);
    const action = body.action || 'add';
    if (action === 'add') {
      const wallets = WALLETS.filter((w) => (body.wallets || []).includes(w));
      if (!text(body.name, 40) || !wallets.length) return { code: 400, error: 'Give the phone a name and pick at least one wallet.' };
      if (store.list.length >= 20) return { code: 400, error: 'Too many phones. Remove one first.' };
      d = { id: randomBytes(6).toString('hex'), name: text(body.name, 40), numbers: text(body.numbers, 100), wallets };
      store.list.push(d);
    }
    if (!d) return { code: 404, error: 'no such phone' };
    let code = '';
    if (action === 'add' || action === 'code') { code = newCode(); d.codeHash = sha(code); d.codeUntil = Date.now() + 30 * 60000; }
    else if (action === 'off') d.disabled = true;
    else if (action === 'on') d.disabled = false;
    else if (action === 'remove') store.list = store.list.filter((x) => x !== d);
    else return { code: 400, error: 'unknown action' };
    await write('sms_devices', store);
    return { code: 200, activation: code, devices: store.list.map(shown) };
  });
  if (path === '/gateway/tx/mark') return queued(async () => {
    const orderId = text(body.orderId, 30);
    if (body.action === 'link') {
      if (!/^[\w-]{4,30}$/.test(orderId)) return { code: 400, error: 'Write the order number.' };
      const o = await get('orders/' + orderId);
      if (!o) return { code: 404, error: 'No order with that number.' };
      let taken = false;
      const rec = await change(String(body.id), async (r) => {
        if (r.type !== 'in' || r.state === 'matched') { taken = true; return; }
        await markPaid(orderId, r, 'Owner');
        Object.assign(r, { state: 'matched', orderId, note: 'Accepted by the owner.' });
      });
      return taken ? { code: 400, error: 'This payment is already used.' } : rec ? { code: 200, record: rec } : { code: 404, error: 'no such payment' };
    }
    if (body.action === 'ignore') {
      const rec = await change(String(body.id), (r) => { if (r.state !== 'matched') r.state = 'ignored'; });
      return rec ? { code: 200, record: rec } : { code: 404, error: 'no such payment' };
    }
    return { code: 400, error: 'unknown action' };
  });
  return { code: 404, error: 'not found' };
}
