// Operations: real profit per order, expenses and P&L, order timeline and notes, invoice print, trash, lost carts, risk check, blocked numbers.
let c;
const DAY = 864e5;
const E_CATS = ['Ads', 'Rent', 'Salary', 'Packaging', 'Transport', 'Utilities', 'Other'];
let range = '30d';
const norm = (p) => String(p || '').replace(/[^\d]/g, '').replace(/^88/, '');
const live = (o) => !['cancelled', 'returned', 'refunded'].includes(o.status) && o.paymentStatus !== 'refunded';
const costOf = (i) => { const v = i.cost !== undefined ? Number(i.cost) : Number((c.S.products.find((p) => p.id === i.id) || {}).cost); return Number.isFinite(v) ? v : 0; };
export const cogs = (o) => (o.items || []).reduce((t, i) => t + costOf(i) * (Number(i.qty) || 0), 0);
export const profitOf = (o) => (Number(o.total) || 0) - cogs(o) - (Number(o.courierCost) || 0) - (Number(o.packingCost) || 0);
const missingCost = (o) => (o.items || []).some((i) => !costOf(i));

/* ---------- risk by phone, from your own orders ---------- */
export function risk(phone) {
  const n = norm(phone);
  const list = c.S.orders.filter((o) => norm(o.phone) === n);
  const ok = list.filter((o) => o.status === 'delivered').length;
  const bad = list.filter((o) => ['cancelled', 'returned'].includes(o.status)).length;
  const done = ok + bad;
  const rate = done ? Math.round((ok / done) * 100) : null;
  const level = (c.S.settings.blocked || []).map(norm).includes(n) ? 'blocked' : rate === null ? 'new' : rate >= 70 ? 'safe' : rate >= 40 ? 'warn' : 'high';
  return { n: list.length, ok, bad, rate, level };
}
const RISK = { safe: ['delivered', 'Safe'], warn: ['pending', 'Careful'], high: ['cancelled', 'High risk'], blocked: ['cancelled', 'Blocked'], new: ['new', 'No history'] };

/* ---------- customer risk: first thing in an order, readable at a glance ---------- */
const VERDICT = { safe: 'Most orders were received.', warn: 'Call and check before confirming.', high: 'Many orders failed. Ask for advance payment or do not send.', blocked: 'You blocked this number.', new: 'No finished order yet. Call to confirm.' };
function riskBox(o) {
  const { esc } = c;
  const r = risk(o.phone), [, lbl] = RISK[r.level];
  return `<div class="card risk ${r.level}"><div class="risk-top"><div class="risk-num">${r.rate === null ? '–' : r.rate + '%'}</div><div><small>Customer risk · your shop</small><b>${lbl}</b></div></div>
    <div class="risk-bar"><i style="width:${r.rate ?? 0}%"></i></div>
    <div class="risk-stats"><div><b>${r.n}</b><span>Orders</span></div><div><b class="ok">${r.ok}</b><span>Delivered</span></div><div><b class="no">${r.bad}</b><span>Failed</span></div></div>
    <p>${VERDICT[r.level]} <span class="muted">From your shop's orders only.</span></p>
    <button class="btn sm danger" data-act="ops-block" data-p="${esc(norm(o.phone))}">${r.level === 'blocked' ? 'Unblock this number' : 'Block this number'}</button></div>`;
}

