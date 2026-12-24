// Courier on an order: book with Steadfast (keys live on our server) or type the tracking code by hand.
let c;
function orderBox(o) {
  const cr = o.courier || {};
  const { esc } = c;
  return `<div class="card"><h2>Courier</h2>${cr.trackingCode ? `<dl class="kv"><dt>Courier</dt><dd>${esc(cr.name || '')}</dd><dt>Tracking code</dt><dd><b>${esc(cr.trackingCode)}</b></dd>${cr.consignmentId ? `<dt>Consignment</dt><dd>${esc(cr.consignmentId)}</dd>` : ''}${cr.state ? `<dt>Steadfast says</dt><dd>${esc(cr.state.replace(/_/g, ' '))}</dd>` : ''}</dl>` : '<p class="muted">Not sent to a courier yet.</p>'}
  <div class="actions">${c.connections?.ready('steadfast') && !cr.trackingCode ? `<button class="btn primary" data-act="cr-send" data-id="${esc(o.orderId)}">Book with Steadfast</button>` : ''}</div>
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
  c.X.acts['cr-send'] = async (el) => {
    const o = c.S.orders.find((x) => x.orderId === el.dataset.id);
    c.busy(el, true);
    try {
      const r = await c.connections.book(o);
      const courier = { name: 'Steadfast', trackingCode: r.trackingCode, consignmentId: r.consignmentId };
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
      c.toast('Booked with Steadfast'); c.orderSheet(o.orderId);
    } catch (e) {
      c.busy(el, false);
      c.toast(String(e.message || e), true);
    }
  };
}
