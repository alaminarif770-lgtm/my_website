// Money already paid for an order that was then cancelled or returned: pay it back, or move it to a new order.
import { call } from './connect.js?v=20261224212550';
let c;
const refundDue = (o) => ['online', 'gateway'].includes(o.payment) && o.paymentStatus === 'paid' && ['cancelled', 'returned'].includes(o.status);
const amountOf = (o) => Number(o.paidAmount || o.total) || 0;

function box(o) {
  const { esc, money } = c;
  if (o.paymentStatus === 'moved') return `<div class="card"><p>The payment of this order was moved to order <b>${esc(o.movedTo || '')}</b>.</p></div>`;
  if (!refundDue(o)) return '';
  const id = esc(o.orderId);
  return `<div class="card refund"><h2 class="red">Refund due: ${money(amountOf(o))}</h2>
    <p>This order was paid and then ${o.status === 'returned' ? 'returned' : 'cancelled'}. The money is still with you; it does not go back by itself.</p>
    <dl class="kv"><dt>Send to</dt><dd><b>${esc(o.payFrom || o.phone)}</b>${o.payFrom ? '' : ' (order phone)'} · <a href="tel:${esc(o.payFrom || o.phone)}">Call</a></dd><dt>Method</dt><dd>${esc(o.payMethod || '')}</dd><dt>TrxID</dt><dd>${esc(o.trxId || '-')}</dd></dl>
    ${c.S.role ? '<p class="muted">Only the owner can record a refund or move the money.</p>' : `<form id="rfDone" data-id="${id}"><label class="fld"><span>After you send it, write how (TrxID of your refund)</span><input name="n" required></label><button class="btn primary" type="submit">I have sent the money back</button></form>
    <form id="rfMove" data-id="${id}"><label class="fld"><span>Or the customer ordered again: new order number</span><input name="to" required autocapitalize="characters"></label><button class="btn" type="submit">Use this money for that order</button></form>`}</div>`;
}

export function init(ctx) {
  c = ctx;
  c.X.orderTop.unshift(box);
  c.X.forms.rfDone = async (form, btn) => {
    const o = c.S.orders.find((x) => x.orderId === form.dataset.id);
    const patch = { paymentStatus: 'refunded', refundNote: new FormData(form).get('n').trim(), refundedAt: Date.now() };
    c.busy(btn, true);
    await c.db.updateOrder(o.orderId, patch);
    Object.assign(o, patch);
    c.db.fireHooks('payment.refunded', { orderId: o.orderId });
    c.toast('Refund recorded'); c.closeSheet(); c.render();
  };
  c.X.forms.rfMove = async (form, btn) => {
    const from = form.dataset.id, to = String(new FormData(form).get('to')).trim().replace(/^#/, '').toUpperCase();
    c.busy(btn, true);
    try {
      const r = await call('/gateway/move', 'POST', { from, to });
      Object.assign(c.S.orders.find((x) => x.orderId === from), { paymentStatus: 'moved', movedTo: to });
      const b = c.S.orders.find((x) => x.orderId === to); if (b) Object.assign(b, r.order);
      c.toast(r.extra ? `Moved. Tk ${r.extra} more was paid than needed, send it back.` : `Payment moved to ${to}`);
      c.closeSheet(); c.render();
    } catch (e) { c.busy(btn, false); c.toast(e.message); }
  };
}