/* ---------- order sheet extras: profit, notes, timeline, invoice ---------- */
function orderBox(o) {
  const { esc, money, when } = c;
  const p = profitOf(o);
  const tl = (o.timeline || []).slice().reverse();
  const notes = (o.notes || []).slice().reverse();
  return `<div class="card"><h2>Profit on this order <span class="muted">${money(p)}</span></h2>
    <dl class="kv"><dt>Customer paid</dt><dd>${money(o.total)}</dd><dt>Buying price</dt><dd>− ${money(cogs(o))}</dd><dt>Courier cost</dt><dd>− ${money(o.courierCost || 0)}</dd><dt>Packaging</dt><dd>− ${money(o.packingCost || 0)}</dd><dt><b>Profit</b></dt><dd><b style="color:${p < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(p)}</b></dd></dl>
    ${missingCost(o) ? '<p class="muted">Some products have no buying price, so profit looks higher than it is. Add buying prices in Products.</p>' : ''}
    <form id="costForm" data-id="${esc(o.orderId)}" class="row2"><label class="fld"><span>Courier cost (Tk)</span><input name="cc" type="number" min="0" value="${esc(o.courierCost || '')}"></label><label class="fld"><span>Packaging (Tk)</span><input name="pc" type="number" min="0" value="${esc(o.packingCost || '')}"></label><button class="btn sm" type="submit" style="grid-column:1/-1">Save costs</button></form></div>
  <div class="card"><h2>Team notes <span class="muted">customer cannot see these</span></h2>${notes.length ? notes.map((n) => `<p style="margin:0 0 8px"><small class="muted">${esc(when(n.at))}</small><br>${esc(n.t)}</p>`).join('') : '<p class="muted">No notes yet.</p>'}
    <form id="noteForm" data-id="${esc(o.orderId)}"><label class="fld"><textarea name="n" required placeholder="Write a note"></textarea></label><button class="btn sm" type="submit">Add note</button></form></div>
  <div class="card"><h2>Timeline</h2>${tl.length ? `<table class="tbl">${tl.map((t) => `<tr><td>${esc(t.t)}</td><td class="muted">${esc(when(t.at))}</td></tr>`).join('')}</table>` : '<p class="muted">Events appear here from now on.</p>'}</div>
  <div class="actions"><button class="btn" data-act="ops-invoice" data-id="${esc(o.orderId)}">Print invoice</button><button class="btn" data-act="ops-label" data-id="${esc(o.orderId)}">Print parcel label</button></div>`;
}
async function addEvent(o, t) {
  o.timeline = [...(o.timeline || []), { t, at: Date.now() }];
  await c.db.updateOrder(o.orderId, { timeline: o.timeline });
}
function printHtml(title, body) {
  const w = window.open('', '_blank');
  if (!w) { c.toast('Allow pop-ups to print', true); return; }
  w.document.write(`<!doctype html><title>${c.esc(title)}</title><style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:14px 0}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:left}td:last-child,th:last-child{text-align:right}.big{font-size:22px;font-weight:700}.box{border:2px solid #111;padding:14px;max-width:420px}@media print{button{display:none}}</style>${body}<p><button onclick="print()">Print</button></p>`);
  w.document.close(); w.focus();
}
function invoice(o) {
  const { esc, money, when } = c, site = c.CONFIG.siteName || 'Shop';
  printHtml('Invoice ' + o.orderId, `<h1>${esc(site)}</h1><div>${esc(c.CONFIG.address || '')} ${esc(c.CONFIG.hotline || '')}</div><h2>Invoice ${esc(o.orderId)}</h2><div>${esc(when(o.createdAt))}</div><p><b>${esc(o.name)}</b><br>${esc(o.phone)}<br>${esc(o.address)}</p>
  <table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${(o.items || []).map((i) => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${money(i.price * i.qty)}</td></tr>`).join('')}
  <tr><td colspan="2">Subtotal</td><td>${money(o.subtotal ?? o.total)}</td></tr>${o.discount ? `<tr><td colspan="2">Discount</td><td>− ${money(o.discount)}</td></tr>` : ''}<tr><td colspan="2">Delivery</td><td>${money(o.delivery)}</td></tr><tr><td colspan="2"><b>Total</b></td><td><b>${money(o.total)}</b></td></tr></table><p>Payment: ${o.payment === 'cod' || !o.payment ? 'Cash on delivery. Please pay ' + money(o.total) + ' to the courier.' : esc(o.payMethod || 'Online') + ' (' + esc(o.paymentStatus || '') + ')'}</p>`);
}
function label(o) {
  const { esc, money } = c;
  printHtml('Label ' + o.orderId, `<div class="box"><div>From: ${esc(c.CONFIG.siteName || '')} ${esc(c.CONFIG.hotline || '')}</div><hr><div class="big">${esc(o.name)}</div><div class="big">${esc(o.phone)}</div><p>${esc(o.address)}</p><hr><div>Order ${esc(o.orderId)}</div><div class="big">${o.payment === 'cod' || !o.payment ? 'COLLECT ' + money(o.total) : 'PAID'}</div>${o.courier && o.courier.trackingCode ? `<div>${esc(o.courier.name || '')} ${esc(o.courier.trackingCode)}</div>` : ''}</div>`);
}

/* ---------- finance page ---------- */
function bounds() {
  const now = Date.now(), t0 = new Date().setHours(0, 0, 0, 0), d = new Date();
  return { '7d': [t0 - 6 * DAY, now], '30d': [t0 - 29 * DAY, now], month: [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), now], lastmonth: [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime() - 1], year: [new Date(d.getFullYear(), 0, 1).getTime(), now] }[range];
}
function finance() {
  const { esc, money } = c;
  const [from, to] = bounds();
  const ok = c.S.orders.filter((o) => live(o) && o.createdAt >= from && o.createdAt <= to);
  const rev = ok.reduce((t, o) => t + (Number(o.total) || 0), 0);
  const cg = ok.reduce((t, o) => t + cogs(o), 0), cc = ok.reduce((t, o) => t + (Number(o.courierCost) || 0), 0), pk = ok.reduce((t, o) => t + (Number(o.packingCost) || 0), 0);
  const ex = c.S.expenses.filter((e) => e.at >= from && e.at <= to);
  const exT = ex.reduce((t, e) => t + (Number(e.amount) || 0), 0);
  // a returned parcel still cost courier and packaging
  const lost = c.S.orders.filter((o) => o.status === 'returned' && o.createdAt >= from && o.createdAt <= to).reduce((t, o) => t + (Number(o.courierCost) || 0) + (Number(o.packingCost) || 0), 0);
  const net = rev - cg - cc - pk - exT - lost;
  const byCat = {}; ex.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount); });
  const prod = {};
  ok.forEach((o) => (o.items || []).forEach((i) => { const r = (prod[i.name] = prod[i.name] || { q: 0, p: 0 }); r.q += Number(i.qty) || 0; r.p += ((Number(i.price) || 0) - costOf(i)) * (Number(i.qty) || 0); }));
  const pr = Object.entries(prod).sort((a, b) => b[1].p - a[1].p);
  const row = (l, v, bold) => `<tr><td>${bold ? '<b>' + l + '</b>' : l}</td><td>${bold ? '<b>' + v + '</b>' : v}</td></tr>`;
  return `<section class="card"><div class="tools" style="border:0"><select id="finR">${[['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year']].map(([k, l]) => `<option value="${k}"${range === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div></section>
  <div class="kps"><div class="kp"><span>Sales</span><b>${money(rev)}</b></div><div class="kp"><span>Expenses</span><b>${money(exT)}</b></div><div class="kp"><span>Real profit</span><b style="color:${net < 0 ? 'var(--bad)' : 'var(--ok)'}">${money(net)}</b></div><div class="kp"><span>Margin</span><b>${rev ? Math.round((net / rev) * 100) : 0}%</b></div></div>
  <div class="dg mid"><section class="card"><h2>Profit and loss</h2><table class="tbl" style="margin:0 20px 16px;width:calc(100% - 40px)">${row('Sales (including delivery charges)', money(rev))}${row('Buying price of products', '− ' + money(cg))}${lost ? row('Lost on returned parcels', '− ' + money(lost)) : ''}${row('Courier cost', '− ' + money(cc))}${row('Packaging', '− ' + money(pk))}${row('Expenses (ads, rent, salary…)', '− ' + money(exT))}${row('Real profit', money(net), true)}</table>
  ${ok.some(missingCost) ? '<p class="muted" style="padding:0 20px 16px">Some sold products have no buying price, so profit looks higher than it is.</p>' : ''}</section>
  <section class="card"><h2>Expenses by type</h2>${Object.keys(byCat).length ? Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar-row"><span>${esc(k)}</span><span>${money(v)}</span><div class="tr"><i style="width:${Math.round((v / exT) * 100)}%"></i></div></div>`).join('') : '<div class="empty"><b>No expenses</b>Add ads, rent or salary.</div>'}</section></div>
  <section class="card p"><h2>Expense log</h2><div class="tools"><button class="btn primary sm" data-act="ex-new">+ Add expense</button></div>${ex.length ? `<div class="tw"><table class="rt"><thead><tr><th>What</th><th>Type</th><th class="hm">Date</th><th class="r">Amount</th><th></th></tr></thead><tbody>${ex.slice().sort((a, b) => b.at - a.at).map((e) => `<tr><td><b>${esc(e.title)}</b></td><td data-l="Type">${esc(e.category)}</td><td class="hm" data-l="Date">${esc(new Date(e.at).toLocaleDateString('en-GB'))}</td><td class="r" data-l="Amount">${money(e.amount)}</td><td class="r"><button class="btn sm danger" data-act="ex-del" data-id="${esc(e.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No expenses in this period</b></div>'}</section>
  <section class="card"><h2>Profit by product <span class="muted">best first</span></h2>${pr.length ? `<div class="tw"><table class="rt"><thead><tr><th>Product</th><th>Sold</th><th class="r">Profit</th></tr></thead><tbody>${pr.map(([n, v]) => `<tr><td><b>${esc(n)}</b></td><td data-l="Sold">${v.q}</td><td class="r" data-l="Profit"><b style="color:${v.p <= 0 ? 'var(--bad)' : 'var(--ok)'}">${money(v.p)}</b></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No sales in this period</b></div>'}</section>`;
}

/* ---------- lost carts ---------- */
function abandoned() {
  const { esc, money } = c;
  const list = c.S.abandoned.filter((a) => !c.S.orders.some((o) => norm(o.phone) === norm(a.phone) && o.createdAt >= a.updatedAt - 60000)).sort((a, b) => b.updatedAt - a.updatedAt);
  return `<section class="card p"><h2>Lost carts <span class="muted">${list.length}</span></h2><div class="tools"><span class="muted">A customer typed a phone number at checkout but has not ordered. Call them, and press Create order if they agree. Once they order, they leave this list.</span></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Customer</th><th>Cart</th><th class="r">Value</th><th class="hm">When</th><th></th></tr></thead><tbody>${list.map((a) => `<tr><td><div class="who"><span class="av">${esc(c.initials(a.name || a.phone))}</span><div><b>${esc(a.name || 'No name')}</b><small>${esc(a.phone)}${a.contacted ? ' · contacted' : ''}</small></div></div></td><td data-l="Cart">${(a.items || []).map((i) => esc(i.name) + ' ×' + i.qty).join(', ')}</td><td class="r" data-l="Value"><b>${money(a.total)}</b></td><td class="hm" data-l="When">${esc(c.ago(a.updatedAt))}</td><td class="r"><a class="btn sm" href="tel:${esc(a.phone)}">Call</a> <button class="btn sm primary" data-act="ab-order" data-id="${esc(a.id)}">Create order</button> <button class="btn sm" data-act="ab-done" data-id="${esc(a.id)}">${a.contacted ? 'Undo' : 'Contacted'}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No lost carts</b>They show up here when someone leaves checkout.</div>'}</section>`;
}

/* ---------- trash ---------- */
function trash() {
  const { esc, money } = c;
  const keep = Date.now() - 30 * DAY;
  const list = c.S.trash.filter((t) => t.deletedAt >= keep).sort((a, b) => b.deletedAt - a.deletedAt);
  return `<section class="card p"><h2>Trash <span class="muted">${list.length}</span></h2>${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Order</th><th>Customer</th><th class="r">Total</th><th class="hm">Deleted</th><th></th></tr></thead><tbody>${list.map((t) => `<tr><td><b>${esc(t.orderId)}</b></td><td data-l="Customer">${esc(t.name)} · ${esc(t.phone)}</td><td class="r" data-l="Total">${money(t.total)}</td><td class="hm" data-l="Deleted">${esc(c.ago(t.deletedAt))}</td><td class="r"><button class="btn sm primary" data-act="tr-restore" data-id="${esc(t.id)}">Restore</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>Trash is empty</b>Deleted orders stay here for 30 days.</div>'}</section>`;
}

export function init(ctx) {
  c = ctx;
  c.S.expenses = []; c.S.abandoned = []; c.S.trash = [];
  c.X.load.push(['expenses', () => c.db.colList('expenses')], ['abandoned', () => c.db.colList('abandoned')], ['trash', () => c.db.colList('trash')]);
  if (c.S.loaded) setTimeout(() => c.loadAll(), 0);
  c.X.views.finance = finance; c.X.views.abandoned = abandoned; c.X.views.trash = trash;
  c.X.orderTop.unshift(riskBox);
  c.X.orderExtra.unshift(orderBox);
  c.X.beforeDelete = async (o) => { if (o) { const id = await c.db.colSave('trash', o.orderId, { ...o, deletedAt: Date.now() }); c.S.trash.unshift({ ...o, id, deletedAt: Date.now() }); } };
  const prev = c.X.onStatus;
  c.X.onStatus = async (o, now, was) => { if (prev) await prev(o, now, was); if (was !== now) await addEvent(o, 'Status: ' + (c.STATUS[was] || was) + ' → ' + (c.STATUS[now] || now)); };
  c.X.acts['ops-invoice'] = (el) => invoice(c.S.orders.find((o) => o.orderId === el.dataset.id));
  c.X.acts['ops-label'] = (el) => label(c.S.orders.find((o) => o.orderId === el.dataset.id));
  c.X.acts['ops-block'] = async (el) => {
    const n = el.dataset.p, cur = (c.S.settings.blocked || []).map(norm);
    const next = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n];
    await c.db.saveSettings({ blocked: next }); c.S.settings.blocked = next;
    c.toast(cur.includes(n) ? 'Number unblocked' : 'Number blocked. Checkout will refuse it.');
    const id = document.querySelector('#costForm') && document.querySelector('#costForm').dataset.id; if (id) c.orderSheet(id);
  };
  c.X.forms.costForm = async (form, btn) => {
    const o = c.S.orders.find((x) => x.orderId === form.dataset.id), f = Object.fromEntries(new FormData(form));
    c.busy(btn, true);
    const patch = { courierCost: Number(f.cc) || 0, packingCost: Number(f.pc) || 0 };
    await c.db.updateOrder(o.orderId, patch); Object.assign(o, patch);
    c.toast('Costs saved'); c.orderSheet(o.orderId);
  };
  c.X.forms.noteForm = async (form, btn) => {
    const o = c.S.orders.find((x) => x.orderId === form.dataset.id), t = new FormData(form).get('n').trim();
    if (!t) return;
    c.busy(btn, true);
    o.notes = [...(o.notes || []), { t, at: Date.now() }];
    await c.db.updateOrder(o.orderId, { notes: o.notes });
    c.toast('Note added'); c.orderSheet(o.orderId);
  };
  c.X.actions.finance = '';
  c.X.acts['ex-new'] = () => c.openSheet('Add expense', `<form id="exForm"><label class="fld"><span>What for</span><input name="title" required placeholder="e.g. Facebook ads"></label><div class="row2"><label class="fld"><span>Amount (Tk)</span><input name="amount" type="number" min="1" required></label><label class="fld"><span>Type</span><select name="category">${E_CATS.map((x) => `<option>${x}</option>`).join('')}</select></label></div><label class="fld"><span>Date</span><input name="date" type="date" required value="${new Date().toISOString().slice(0, 10)}"></label><button class="btn primary" type="submit">Save expense</button></form>`);
  c.X.forms.exForm = async (form, btn) => {
    const f = Object.fromEntries(new FormData(form));
    const rec = { title: f.title.trim(), amount: Number(f.amount), category: f.category, at: new Date(f.date + 'T12:00:00').getTime() };
    c.busy(btn, true);
    rec.id = await c.db.colSave('expenses', '', rec); c.S.expenses.unshift(rec);
    c.toast('Expense saved'); c.closeSheet(); c.render();
  };
  c.X.acts['ex-del'] = async (el) => { await c.db.colDelete('expenses', el.dataset.id); c.S.expenses = c.S.expenses.filter((e) => e.id !== el.dataset.id); c.toast('Deleted'); c.render(); };
  c.X.acts['ab-done'] = async (el) => { const a = c.S.abandoned.find((x) => x.id === el.dataset.id); a.contacted = !a.contacted; await c.db.colSave('abandoned', a.id, { contacted: a.contacted }); c.render(); };
  c.X.acts['ab-order'] = (el) => { const a = c.S.abandoned.find((x) => x.id === el.dataset.id); c.openCall({ phone: a.phone, name: a.name, items: a.items }); };
  c.X.acts['tr-restore'] = async (el) => {
    const t = c.S.trash.find((x) => x.id === el.dataset.id), { id, deletedAt, ...o } = t;
    await c.db.placeOrder(o); await c.db.colDelete('trash', id);
    c.S.orders.unshift(o); c.S.trash = c.S.trash.filter((x) => x.id !== id);
    c.toast('Order restored'); c.render();
  };
  document.addEventListener('change', (e) => { if (e.target.id === 'finR') { range = e.target.value; c.render(); } });
}
