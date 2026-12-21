// Integration hub: courier booking. Steadfast is called straight from this admin page with keys kept in the admin-only private/keys document.
let c;
const STEAD = 'https://portal.packzy.com/api/v1/create_order';
const saveKeys = async (patch) => {
  c.S.keys = { ...c.S.keys, ...patch };
  if (c.db.isDemo) localStorage.setItem('kk_keys', JSON.stringify(c.S.keys));
  else await c.db.colSave('private', 'keys', patch);
};

function card() {
  const k = c.S.keys.steadfast || {};
  return `<section class="card"><h2>Courier: Steadfast</h2><form id="courierForm" style="padding:16px 20px">
  <p class="muted">Paste the API key and secret key from your Steadfast merchant panel. They are stored in a private record only the admin can read, never in the public shop settings. If the browser blocks the call (CORS), booking needs a small server, and the order sheet still lets you save the tracking code by hand.</p>
  <div class="row2"><label class="fld"><span>API key</span><input name="apiKey" autocomplete="off" value="${c.esc(k.apiKey || '')}"></label><label class="fld"><span>Secret key</span><input name="secret" type="password" autocomplete="off" value="${c.esc(k.secret || '')}"></label></div>
  <button class="btn primary" type="submit">Save keys</button></form></section>
  <section class="card"><h2>What works from here</h2><div style="padding:6px 20px 16px"><table class="tbl">
  <tr><td>Webhooks (order, message, payment events)</td><td><span class="pill on">Working</span></td></tr>
  <tr><td>Steadfast booking</td><td><span class="pill pending">Untested with your account</span></td></tr>
  <tr><td>Pathao, RedX, SMS and email sending</td><td><span class="pill">Needs your own server</span></td></tr>
  <tr><td>bKash, Nagad, SSLCommerz checkout</td><td><span class="pill">Needs your own server</span></td></tr></table></div></section>`;
}
function orderBox(o) {
  const cr = o.courier || {};
  const { esc } = c;
  return `<div class="card"><h2>Courier</h2>${cr.trackingCode ? `<dl class="kv"><dt>Courier</dt><dd>${esc(cr.name || '')}</dd><dt>Tracking code</dt><dd><b>${esc(cr.trackingCode)}</b></dd>${cr.consignmentId ? `<dt>Consignment</dt><dd>${esc(cr.consignmentId)}</dd>` : ''}</dl>` : '<p class="muted">Not sent to a courier yet.</p>'}
  <div class="actions">${c.S.keys.steadfast && c.S.keys.steadfast.apiKey && !cr.trackingCode ? `<button class="btn primary" data-act="cr-send" data-id="${esc(o.orderId)}">Book with Steadfast</button>` : ''}</div>
  <form id="crManual" data-id="${esc(o.orderId)}" class="row2" style="margin-top:10px"><input name="name" placeholder="Courier name" value="${esc(cr.name || '')}" required><input name="code" placeholder="Tracking code" value="${esc(cr.trackingCode || '')}" required><button class="btn sm" type="submit">Save by hand</button></form></div>`;
}

export function init(ctx) {
  c = ctx;
  c.X.extra.integrations_courier = card;
  c.X.orderExtra.push(orderBox);
  c.X.forms.courierForm = async (form, btn) => {
    const f = Object.fromEntries(new FormData(form));
    c.busy(btn, true);
    await saveKeys({ steadfast: { apiKey: f.apiKey.trim(), secret: f.secret.trim() } });
    c.toast('Keys saved'); c.busy(btn, false);
  };
  c.X.forms.crManual = async (form) => {
    const id = form.dataset.id, f = Object.fromEntries(new FormData(form));
    const courier = { name: f.name.trim(), trackingCode: f.code.trim() };
    await c.db.updateOrder(id, { courier }); c.S.orders.find((o) => o.orderId === id).courier = courier;
    c.toast('Saved'); c.orderSheet(id);
  };
  c.X.acts['cr-send'] = async (el) => {
    const o = c.S.orders.find((x) => x.orderId === el.dataset.id), k = c.S.keys.steadfast;
    c.busy(el, true);
    try {
      const r = await fetch(STEAD, { method: 'POST', headers: { 'Api-Key': k.apiKey, 'Secret-Key': k.secret, 'Content-Type': 'application/json' }, body: JSON.stringify({ invoice: o.orderId, recipient_name: o.name, recipient_phone: o.phone, recipient_address: o.address, cod_amount: o.payment === 'cod' || !o.payment ? o.total : 0, note: o.note || '' }) });
      const j = await r.json();
      if (!r.ok || !j.consignment) throw new Error(j.message || 'Steadfast refused the request');
      const courier = { name: 'Steadfast', trackingCode: j.consignment.tracking_code, consignmentId: String(j.consignment.consignment_id) };
      await c.db.updateOrder(o.orderId, { courier }); o.courier = courier;
      c.db.fireHooks('order.shipped', { orderId: o.orderId, courier });
      c.toast('Booked with Steadfast'); c.orderSheet(o.orderId);
    } catch (e) {
      c.busy(el, false);
      c.toast(e instanceof TypeError ? 'The browser blocked the call. Book in the Steadfast panel, then save the tracking code here.' : String(e.message || e), true);
    }
  };
}
