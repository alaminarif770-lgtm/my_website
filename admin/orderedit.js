// Change an order after it was placed: customer, address, products, delivery and discount.
import { districtOptions, areaOf } from '../js/bd.js?v=20261224201622';
import { upazilaField, getUpazila } from '../js/upazilas.js?v=20261224201622';
let c;
let draft = null; // the items being edited
const OPEN = ['new', 'confirmed', 'shipped', 'hold'];
const num = (v) => Math.max(0, Math.round(Number(v) || 0));

function orderBox(o) {
  if (!OPEN.includes(o.status)) return '';
  return `<div class="actions" style="margin:0 0 14px"><button class="btn" data-act="oe-open" data-id="${c.esc(o.orderId)}">Edit order</button></div>`;
}
const rows = () => draft.map((i, n) => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><b style="display:block;overflow-wrap:anywhere">${c.esc(i.name)}</b>
  <div class="row2"><label class="fld"><span>Quantity</span><input type="number" min="1" value="${i.qty}" data-oe="qty" data-n="${n}"></label><label class="fld"><span>Price each (Tk)</span><input type="number" min="0" value="${i.price}" data-oe="price" data-n="${n}"></label></div>
  <button class="btn sm danger" type="button" data-act="oe-rm" data-n="${n}">Remove</button></div>`).join('') || '<p class="muted">No product in this order. Add one below.</p>';
function totals(form) {
  const sub = draft.reduce((t, i) => t + i.price * i.qty, 0);
  const discount = Math.min(num(form.elements.discount.value), sub), delivery = num(form.elements.delivery.value);
  return { subtotal: sub, discount, delivery, total: sub - discount + delivery };
}
const paintTotal = () => { const f = document.getElementById('oeForm'); if (f) document.getElementById('oeTotal').textContent = c.money(totals(f).total); };

function sheet(o) {
  const { esc } = c;
  const field = (label, name, value, extra = '') => `<label class="fld"><span>${label}</span><input name="${name}" value="${esc(value ?? '')}" ${extra}></label>`;
  draft = (o.items || []).map((i) => ({ ...i, qty: Number(i.qty) || 1, price: Number(i.price) || 0 }));
  c.openSheet('Edit order ' + o.orderId, `<form id="oeForm" data-id="${esc(o.orderId)}">
    ${o.courier?.trackingCode ? '<div class="banner">A courier is already booked. Change it in the courier panel too.</div>' : ''}
    ${o.paymentStatus === 'paid' ? '<div class="banner">Already paid online. If the total changes, collect or return the difference yourself.</div>' : ''}
    <div class="row2">${field('Name', 'name', o.name, 'required maxlength="100"')}${field('Phone', 'phone', o.phone, 'required maxlength="15" inputmode="tel"')}</div>
    <div class="row2"><label class="fld" translate="no"><span>District</span><select name="district" id="oeDistrict">${districtOptions(o.district || '')}</select></label><div class="fld"><span>Upazila / Thana</span>${upazilaField('oeUpazila', 'oeDistrict', o.district || '', o.upazila || '')}</div></div>
    <label class="fld"><span>Address</span><textarea name="address" required maxlength="400">${esc(o.address || '')}</textarea></label>
    ${field('Note from customer', 'note', o.note, 'maxlength="200"')}
    <div id="oeRows">${rows()}</div>
    <label class="fld" style="margin-top:10px"><span>Add a product</span><select id="oeAdd"><option value="">Choose…</option>${c.S.products.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${c.money(p.price)})</option>`).join('')}</select></label>
    <label class="fld"><span>Colour / size of the added product (optional)</span><input id="oeVar" maxlength="40"></label>
    <div class="row2">${field('Delivery charge', 'delivery', o.delivery ?? 0, 'type="number" min="0"')}${field('Discount', 'discount', o.discount ?? 0, 'type="number" min="0"')}</div>
    <p>New total: <b id="oeTotal">${c.money(o.total)}</b></p>
    <button class="btn primary" type="submit">Save changes</button></form>`);
}

// goods already taken from stock follow the change
async function fixStock(o, items) {
  if (!o.stockDeducted || !c.adjustStock) return;
  const count = (list) => list.reduce((m, i) => m.set(i.id, (m.get(i.id) || 0) + (Number(i.qty) || 0)), new Map());
  const was = count(o.items || []), now = count(items);
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const diff = (was.get(id) || 0) - (now.get(id) || 0), p = c.S.products.find((x) => x.id === id);
    if (diff && p?.trackStock) await c.adjustStock(p, diff, 'Order edited', o.orderId);
  }
}

export function init(ctx) {
  c = ctx;
  c.X.orderTop.push(orderBox);
  c.X.acts['oe-open'] = (el) => sheet(c.S.orders.find((o) => o.orderId === el.dataset.id));
  c.X.acts['oe-rm'] = (el) => { draft.splice(Number(el.dataset.n), 1); document.getElementById('oeRows').innerHTML = rows(); paintTotal(); };
  document.addEventListener('input', (e) => {
    if (!e.target.closest || !e.target.closest('#oeForm')) return;
    const k = e.target.dataset.oe;
    if (k) draft[Number(e.target.dataset.n)][k] = k === 'qty' ? Math.max(1, num(e.target.value)) : num(e.target.value);
    paintTotal();
  });
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'oeAdd' || !e.target.value) return;
    const p = c.S.products.find((x) => x.id === e.target.value);
    const v = document.getElementById('oeVar').value.trim();
    const name = v ? `${p.name} (${v})` : p.name;
    const have = draft.find((i) => i.id === p.id && i.name === name);
    if (have) have.qty++; else draft.push({ id: p.id, name, price: Number(p.price) || 0, qty: 1 });
    e.target.value = ''; document.getElementById('oeVar').value = '';
    document.getElementById('oeRows').innerHTML = rows(); paintTotal();
  });
  c.X.forms.oeForm = async (form, btn) => {
    const o = c.S.orders.find((x) => x.orderId === form.dataset.id), f = Object.fromEntries(new FormData(form));
    if (!draft.length) { c.toast('Add at least one product', true); return; }
    const phone = String(f.phone).replace(/[^\d]/g, '').replace(/^88/, '');
    if (!/^01\d{9}$/.test(phone)) { c.toast('Write an 11 digit mobile number', true); return; }
    const items = draft.map((i) => ({ ...i }));
    const place = f.district ? { district: f.district, upazila: getUpazila('oeUpazila'), area: areaOf(f.district), addressOk: false } : {};
    const change = { name: f.name.trim(), phone, address: f.address.trim(), note: f.note.trim(), items, ...place, ...totals(form) };
    // when the district or upazila changes, the same words at the end of the address follow
    if (place.district && change.address === String(o.address || '').trim()) change.address = change.address.replace(/(উপজেলা\/থানা: )[^,]*/, `$1${place.upazila}`).replace(/(জেলা: )[^,]*$/, `$1${place.district}`);
    change.timeline = [...(o.timeline || []), { t: change.total === o.total ? 'Order edited' : `Order edited: total ${c.money(o.total)} → ${c.money(change.total)}`, at: Date.now() }];
    c.busy(btn, true);
    try {
      await c.db.updateOrder(o.orderId, change);
      await fixStock(o, items);
      Object.assign(o, change);
      c.toast('Order updated'); c.render(); c.orderSheet(o.orderId);
    } catch { c.busy(btn, false); c.toast('Could not save', true); }
  };
}
