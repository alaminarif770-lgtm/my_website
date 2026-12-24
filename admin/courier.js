// Courier on an order: book with a connected courier (keys live on our server) or type the tracking code by hand.
let c;
const NAMES = { steadfast: 'Steadfast', pathao: 'Pathao', redx: 'RedX' };
const connected = () => Object.keys(NAMES).filter((k) => c.connections?.ready(k));

function bookForm(o) {
  const list = connected(), { esc } = c;
  if (!list.length) return '';
  return `<form id="crBook" data-id="${esc(o.orderId)}"><div class="row2"><label class="fld"><span>Courier</span><select name="courier" id="crWho">${list.map((k) => `<option value="${k}">${NAMES[k]}</option>`).join('')}</select></label>
    <label class="fld"><span>Weight (kg)</span><input name="weight" type="number" min="0.1" max="20" step="0.1" value="0.5" required></label></div>
    <div id="crArea"${list[0] === 'redx' ? '' : ' hidden'}><div class="row2"><label class="fld"><span>RedX area or district (English)</span><input id="crQ" placeholder="Uttara"></label><label class="fld"><span>&nbsp;</span><button class="btn" type="button" data-act="cr-areas">Find areas</button></label></div>
    <label class="fld"><span>Delivery area</span><select name="areaId" id="crAreas"><option value="">Search first</option></select></label></div>
    <button class="btn primary" type="submit">Book parcel</button></form>`;
}
function orderBox(o) {
  const cr = o.courier || {};
  const { esc } = c;
  return `<div class="card"><h2>Courier</h2>${cr.trackingCode ? `<dl class="kv"><dt>Courier</dt><dd>${esc(cr.name || '')}</dd><dt>Tracking code</dt><dd><b>${esc(cr.trackingCode)}</b></dd>${cr.consignmentId ? `<dt>Consignment</dt><dd>${esc(cr.consignmentId)}</dd>` : ''}${cr.state ? `<dt>${esc(cr.name || '')} says</dt><dd>${esc(cr.state.replace(/_/g, ' '))}</dd>` : ''}</dl>` : '<p class="muted">Not sent to a courier yet.</p>'}
  ${cr.trackingCode ? '' : bookForm(o)}
  <form id="crManual" data-id="${esc(o.orderId)}" class="row2" style="margin-top:10px"><input name="name" placeholder="Courier name" value="${esc(cr.name || '')}" required><input name="code" placeholder="Tracking code" value="${esc(cr.trackingCode || '')}" required><button class="btn sm" type="submit">Save by hand</button></form></div>`;
}

export function init(ctx) {
  c = ctx;
  c.X.orderExtra.push(orderBox);
  c.X.forms.crManual = async (form) => {
    const id = form.dataset.id, f = Object.fromEntries(new FormData(form));
    const courier = { name: f.name.trim(), trackingCode: f.code.trim() };
    await c.db.updateOrder(id, { courier }); c.S.orders.find((o) => o.orderId === id).courier = courier;
    c.toast('Saved'); c.orderSheet(id);
  };
  document.addEventListener('change', (e) => { if (e.target.id === 'crWho') document.getElementById('crArea').hidden = e.target.value !== 'redx'; });
  c.X.acts['cr-areas'] = async (el) => {
    c.busy(el, true);
    try {
      const r = await c.connections.areas(document.getElementById('crQ').value);
      document.getElementById('crAreas').innerHTML = r.areas.map((a) => `<option value="${Number(a.id)}">${c.esc(a.name)}${a.district ? ', ' + c.esc(a.district) : ''}</option>`).join('') || '<option value="">Nothing found</option>';
    } catch (e) { c.toast(String(e.message || e), true); }
    c.busy(el, false);
  };
  c.X.forms.crBook = async (form, btn) => {
    const o = c.S.orders.find((x) => x.orderId === form.dataset.id), f = Object.fromEntries(new FormData(form));
    const who = f.courier, name = NAMES[who], area = form.querySelector('#crAreas')?.selectedOptions[0];
    if (who === 'redx' && !Number(f.areaId)) { c.toast('Find and choose the RedX area first', true); return; }
    c.busy(btn, true);
    try {
      const r = await c.connections.book(who, o, { weight: f.weight, areaId: f.areaId, areaName: area ? area.textContent : '' });
      const courier = { name, trackingCode: r.trackingCode, consignmentId: r.consignmentId, weight: Number(f.weight) };
      await c.db.updateOrder(o.orderId, { courier }); o.courier = courier;
      c.db.fireHooks('order.shipped', { orderId: o.orderId, courier });
      // automatic mode: same as pressing "Shipped", so stock, SMS and history follow
      if (c.S.settings.courierAuto && ['new', 'confirmed'].includes(o.status)) {
        const was = o.status;
        await c.db.updateOrder(o.orderId, { status: 'shipped' }); o.status = 'shipped';
        c.db.fireHooks('order.status', { orderId: o.orderId, status: 'shipped' });
        if (c.X.onStatus) await c.X.onStatus(o, 'shipped', was);
        c.render();
      }
      c.toast('Booked with ' + name); c.orderSheet(o.orderId);
    } catch (e) {
      c.busy(btn, false);
      c.toast(String(e.message || e), true);
    }
  };
}
