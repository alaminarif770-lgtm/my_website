// "All couriers" check: asks a fraud-check company how often this phone number really received its parcels.
// The company, its address and the owner's key are set in the admin panel; the key is locked in the vault.
import { vaultReady, read, write } from './vault.js';

export const PROVIDERS = {
  bdcourier: { url: 'https://api.bdcourier.com/courier-check', head: (k) => ({ Authorization: 'Bearer ' + k }), body: (phone) => ({ phone }) },
  fraudbd: { url: 'https://fraudbd.com/api/check-courier-info', head: (k) => ({ api_key: k }), body: (phone) => ({ phone_number: phone }) },
  other: { url: '', head: (k) => ({ Authorization: 'Bearer ' + k }), body: (phone) => ({ phone }) }
};
const bad = (error, code = 400) => ({ code, error });
const s = (v, n = 300) => String(v ?? '').trim().slice(0, n);

export function goodUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !x.username && x.hostname.includes('.') && !/^[\d.]+$|^\[|(^|\.)(localhost|local|internal)\.?$/i.test(x.hostname);
  } catch { return false; }
}

// Each order's result is kept (locked, server only, so a buyer cannot fake it): one order costs one search.
const cache = new Map(); // phone -> result, for a second order from the same number

export async function saveFraud(b) {
  const provider = Object.hasOwn(PROVIDERS, b.provider) ? b.provider : 'other';
  const url = s(b.url) || PROVIDERS[provider].url;
  if (!goodUrl(url)) return bad('The address must start with https://');
  const old = await read('fraud');
  // the saved key is only reused for the same address, so it can never be sent somewhere new
  const apiKey = s(b.apiKey, 2000) || (old && old.url === url ? old.apiKey : '');
  if (!apiKey) return bad('Write the API key.');
  await write('fraud', { provider, url, apiKey });
  cache.clear();
  return { code: 200 };
}

const num = (...v) => { for (const x of v) if (x !== undefined && x !== null && x !== '' && Number.isFinite(Number(x))) return Number(x); return null; };
function counts(x) {
  if (!x || typeof x !== 'object') return null;
  const ok = num(x.success_parcel, x.success, x.total_success);
  const no = num(x.cancelled_parcel, x.cancel, x.total_cancel);
  const total = num(x.total_parcel, x.total, x.total_deliveries);
  return total === null || ok === null ? null : { total, ok, bad: no ?? Math.max(0, total - ok) };
}
// Reads the answer shapes of BD Courier and FraudBD. Anything else is reported as unreadable, never guessed.
export function parse(j) {
  const data = j?.data || j?.courierData || j || {};
  const list = data.Summaries || data;
  const couriers = [];
  for (const [name, v] of Object.entries(list)) {
    if (['summary', 'totalSummary', 'aggregate', 'Summaries'].includes(name)) continue;
    const n = counts(v);
    if (n && n.total > 0) couriers.push({ name: s(v.name || name, 30), ...n });
  }
  let all = counts(data.summary || data.totalSummary || data.aggregate);
  if (!all && couriers.length) all = couriers.reduce((t, x) => ({ total: t.total + x.total, ok: t.ok + x.ok, bad: t.bad + x.bad }), { total: 0, ok: 0, bad: 0 });
  if (!all) return null;
  const reports = Array.isArray(j?.reports) ? j.reports.length : Array.isArray(data.reports) ? data.reports.length : 0;
  return { ...all, rate: all.total ? Math.round((all.ok / all.total) * 100) : null, couriers: couriers.slice(0, 10), reports };
}

// peek: only show what is already saved, never spend a search
export async function checkPhone(raw, fresh, orderId, peek) {
  const k = vaultReady ? await read('fraud') : null;
  if (!k) return { code: 200, set: false };
  const phone = String(raw || '').replace(/\D/g, '').replace(/^88/, '');
  if (!/^01\d{9}$/.test(phone)) return bad('This is not a Bangladeshi mobile number.');
  const id = s(orderId, 60).replace(/[^\w-]/g, '');
  const kept = id && !fresh ? await read('fraudres_' + id).catch(() => null) : null;
  if (kept && kept.phone === phone) return { code: 200, set: true, ...kept.value, at: kept.at };
  const keep = async (value, at) => {
    if (id) await write('fraudres_' + id, { phone, value, at }).catch((e) => console.error('fraud save', e.message));
    return { code: 200, set: true, ...value, at };
  };
  if (peek) return { code: 200, set: true, none: true };
  const hit = cache.get(phone);
  if (hit && !fresh && Date.now() - hit.at < 6 * 3600000) return keep(hit.value, hit.at);
  const p = PROVIDERS[k.provider] || PROVIDERS.other;
  const r = await fetch(k.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...p.head(k.apiKey) }, body: JSON.stringify(p.body(phone)) });
  const j = await r.json().catch(() => null);
  if (!r.ok || j?.status === false || j?.status === 'error' || j?.success === false) {
    return bad(r.status === 401 || r.status === 403 ? 'The fraud check service refused the key.' : r.status === 429 ? 'The fraud check limit is used up. Try later.' : s(j?.message, 200) || 'The fraud check service did not answer (' + r.status + ')', 502);
  }
  const value = parse(j);
  if (!value) return bad('The service answered in a form this shop cannot read. Send its API document to your developer.', 502);
  if (cache.size > 500) cache.clear();
  const at = Date.now();
  cache.set(phone, { at, value });
  return keep(value, at);
}
