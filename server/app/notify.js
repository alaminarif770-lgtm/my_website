// Telegram order alerts and SMS. Tokens come from Render > Environment only.
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TG_CHAT = process.env.TELEGRAM_CHAT_ID || '';
// The SMS company's send address with {phone} and {msg} in it, e.g. https://sms.example.com/send?key=...&to={phone}&text={msg}
const SMS_URL = process.env.SMS_URL || '';
export const telegramReady = !!(TG_TOKEN && TG_CHAT);
export const smsReady = /^https:\/\/.*\{phone\}/.test(SMS_URL) && SMS_URL.includes('{msg}');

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

export function orderText(o) {
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 20).map((i) => `• ${cut(i.name, 80)} x ${Number(i.qty) || 1}`);
  return ['🛒 New order ' + cut(o.orderId, 30), 'Name: ' + cut(o.name, 80), 'Phone: ' + cut(o.phone, 20), 'Address: ' + cut(o.address, 250), ...items, 'Total: Tk ' + (Number(o.total) || 0)].join('\n');
}

export async function telegram(text) {
  if (!telegramReady) return { code: 503, error: 'Telegram is not set up. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Render.' };
  const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: TG_CHAT, text, disable_web_page_preview: true }), signal: AbortSignal.timeout(10000) });
  return r.ok ? { code: 200 } : { code: 502, error: 'Telegram refused the message. Check the token and chat id.' };
}

export async function sms({ phone, message }) {
  if (!smsReady) return { code: 503, error: 'SMS is not set up. Add SMS_URL in Render.' };
  const to = String(phone || '').replace(/\D/g, '').replace(/^(?=01)/, '88');
  const msg = String(message || '').trim().slice(0, 480);
  if (!/^8801\d{9}$/.test(to) || !msg) return { code: 400, error: 'bad phone or empty message' };
  const r = await fetch(SMS_URL.replace('{phone}', to).replace('{msg}', encodeURIComponent(msg)), { signal: AbortSignal.timeout(15000) });
  return r.ok ? { code: 200 } : { code: 502, error: 'The SMS company refused the message.' };
}
