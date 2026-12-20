// Example payment server for Cloudflare Workers (free plan is enough).
// It keeps your SECRET keys away from the website. Deploy it, then paste its address in Admin > Payments.
//
// Secrets to set in Cloudflare (Workers > your worker > Settings > Variables, type "Secret"):
//   SSL_STORE_ID, SSL_STORE_PASS         from your SSLCommerz account (sandbox first)
//   SHOP_URL                              e.g. https://alaminarif770-lgtm.github.io/my_website
// Optional variable: SSL_LIVE = "1" when you go live.

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', ...CORS } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const host = env.SSL_LIVE ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';

    // 1) The shop calls this when a customer picks "Pay by card". Answer: { redirectUrl }
    if (url.pathname === '/start' && req.method === 'POST') {
      const o = await req.json();
      if (!o.orderId || !(Number(o.total) > 0)) return json({ error: 'bad order' }, 400);
      const self = url.origin;
      const form = new URLSearchParams({
        store_id: env.SSL_STORE_ID, store_passwd: env.SSL_STORE_PASS,
        total_amount: String(o.total), currency: 'BDT', tran_id: o.orderId,
        success_url: `${self}/done?r=success`, fail_url: `${self}/done?r=fail`, cancel_url: `${self}/done?r=cancel`, ipn_url: `${self}/ipn`,
        cus_name: o.name || 'Customer', cus_email: o.email || 'none@example.com', cus_add1: 'Bangladesh', cus_city: 'Dhaka', cus_country: 'Bangladesh', cus_phone: o.phone || '01700000000',
        shipping_method: 'NO', product_name: 'Order ' + o.orderId, product_category: 'General', product_profile: 'general'
      });
      const r = await fetch(`${host}/gwprocess/v4/api.php`, { method: 'POST', body: form });
      const j = await r.json();
      return j.GatewayPageURL ? json({ redirectUrl: j.GatewayPageURL }) : json({ error: j.failedreason || 'gateway refused' }, 502);
    }

    // 2) The customer comes back here after paying. We send them to the shop.
    if (url.pathname === '/done') return Response.redirect(`${env.SHOP_URL}/account.html#orders`, 302);

    // 3) SSLCommerz tells us the payment result (IPN). Always verify it with SSLCommerz before trusting it.
    if (url.pathname === '/ipn' && req.method === 'POST') {
      const f = await req.formData();
      const v = await fetch(`${host}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(f.get('val_id'))}&store_id=${env.SSL_STORE_ID}&store_passwd=${env.SSL_STORE_PASS}&format=json`);
      const res = await v.json();
      const paid = res.status === 'VALID' || res.status === 'VALIDATED';
      // TODO: mark the order paid. Use the Firestore REST API with a service account, or
      // simply open Admin > Orders and tap "Payment received" after you see the payment in your SSLCommerz panel.
      console.log('order', f.get('tran_id'), paid ? 'PAID' : 'NOT PAID');
      return json({ ok: paid });
    }
    return json({ ok: true, service: 'kenakata payment server' });
  }
};
