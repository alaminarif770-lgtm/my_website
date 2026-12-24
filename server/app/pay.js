// Automatic payments with SSLCommerz. The Store ID and password come from the admin panel (locked in the vault).
// An order is marked paid only after SSLCommerz itself confirms the money; nothing the browser says is trusted.
import { randomBytes } from 'node:crypto';
import { account, token } from './google.js';
import { read, write } from './vault.js';

const site = (live) => (live ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com');

/* ---------- database ---------- */
const docs = () => `https://firestore.googleapis.com/v1/projects/${account.project_id}/databases/(default)/documents`;
const plain = (v) => ('stringValue' in v ? v.stringValue : 'integerValue' in v ? Number(v.integerValue) : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue
  : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain) : 'mapValue' in v ? fields(v.mapValue.fields) : null);
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const value = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: String(v) });
async function get(path) {
  const r = await fetch(`${docs()}/${path}`, { headers: { Authorization: 'Bearer ' + (await token()) }, signal: AbortSignal.timeout(10000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Database read failed (' + r.status + ')');
  return fields((await r.json()).fields);
}
async function patch(path, data) {
  const mask = Object.keys(data).map((k) => 'updateMask.fieldPaths=' + k).join('&');
  const r = await fetch(`${docs()}/${path}?${mask}&currentDocument.exists=true`, { method: 'PATCH', headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)])) }) });
  if (!r.ok) throw new Error('Database write failed (' + r.status + ')');
}

// What the order should cost at least, worked out from the shop's own prices, so an edited total is refused.
export async function fairTotal(order) {
  const items = order.items || [];
  if (!items.length || items.length > 30) return null;
  let sub = 0;
  for (const i of items) {
    if (!/^[\w-]{1,80}$/.test(i.id || '') || !Number.isInteger(i.qty) || i.qty < 1) return null;
    const p = await get('products/' + i.id);
    if (!p || p.active === false) return null;
    sub += Number(p.price) * i.qty;
  }
  const s = (await get('settings/site')) || {};
  const set = (v, d) => (v === undefined || v === '' ? d : Number(v) || 0);
  const delivery = order.district === 'ঢাকা' ? set(s.deliveryDhaka, 70) : set(s.deliveryOutside, 120);
  let off = 0;
  const code = String(order.coupon || '').toUpperCase();
  if (/^[A-Z0-9_-]{1,30}$/.test(code)) {
    const c = await get('coupons/' + code);
    if (c && sub >= (c.min || 0) && !(c.expires && Date.now() > new Date(c.expires + 'T23:59:59+06:00').getTime())) {
      off = c.type === 'percent' ? Math.round((sub * c.value) / 100) : Number(c.value) || 0;
      if (c.maxDiscount) off = Math.min(off, Number(c.maxDiscount));
      off = Math.min(off, sub);
    }
  }
  return sub - off + delivery;
}

/* ---------- start a payment ---------- */
export async function startPayment({ orderId, returnUrl }, self, origins) {
  const k = await read('sslcommerz');
  if (!k) return { code: 503, error: 'Online payment is not connected yet.' };
  if (!/^[\w-]{4,20}$/.test(orderId || '')) return { code: 400, error: 'no order' };
  const o = await get('orders/' + orderId);
  if (!o || o.payment !== 'gateway' || o.paymentStatus === 'paid' || o.status === 'cancelled') return { code: 400, error: 'This order cannot be paid.' };
  const min = await fairTotal(o);
  const amount = Number(o.total);
  if (min === null || !(amount >= min - 1) || amount < 10 || amount > 500000) return { code: 400, error: 'The order total does not match the prices.' };
  let back = '';
  try { if (origins.includes(new URL(returnUrl).origin)) back = returnUrl.split(/[?#]/)[0]; } catch { /* not an address */ }
  if (!back) return { code: 400, error: 'bad return address' };
  const tran = orderId + 'T' + randomBytes(4).toString('hex');
  await write('pay_' + tran, { orderId, amount, back, live: !!k.live });
  const form = new URLSearchParams({
    store_id: k.storeId, store_passwd: k.password, total_amount: String(amount), currency: 'BDT', tran_id: tran,
    success_url: self + '/pay/success', fail_url: self + '/pay/fail', cancel_url: self + '/pay/cancel', ipn_url: self + '/pay/ipn',
    cus_name: o.name || 'Customer', cus_email: o.email || 'customer@example.com', cus_add1: String(o.address || 'Bangladesh').slice(0, 50), cus_city: o.upazila || 'Dhaka', cus_postcode: '1000', cus_country: 'Bangladesh', cus_phone: o.phone,
    shipping_method: 'NO', product_name: (o.items[0].name || 'Order').slice(0, 100), product_category: 'general', product_profile: 'general'
  });
  const r = await fetch(site(k.live) + '/gwprocess/v4/api.php', { method: 'POST', body: form, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (j.status !== 'SUCCESS' || !/^https:\/\/([\w-]+\.)*sslcommerz\.com\//.test(j.GatewayPageURL || '')) {
    console.error('sslcommerz', j.failedreason || r.status);
    return { code: 502, error: 'The payment company refused the request. Check the Store ID, password and mode.' };
  }
  return { code: 200, redirectUrl: j.GatewayPageURL };
}

/* ---------- SSLCommerz comes back ---------- */
async function confirm(tran, valId, tx) {
  const k = await read('sslcommerz');
  if (!k || !valId) return false;
  const q = new URLSearchParams({ val_id: valId, store_id: k.storeId, store_passwd: k.password, format: 'json' });
  const r = await fetch(site(tx.live) + '/validator/api/validationserverAPI.php?' + q, { signal: AbortSignal.timeout(20000) });
  const v = await r.json().catch(() => ({}));
  const paid = Number(v.currency_amount || v.amount);
  if (!['VALID', 'VALIDATED'].includes(v.status) || v.tran_id !== tran || (v.currency_type || v.currency) !== 'BDT' || Math.abs(paid - tx.amount) > 0.5) return false;
  const o = await get('orders/' + tx.orderId);
  if (!o) return false;
  if (o.paymentStatus !== 'paid') {
    // a risky payment, or a total changed after payment started, waits for the owner to check
    const hold = String(v.risk_level) === '1' || Number(o.total) !== tx.amount;
    await patch('orders/' + tx.orderId, { paymentStatus: hold ? 'pending' : 'paid', trxId: String(v.bank_tran_id || tran).slice(0, 60), payMethod: ('SSLCommerz ' + (v.card_type || '')).trim().slice(0, 60), paidAmount: paid });
  }
  return true;
}
// Returns the shop page to send the customer to ('' for the silent IPN call).
export async function paymentBack(kind, data) {
  const tran = String(data.get('tran_id') || '');
  if (!/^[\w-]{6,30}$/.test(tran)) return '';
  const tx = await read('pay_' + tran);
  if (!tx) return '';
  let result = kind === 'cancel' ? 'cancelled' : 'failed';
  if (kind === 'success' || kind === 'ipn') result = (await confirm(tran, String(data.get('val_id') || ''), tx)) ? 'success' : 'check';
  return kind === 'ipn' ? '' : `${tx.back}?pay=${result}&order=${encodeURIComponent(tx.orderId)}`;
}
