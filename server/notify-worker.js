// Cloudflare Worker: sends shop events to a Telegram chat. The bot token stays here, never in the shop.
// Setup: create a bot with @BotFather, add it to your group, then in Workers set secrets:
//   wrangler secret put TG_TOKEN   (bot token)
//   wrangler secret put TG_CHAT    (chat id, for groups it starts with -100)
// Deploy, then paste the Worker address in Admin > Integrations > Telegram order alerts.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function text(event, d) {
  if (event === 'test') return esc(d.text || 'Test message');
  if (event === 'order.created') {
    return `<b>New order ${esc(d.orderId)}</b>\n${esc(d.name)} · ${esc(d.phone)}\n${esc(d.address)}\n\n${(d.items || []).map((i) => `${esc(i.name)} x${i.qty}`).join('\n')}\n\n<b>Total: Tk ${esc(d.total)}</b> (${d.payment === 'cod' ? 'Cash on delivery' : esc(d.payMethod || d.payment)})`;
  }
  if (event === 'order.status') return `Order ${esc(d.orderId)} is now <b>${esc(d.status)}</b>`;
  if (event === 'message.created') return `<b>New message</b> from ${esc(d.name)} ${esc(d.phone)}\n${esc(d.text)}`;
  return `${esc(event)}\n${esc(JSON.stringify(d).slice(0, 500))}`;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/notify') return new Response('ok', { headers: cors });
    let body;
    try { body = JSON.parse(await req.text()); } catch { return Response.json({ ok: false, error: 'bad json' }, { status: 400, headers: cors }); }
    if (!env.TG_TOKEN || !env.TG_CHAT) return Response.json({ ok: false, error: 'TG_TOKEN or TG_CHAT is not set' }, { status: 500, headers: cors });
    const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: env.TG_CHAT, text: text(body.event, body.data || {}), parse_mode: 'HTML' }) });
    const j = await r.json();
    return Response.json({ ok: j.ok, error: j.description }, { status: j.ok ? 200 : 502, headers: cors });
  }
};
