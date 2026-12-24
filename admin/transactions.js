// Payment control: every order as a transaction, verify TrxID, refund, reconcile by method.
let c;
let f = 'all', m = 'all', q = '';
const method = (o) => (o.payment === 'cod' || !o.payment ? 'Cash on delivery' : o.payMethod || (o.payment === 'gateway' ? 'Gateway' : 'Online'));
const state = (o) => {
  if (o.paymentStatus === 'refunded') return 'refunded';
  if (o.paymentStatus === 'failed') return 'failed';
  if (o.paymentStatus === 'moved') return 'moved';
  if (o.payment === 'cod' || !o.payment) return o.status === 'delivered' ? 'paid' : ['cancelled', 'returned'].includes(o.status) ? 'failed' : 'pending';
  if (o.paymentStatus === 'paid') return 'paid';
  return ['cancelled', 'returned'].includes(o.status) ? 'failed' : 'pending';
};
const LBL = { paid: 'Success', pending: 'Pending', failed: 'Failed', refunded: 'Refunded', moved: 'Moved' };
const CLS = { paid: 'paid', pending: 'pending', failed: 'cancelled', refunded: 'new', moved: 'new' };

function view() {
  const { esc, money } = c;
  const all = c.S.orders.map((o) => ({ o, s: state(o), m: method(o) }));
  const sum = (s) => all.filter((x) => x.s === s).reduce((t, x) => t + (Number(x.o.total) || 0), 0);
  const cnt = (s) => all.filter((x) => x.s === s).length;
  const methods = [...new Set(all.map((x) => x.m))];
  let list = all.filter((x) => (f === 'all' || x.s === f) && (m === 'all' || x.m === m));
  if (q) list = list.filter((x) => [x.o.orderId, x.o.name, x.o.phone, x.o.trxId, x.o.payFrom].some((v) => String(v || '').toLowerCase().includes(q.toLowerCase())));
  const by = {};
  all.forEach((x) => { const r = (by[x.m] = by[x.m] || { paid: 0, pending: 0, refunded: 0, n: 0 }); r.n++; if (x.s === 'paid') r.paid += Number(x.o.total) || 0; else if (x.s === 'pending') r.pending += Number(x.o.total) || 0; else if (x.s === 'refunded') r.refunded += Number(x.o.total) || 0; });
  const toVerify = all.filter((x) => x.s === 'pending' && x.o.payment === 'online').length;
  return `<div class="kps"><div class="kp"><span>Received</span><b>${money(sum('paid'))}</b><small class="muted">${cnt('paid')} payments</small></div><div class="kp"><span>Pending</span><b>${money(sum('pending'))}</b><small class="muted">${cnt('pending')} payments</small></div><div class="kp"><span>Failed</span><b>${cnt('failed')}</b></div><div class="kp"><span>Refunded</span><b>${money(sum('refunded'))}</b><small class="muted">${cnt('refunded')} refunds</small></div></div>
  ${toVerify ? `<div class="banner">${toVerify} mobile payment${toVerify > 1 ? 's need' : ' needs'} checking. Compare the TrxID with your bKash, Nagad or Rocket app, then mark it received.</div>` : ''}
  <section class="card p"><h2>Transactions <span class="muted">${list.length} of ${all.length}</span></h2>
  <div class="tools"><input id="trQ" type="search" placeholder="Search order, name, phone, TrxID" value="${esc(q)}"><select id="trF"><option value="all">All results</option>${Object.entries(LBL).map(([k, l]) => `<option value="${k}"${f === k ? ' selected' : ''}>${l}</option>`).join('')}</select><select id="trM"><option value="all">All methods</option>${methods.map((x) => `<option${m === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select><button class="btn sm" data-act="tr-csv">Export CSV</button></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Order</th><th>Method</th><th class="hm">TrxID</th><th class="hm">Date</th><th class="r">Amount</th><th>Result</th></tr></thead><tbody>${list.map((x) => `<tr data-act="tr-open" data-id="${esc(x.o.orderId)}"><td><b>${esc(x.o.orderId)}</b><small class="muted"> ${esc(x.o.name)}</small></td><td data-l="Method">${esc(x.m)}</td><td class="hm" data-l="TrxID">${esc(x.o.trxId || '-')}</td><td class="hm" data-l="Date">${esc(c.when(x.o.createdAt))}</td><td class="r" data-l="Amount"><b>${money(x.o.total)}</b></td><td><span class="pill ${CLS[x.s]}">${LBL[x.s]}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No transactions</b>Orders show up here with their payment result.</div>'}</section>
  <section class="card"><h2>Reconciliation by method <span class="muted">what you should see in each account</span></h2>${Object.entries(by).length ? `<div class="tw"><table class="rt"><thead><tr><th>Method</th><th>Orders</th><th class="r">Received</th><th class="r">Pending</th><th class="r">Refunded</th></tr></thead><tbody>${Object.entries(by).map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td data-l="Orders">${v.n}</td><td class="r" data-l="Received">${money(v.paid)}</td><td class="r" data-l="Pending">${money(v.pending)}</td><td class="r" data-l="Refunded">${money(v.refunded)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>Nothing yet</b></div>'}<p class="muted" style="padding:12px 20px">Check the Received column against the balance change in each wallet or bank. Cash on delivery counts as received once the order is delivered.</p></section>`;
}

function sheet(id) {
  const o = c.S.orders.find((x) => x.orderId === id); if (!o) return;
  const s = state(o), { esc, money } = c;
  c.openSheet('Payment ' + o.orderId, `
  <div class="card"><div class="actions" style="margin:0 0 12px"><span class="pill ${CLS[s]}">${LBL[s]}</span><span class="pill">${esc(method(o))}</span></div>
  <dl class="kv"><dt>Amount</dt><dd><b>${money(o.total)}</b></dd><dt>Customer</dt><dd>${esc(o.name)} · ${esc(o.phone)}</dd>${o.payFrom ? `<dt>Paid from</dt><dd>${esc(o.payFrom)}</dd>` : ''}${o.trxId ? `<dt>TrxID</dt><dd><b>${esc(o.trxId)}</b></dd>` : ''}<dt>Order status</dt><dd>${esc(c.STATUS[o.status] || o.status)}</dd>${o.refundNote ? `<dt>Refund note</dt><dd>${esc(o.refundNote)}</dd>` : ''}</dl></div>
  <div class="actions">${!c.S.role && s === 'pending' && o.payment !== 'cod' && o.payment ? `<button class="btn primary" data-act="tr-set" data-id="${esc(id)}" data-s="paid">TrxID matches, mark received</button><button class="btn danger" data-act="tr-set" data-id="${esc(id)}" data-s="failed">Mark failed</button>` : ''}
  ${!c.S.role && s === 'paid' ? `<button class="btn danger" data-act="tr-refund-ask" data-id="${esc(id)}">Refund</button>` : ''}${!c.S.role && s === 'failed' && o.payment && o.payment !== 'cod' ? `<button class="btn" data-act="tr-set" data-id="${esc(id)}" data-s="pending">Move back to pending</button>` : ''}
  <button class="btn" data-act="order" data-id="${esc(id)}">Open order</button></div>
  <div id="trRefund"></div>`);
}

export function init(ctx) {
  c = ctx;
  c.X.views.transactions = view;
  c.X.acts['tr-open'] = (el) => sheet(el.dataset.id);
  c.X.acts['tr-set'] = async (el) => {
    c.busy(el, true);
    const id = el.dataset.id, s = el.dataset.s;
    await c.db.updateOrder(id, { paymentStatus: s });
    c.S.orders.find((x) => x.orderId === id).paymentStatus = s;
    c.db.fireHooks('payment.' + s, { orderId: id });
    c.toast('Payment updated'); sheet(id); c.render();
  };
  c.X.acts['tr-refund-ask'] = (el) => {
    document.getElementById('trRefund').innerHTML = `<form id="refundForm" data-id="${c.esc(el.dataset.id)}" class="card"><h2>Refund</h2><label class="fld"><span>Reason and how you paid it back</span><textarea name="n" required placeholder="e.g. Product damaged, sent by bKash"></textarea></label><button class="btn danger" type="submit">Confirm refund</button></form>`;
  };
  c.X.forms.refundForm = async (form, btn) => {
    const id = form.dataset.id, n = new FormData(form).get('n').trim();
    const o = c.S.orders.find((x) => x.orderId === id);
    c.busy(btn, true);
    const patch = { paymentStatus: 'refunded', refundNote: n, refundedAt: Date.now() };
    await c.db.updateOrder(id, patch);
    Object.assign(o, patch);
    c.db.fireHooks('payment.refunded', { orderId: id });
    c.toast('Refund recorded'); sheet(id); c.render();
  };
  c.X.acts['tr-csv'] = () => c.csv('transactions-' + new Date().toISOString().slice(0, 10) + '.csv', [['Order', 'Date', 'Customer', 'Method', 'TrxID', 'Amount', 'Result'], ...c.S.orders.map((o) => [o.orderId, new Date(Number(o.createdAt)).toISOString(), o.name, method(o), o.trxId || '', o.total, LBL[state(o)]])]);
  document.addEventListener('input', (e) => { if (e.target.id === 'trQ') { q = e.target.value; const p = e.target.selectionStart; c.render(); const n = document.getElementById('trQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } } });
  document.addEventListener('change', (e) => { if (e.target.id === 'trF') { f = e.target.value; c.render(); } else if (e.target.id === 'trM') { m = e.target.value; c.render(); } });
}
