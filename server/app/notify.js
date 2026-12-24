import { get } from './firestore.js';
// Telegram order alerts and SMS. The owner's settings from the admin panel come first;
// values the developer put in Render > Environment are used when the panel has none.
import { read } from './vault.js';

const env = process.env;
// A send address with {phone} and {msg} in it. Addresses inside the server's own network are refused.
export function goodSmsUrl(u) {
  if (!/^https:\/\//.test(u || '') || !u.includes('{phone}') || !u.includes('{msg}')) return false;
  try {
    const h = new URL(u.replace('{phone}', '0').replace('{msg}', 'x')).hostname;
    return h.includes('.') && !/^[\d.]+$|^\[|(^|\.)(localhost|local|internal)$/i.test(h);
  } catch { return false; }
}
export async function telegramCreds() {
  const own = await read('telegram').catch(() => null);
  if (own) return own;
  return env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID ? { token: env.TELEGRAM_BOT_TOKEN, chat: env.TELEGRAM_CHAT_ID } : null;
}
export async function smsUrl() {
  const own = await read('sms').catch(() => null);
  const u = own?.url || env.SMS_URL || '';
  return goodSmsUrl(u) ? u : '';
}

const hits = new Map();
export function allow(key, max, ms = 60000) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(key) || []).filter((t) => now - t < ms);
  if (list.length >= max) return false;
  list.push(now);
  hits.set(key, list);
  return true;
}
const cut = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// The owner's choice in the admin panel; everything is on until switched off.
export async function wants(event) {
  try { return (await get('settings/site'))?.tgEvents?.[event] !== false; } catch { return true; }
}
export const news = async (event, text) => ((await wants(event)) ? telegram(text) : { code: 200 });

// A link that opens this order in the admin panel. Built only from an allowed shop address.
export function adminLink(origin, page, orderId) {
  const p = String(page || '');
  if (!/^\/[\w./-]{0,100}$/.test(p) || p.includes('..') || p.startsWith('//') || !/^[\w-]{4,30}$/.test(orderId || '')) return '';
  return `${origin}${p.replace(/[^/]*$/, '')}admin/#order=${orderId}`;
}

export function orderText(o) {
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 20).map((i) => `• ${cut(i.name, 80)} x ${Number(i.qty) || 1}`);
  return ['🛒 New order ' + cut(o.orderId, 30), 'Name: ' + cut(o.name, 80), 'Phone: ' + cut(o.phone, 20), 'Address: ' + cut(o.address, 250), ...items, 'Total: Tk ' + (Number(o.total) || 0), ...(o.check ? ['', '⚠️ CALL FIRST, check the address: ' + cut(o.check, 300)] : []), ...(o.link ? ['', 'Open order: ' + o.link] : [])].join('\n');
}

export async function telegram(text) {
  const t = await telegramCreds();
  if (!t) return { code: 503, error: 'Telegram is not connected. Connect it in Integrations.' };
  const r = await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: t.chat, text, disable_web_page_preview: true }), signal: AbortSignal.timeout(10000) });
  return r.ok ? { code: 200 } : { code: 502, error: 'Telegram refused the message. Connect it again in Integrations.' };
}

export async function sms({ phone, message }) {
  const url = await smsUrl();
  if (!url) return { code: 503, error: 'SMS is not connected. Connect it in Integrations.' };
  const to = String(phone || '').replace(/\D/g, '').replace(/^(?=01)/, '88');
  const msg = String(message || '').trim().slice(0, 480);
  if (!/^8801\d{9}$/.test(to) || !msg) return { code: 400, error: 'bad phone or empty message' };
  const r = await fetch(url.replace('{phone}', to).replace('{msg}', encodeURIComponent(msg)), { redirect: 'error', signal: AbortSignal.timeout(15000) });
  return r.ok ? { code: 200 } : { code: 502, error: 'The SMS company refused the message.' };
}
