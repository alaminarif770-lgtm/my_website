// Track an order without signing in: order number + the phone on the order.
import * as db from './db.js?v=20261224211857';
import { $, esc, money, normalizePhone, isValidPhone, formatDate } from './util.js?v=20261224211857';
import { mountChrome, hydrate, hideBoot } from './common.js?v=20261224211857';

const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];
const WORD = { new: 'Order received', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', hold: 'On hold', cancelled: 'Cancelled', returned: 'Returned' };
const box = $('#trackMain');

mountChrome('help');
box.innerHTML = `<section class="ot" translate="no"><h1>Track your order</h1>
  <form id="otForm" novalidate>
    <label class="field"><span>Order number</span><input name="orderId" autocomplete="off" placeholder="KK12345678" required></label>
    <label class="field"><span>Phone number used in the order</span><input name="phone" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" required></label>
    <button class="btn" type="submit">Check status</button>
  </form>
  <div id="otOut" aria-live="polite"></div></section>`;
hydrate(box);
hideBoot();

async function find(orderId, phone) {
  if (db.isDemo) {
    const o = JSON.parse(localStorage.getItem('kk_orders') || '[]').find((x) => x.orderId === orderId && x.phone === phone);
    if (!o) throw new Error('No order found with this number and phone.');
    return o;
  }
  const url = (await db.getSettings())?.serverUrl || db.cachedSettings().serverUrl;
  if (!url) throw new Error('Order tracking is not ready yet. Please call us.');
  let r;
  try { r = await fetch(url + '/track', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ orderId, phone }) }); }
  catch { throw new Error('Could not reach the server. Wait a minute and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 404 && !j.order ? 'No order found with this number and phone.' : j.error || 'Could not check. Try again.');
  return j.order;
}

const view = (o) => {
  const at = FLOW.indexOf(o.status);
  return `<div class="ot-card"><div class="ot-top"><strong>${esc(o.orderId)}</strong><span class="badge ${esc(o.status)}">${esc(WORD[o.status] || o.status)}</span></div>
    <p class="meta">${esc(formatDate(o.createdAt))}</p>
    ${at >= 0 ? `<ol class="steps">${FLOW.map((k, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><span class="dot"></span>${WORD[k]}</li>`).join('')}</ol>` : ''}
    ${o.courier?.trackingCode && o.status !== 'cancelled' ? `<p>Courier: <strong>${esc(o.courier.name || '')}</strong><br>Tracking code: <strong>${esc(o.courier.trackingCode)}</strong></p>` : ''}
    <ul>${(o.items || []).map((i) => `<li>${esc(i.name)} × ${Number(i.qty) || 1}</li>`).join('')}</ul>
    <p><strong>Total: ${money(o.total)}</strong></p></div>`;
};

$('#otForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button'), out = $('#otOut');
  const orderId = f.orderId.value.trim().toUpperCase().replace(/^#/, ''), phone = normalizePhone(f.phone.value);
  if (!orderId || !isValidPhone(phone)) { out.innerHTML = '<p class="ot-err">Write your order number and 11 digit phone number.</p>'; return; }
  btn.disabled = true; btn.textContent = 'Checking…';
  try { out.innerHTML = view(await find(orderId, phone)); }
  catch (err) { out.innerHTML = `<p class="ot-err">${esc(err.message)}</p>`; }
  btn.disabled = false; btn.textContent = 'Check status';
});

const q = new URLSearchParams(location.search).get('order');
if (q) $('#otForm').orderId.value = q.slice(0, 30);
