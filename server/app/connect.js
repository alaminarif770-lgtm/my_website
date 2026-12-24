// Connections the shop owner sets up from the admin panel. Only the admin reaches these (checked in index.js).
// Nothing here ever sends a saved secret back to the browser.
import { randomBytes } from 'node:crypto';
import { vaultReady, read, write, remove } from './vault.js';
import { telegramCreds, smsUrl, sms, goodSmsUrl } from './notify.js';
import { saveFraud, checkPhone } from './fraud.js';
import { BOOK, redxAreas } from './courier.js';

const api = async (tok, method, body) => {
  const r = await fetch(`https://api.telegram.org/bot${tok}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(10000) });
  return r.json().catch(() => ({ ok: false }));
};
const bad = (error, code = 400) => ({ code, error });
const s = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const tail = (v) => (v ? '••••' + String(v).slice(-4) : '');

async function status() {
  const get = (n) => read(n).catch(() => null);
  const [tg, sm, st, pa, rx, ssl, fr] = await Promise.all(['telegram', 'sms', 'steadfast', 'pathao', 'redx', 'sslcommerz', 'fraud'].map(get));
  const env = await telegramCreds();
  return {
    code: 200, vault: vaultReady,
    telegram: tg ? { set: true, bot: tg.bot, chat: tg.chatName } : { set: !!env, byDeveloper: !!env },
    sms: sm ? { set: true, hint: new URL(sm.url.replace('{phone}', '0').replace('{msg}', 'x')).host } : { set: !!(await smsUrl()), byDeveloper: !!(await smsUrl()) },
    steadfast: { set: !!st, hint: tail(st?.apiKey) },
    pathao: { set: !!(pa && pa.email && pa.storeId), hint: tail(pa?.clientId) },
    redx: { set: !!rx, hint: tail(rx?.token) },
    fraud: fr ? { set: true, provider: fr.provider, url: fr.url, hint: tail(fr.apiKey) } : { set: false },
    sslcommerz: { set: !!ssl, hint: tail(ssl?.storeId), live: !!ssl?.live }
  };
}

// Telegram, step 1: check the token and make a one-time link to the owner's own bot.
async function tgStart(b) {
  const tok = s(b.token, 100);
  if (!/^\d{5,}:[\w-]{30,}$/.test(tok)) return bad('This does not look like a bot token. Copy it again from BotFather.');
  const me = await api(tok, 'getMe');
  if (!me.ok) return bad('Telegram does not know this token.');
  const code = randomBytes(8).toString('hex');
  await write('telegram_pending', { token: tok, bot: me.result.username, code, at: Date.now() });
  return { code: 200, link: `https://t.me/${me.result.username}?start=${code}` };
}
// Step 2: only the person who pressed Start through that link is connected.
async function tgFinish() {
  const p = await read('telegram_pending');
  if (!p || Date.now() - p.at > 3600000) return bad('Press Connect again, the link is too old.');
  const up = await api(p.token, 'getUpdates', { limit: 100, offset: -100 });
  if (!up.ok) return bad('Telegram did not answer. If this bot is used by another program, make a new bot.', 502);
  const m = up.result.map((u) => u.message).filter((x) => x && x.chat?.type === 'private' && x.text === `/start ${p.code}`).pop();
  if (!m) return bad('Not found yet. Open the bot link, press Start, then press Finish again.');
  const chatName = s([m.chat.first_name, m.chat.last_name].filter(Boolean).join(' ') || m.chat.username, 60);
  await write('telegram', { token: p.token, chat: String(m.chat.id), bot: p.bot, chatName });
  await remove('telegram_pending');
  await api(p.token, 'sendMessage', { chat_id: m.chat.id, text: 'Connected ✅ New orders will arrive here.' });
  return { code: 200 };
}

const SAVE = {
  sms: (b) => (goodSmsUrl(s(b.url, 600)) ? { url: s(b.url, 600) } : null),
  steadfast: (b) => (s(b.apiKey) && s(b.secret) ? { apiKey: s(b.apiKey), secret: s(b.secret) } : null),
  pathao: (b) => (s(b.clientId) && s(b.secret) && s(b.email) && s(b.password) && /^\d{1,12}$/.test(s(b.storeId, 40)) ? { clientId: s(b.clientId), secret: s(b.secret), email: s(b.email, 120), password: s(b.password), storeId: s(b.storeId, 40) } : null),
  redx: (b) => (s(b.token, 2000) ? { token: s(b.token, 2000) } : null)
};
// an empty password box keeps the saved one, so the mode can be changed alone
async function saveSsl(b) {
  const old = await read('sslcommerz');
  const storeId = s(b.storeId, 80), password = s(b.password) || (old && old.storeId === storeId ? old.password : '');
  if (!storeId || !password) return bad('Write the Store ID and the Store password.');
  await write('sslcommerz', { storeId, password, live: !!b.live });
  return { code: 200 };
}
const HELP = { sms: 'The address must start with https:// and contain {phone} and {msg}.' };

export async function connect(method, path, body) {
  if (method === 'GET' && path === '/config') return status();
  if (method === 'POST' && path === '/courier/redx/areas') return redxAreas(body.q);
  const courier = method === 'POST' && /^\/courier\/(steadfast|pathao|redx)$/.exec(path);
  if (courier) return BOOK[courier[1]](body);
  if (method === 'POST' && path === '/fraud/check') return checkPhone(body.phone, !!body.fresh, body.orderId, !!body.peek);
  if (method === 'POST' && path === '/config/sms/test') return sms({ phone: body.phone, message: 'Test message from your shop.' });
  if (!vaultReady) return bad('The developer has not set up the server key (FIREBASE_SERVICE_ACCOUNT) yet.', 503);
  if (method === 'POST' && path === '/config/telegram') return tgStart(body);
  if (method === 'POST' && path === '/config/telegram/finish') return tgFinish();
  if (method === 'POST' && path === '/config/sslcommerz') return saveSsl(body);
  if (method === 'POST' && path === '/config/fraud') return saveFraud(body);
  const name = path.split('/')[2];
  if (method === 'DELETE' && (name === 'telegram' || name === 'fraud' || SAVE[name])) { await remove(name); return { code: 200 }; }
  if (method === 'POST' && SAVE[name] && path === '/config/' + name) {
    const value = SAVE[name](body);
    if (!value) return bad(HELP[name] || 'Fill in every box.');
    await write(name, value);
    return { code: 200 };
  }
  return bad('not found', 404);
}
