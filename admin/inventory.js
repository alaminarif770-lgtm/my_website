// Inventory and warehouse: opt-in stock per product, adjustments, alerts, suppliers, warehouses, purchases, valuation.
let c;
let tab = 'stock', q = '';
const tracked = (p) => !!p.trackStock;
const low = (p) => tracked(p) && Number(p.stock) > 0 && Number(p.stock) <= (Number(p.lowStock) || 5);
const sold30 = (p) => { const from = Date.now() - 30 * 864e5; return c.S.orders.filter((o) => Number(o.createdAt) >= from && !['cancelled', 'returned'].includes(o.status)).reduce((t, o) => t + (o.items || []).filter((i) => i.id === p.id).reduce((a, i) => a + (Number(i.qty) || 0), 0), 0); };
const lasts = (p) => { const s = sold30(p); return s ? Math.floor((Number(p.stock) || 0) / (s / 30)) : null; };
const out = (p) => tracked(p) && Number(p.stock) <= 0;

async function setStock(p, delta, reason, ref) {
  const stock = (Number(p.stock) || 0) + delta;
  await c.db.saveProduct({ id: p.id, stock });
  p.stock = stock;
  const rec = { productId: p.id, name: p.name, delta, after: stock, reason, ref: ref || '', createdAt: Date.now() };
  rec.id = await c.db.colSave('stockLog', '', rec);
  c.S.stockLog.unshift(rec);
}

function view() {
  const { esc, money } = c;
  const P = c.S.products;
  const T = P.filter(tracked);
  const cost = T.reduce((t, p) => t + (Number(p.stock) || 0) * (Number(p.cost) || 0), 0);
  const retail = T.reduce((t, p) => t + (Number(p.stock) || 0) * (Number(p.price) || 0), 0);
  const tabs = [['stock', 'Stock'], ['purchases', 'Purchases'], ['suppliers', 'Suppliers'], ['warehouses', 'Warehouses'], ['history', 'History']];
  const head = `<div class="kps"><div class="kp"><span>Tracked products</span><b>${T.length}</b><small class="muted">of ${P.length}</small></div><div class="kp"><span>Low stock</span><b>${P.filter(low).length}</b></div><div class="kp"><span>Out of stock</span><b>${P.filter(out).length}</b></div><div class="kp"><span>Stock value (at cost)</span><b>${money(cost)}</b><small class="muted">Sale value ${money(retail)}</small></div></div>
  <div class="tools" style="background:#fff;margin-bottom:16px;border:1px solid var(--line)">${tabs.map(([k, l]) => `<button class="btn sm${tab === k ? ' primary' : ''}" data-act="inv-tab" data-t="${k}">${l}</button>`).join('')}</div>`;
  if (tab === 'stock') {
    const alerts = P.filter((p) => low(p) || out(p));
    const list = P.filter((p) => !q || [p.name, p.sku, p.category].some((v) => String(v || '').toLowerCase().includes(q.toLowerCase())));
    return head + (alerts.length ? `<div class="banner bad">${alerts.slice(0, 5).map((p) => esc(p.name) + (out(p) ? ' is out of stock' : ' is running low (' + p.stock + ' left)')).join('<br>')}</div>` : '') +
    (T.filter((p) => Number(p.stock) > 0 && !sold30(p)).length ? `<div class="banner">Not selling in 30 days: ${T.filter((p) => Number(p.stock) > 0 && !sold30(p)).slice(0, 5).map((p) => esc(p.name)).join(', ')}</div>` : '') + `<section class="card p"><h2>Stock <span class="muted">turn on tracking per product, inside the product</span></h2><div class="tools"><input id="invQ" type="search" placeholder="Search product or SKU" value="${esc(q)}"><button class="btn sm" data-act="inv-csv">Export CSV</button></div>
    ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Product</th><th class="hm">SKU</th><th class="hm">Location</th><th>Stock</th><th class="hm">Sold 30 days</th><th class="hm">Lasts</th><th class="r hm">Value</th></tr></thead><tbody>${list.map((p) => `<tr data-act="inv-adj" data-id="${esc(p.id)}"><td><div class="who"><img class="av" src="${esc((p.images && p.images[0]) || p.image || '')}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.category || '')}</small></div></div></td><td class="hm" data-l="SKU">${esc(p.sku || '-')}</td><td class="hm" data-l="Location">${esc(p.warehouse || '-')}</td><td data-l="Stock">${tracked(p) ? `<span class="pill ${out(p) ? 'cancelled' : low(p) ? 'pending' : 'delivered'}">${out(p) ? 'Out' : p.stock + (low(p) ? ' · low' : '')}</span>` : '<span class="pill">Not tracked</span>'}</td><td class="hm" data-l="Sold 30 days">${sold30(p)}</td><td class="hm" data-l="Lasts">${tracked(p) && lasts(p) !== null ? lasts(p) + ' days' + (Math.max(0, sold30(p) - (Number(p.stock) || 0)) ? ' · order ' + (sold30(p) - (Number(p.stock) || 0)) : '') : '-'}</td><td class="r hm" data-l="Value">${tracked(p) ? money((Number(p.stock) || 0) * (Number(p.cost) || 0)) : '-'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No products</b>Add products first.</div>'}</section>`;
  }
  if (tab === 'purchases') return head + `<section class="card p"><h2>Purchases <span class="muted">stock you bought</span></h2><div class="tools"><button class="btn primary sm" data-act="inv-newpur">+ Record purchase</button></div>${c.S.purchases.length ? `<div class="tw"><table class="rt"><thead><tr><th>Product</th><th>Supplier</th><th>Qty</th><th class="r">Cost each</th><th class="hm">Date</th></tr></thead><tbody>${c.S.purchases.slice().sort((a, b) => b.createdAt - a.createdAt).map((x) => `<tr><td><b>${esc(x.name)}</b></td><td data-l="Supplier">${esc(x.supplier || '-')}</td><td data-l="Qty">${x.qty}</td><td class="r" data-l="Cost each">${money(x.unitCost)}</td><td class="hm" data-l="Date">${esc(c.when(x.createdAt))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No purchases yet</b>Recording a purchase adds stock and saves the buying price.</div>'}</section>`;
  const simple = (k, title, fields) => `<section class="card p"><h2>${title}</h2><div class="tools"><button class="btn primary sm" data-act="inv-new" data-k="${k}">+ Add</button></div>${c.S[k].length ? `<div class="tw"><table class="rt"><thead><tr>${fields.map((f) => `<th>${f[1]}</th>`).join('')}<th>Products</th></tr></thead><tbody>${c.S[k].map((x) => `<tr data-act="inv-edit" data-k="${k}" data-id="${esc(x.id)}">${fields.map((f, i) => `<td data-l="${f[1]}">${i === 0 ? '<b>' : ''}${esc(x[f[0]] || '-')}${i === 0 ? '</b>' : ''}</td>`).join('')}<td data-l="Products">${P.filter((p) => (k === 'suppliers' ? p.supplier : p.warehouse) === x.name).length}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><b>Nothing here yet</b>Press Add.</div>`}</section>`;
  if (tab === 'suppliers') return head + simple('suppliers', 'Suppliers', [['name', 'Name'], ['phone', 'Phone'], ['note', 'Note']]);
  if (tab === 'warehouses') return head + simple('warehouses', 'Warehouses', [['name', 'Name'], ['address', 'Address']]);
  return head + `<section class="card p"><h2>Stock history</h2>${c.S.stockLog.length ? `<div class="tw"><table class="rt"><thead><tr><th>Product</th><th>Change</th><th>After</th><th>Reason</th><th class="hm">When</th></tr></thead><tbody>${c.S.stockLog.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 200).map((x) => `<tr><td><b>${esc(x.name)}</b></td><td data-l="Change"><span class="pill ${x.delta < 0 ? 'cancelled' : 'delivered'}">${x.delta > 0 ? '+' : ''}${x.delta}</span></td><td data-l="After">${x.after}</td><td data-l="Reason">${esc(x.reason)}${x.ref ? ' ' + esc(x.ref) : ''}</td><td class="hm" data-l="When">${esc(c.when(x.createdAt))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No stock changes yet</b></div>'}</section>`;
}

function adjSheet(id) {
  const p = c.S.products.find((x) => x.id === id); if (!p) return;
  c.openSheet(p.name, `<form id="adjForm" data-id="${c.esc(id)}">
  ${tracked(p) ? `<p>In stock now: <b>${p.stock}</b></p>
  <div class="row2"><label class="fld"><span>Change (use − to remove)</span><input name="d" type="number" step="1" required placeholder="e.g. 10 or -2"></label><label class="fld"><span>Reason</span><select name="r">${['Restock', 'Damaged', 'Lost', 'Returned by customer', 'Count correction'].map((x) => `<option>${x}</option>`).join('')}</select></label></div>
  <button class="btn primary" type="submit">Update stock</button>` : '<p class="muted">Stock is not tracked for this product, so it always shows as available. Start tracking to count it and show Out of stock in the shop.</p><button class="btn primary" type="button" data-act="inv-track" data-id="' + c.esc(id) + '">Start tracking</button>'}
  <button class="btn" type="button" data-act="editprod" data-id="${c.esc(id)}">Edit product</button></form>`);
}
function simpleSheet(k, id) {
  const x = c.S[k].find((y) => y.id === id) || {};
  const w = k === 'warehouses';
  c.openSheet((id ? 'Edit ' : 'New ') + (w ? 'warehouse' : 'supplier'), `<form id="simpleForm" data-k="${k}" data-id="${c.esc(id || '')}"><label class="fld"><span>Name</span><input name="name" required value="${c.esc(x.name || '')}"></label>
  ${w ? `<label class="fld"><span>Address</span><input name="address" value="${c.esc(x.address || '')}"></label>` : `<label class="fld"><span>Phone</span><input name="phone" value="${c.esc(x.phone || '')}"></label><label class="fld"><span>Note</span><input name="note" value="${c.esc(x.note || '')}"></label>`}
  <div class="actions"><button class="btn primary" type="submit">Save</button>${id ? `<button class="btn danger" type="button" data-act="inv-del" data-k="${k}" data-id="${c.esc(id)}">Delete</button>` : ''}</div></form>`);
}

export function init(ctx) {
  c = ctx;
  c.X.views.inventory = view;
  c.adjustStock = setStock;
  c.X.acts['inv-tab'] = (el) => { tab = el.dataset.t; c.render(); };
  c.X.acts['inv-adj'] = (el) => adjSheet(el.dataset.id);
  c.X.acts['inv-track'] = async (el) => { await c.db.saveProduct({ id: el.dataset.id, trackStock: true, stock: 0 }); await c.refreshProducts(); c.toast('Tracking on. Add your stock now.'); adjSheet(el.dataset.id); c.render(); };
  c.X.acts['inv-new'] = (el) => simpleSheet(el.dataset.k, '');
  c.X.acts['inv-edit'] = (el) => simpleSheet(el.dataset.k, el.dataset.id);
  c.X.acts['inv-del'] = async (el) => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; }
    await c.db.colDelete(el.dataset.k, el.dataset.id); c.S[el.dataset.k] = c.S[el.dataset.k].filter((x) => x.id !== el.dataset.id); c.closeSheet(); c.render();
  };
  c.X.acts['inv-csv'] = () => c.csv('stock-' + new Date().toISOString().slice(0, 10) + '.csv', [['Product', 'SKU', 'Category', 'Tracked', 'Stock', 'Buying price', 'Selling price', 'Warehouse', 'Supplier'], ...c.S.products.map((p) => [p.name, p.sku || '', p.category || '', tracked(p) ? 'yes' : 'no', tracked(p) ? p.stock : '', p.cost || '', p.price, p.warehouse || '', p.supplier || ''])]);
  c.X.acts['inv-newpur'] = () => {
    const P = c.S.products;
    c.openSheet('Record purchase', `<form id="purForm"><label class="fld"><span>Product</span><select name="p" required><option value="">Choose product</option>${P.map((p) => `<option value="${c.esc(p.id)}">${c.esc(p.name)}</option>`).join('')}</select></label>
    <label class="fld"><span>Supplier</span><input name="s" list="supL" placeholder="Supplier name"><datalist id="supL">${c.S.suppliers.map((x) => `<option value="${c.esc(x.name)}">`).join('')}</datalist></label>
    <div class="row2"><label class="fld"><span>Quantity</span><input name="q" type="number" min="1" required></label><label class="fld"><span>Buying price each (Tk)</span><input name="c" type="number" min="0" required></label></div>
    <p class="muted">Stock tracking turns on for this product and the buying price is saved for profit reports.</p><button class="btn primary" type="submit">Save purchase</button></form>`);
  };
  c.X.forms.purForm = async (form, btn) => {
    const f = Object.fromEntries(new FormData(form)), p = c.S.products.find((x) => x.id === f.p);
    const qn = Math.max(1, Number(f.q) || 0), uc = Number(f.c) || 0;
    c.busy(btn, true);
    if (!p.trackStock) { await c.db.saveProduct({ id: p.id, trackStock: true }); p.trackStock = true; p.stock = Number(p.stock) || 0; }
    await c.db.saveProduct({ id: p.id, cost: uc, ...(f.s ? { supplier: f.s.trim() } : {}) });
    p.cost = uc; if (f.s) p.supplier = f.s.trim();
    await setStock(p, qn, 'Purchase');
    const rec = { productId: p.id, name: p.name, supplier: (f.s || '').trim(), qty: qn, unitCost: uc, createdAt: Date.now() };
    rec.id = await c.db.colSave('purchases', '', rec); c.S.purchases.unshift(rec);
    c.toast('Purchase saved, stock updated'); c.closeSheet(); c.render();
  };
  c.X.forms.adjForm = async (form, btn) => {
    const p = c.S.products.find((x) => x.id === form.dataset.id), f = Object.fromEntries(new FormData(form));
    const d = Math.trunc(Number(f.d)); if (!d) { c.toast('Enter a number', true); return; }
    c.busy(btn, true); await setStock(p, d, f.r); c.toast('Stock updated'); c.closeSheet(); c.render();
  };
  c.X.forms.simpleForm = async (form, btn) => {
    const k = form.dataset.k, f = Object.fromEntries(new FormData(form));
    c.busy(btn, true);
    const id = await c.db.colSave(k, form.dataset.id || '', f);
    const i = c.S[k].findIndex((x) => x.id === id);
    if (i >= 0) c.S[k][i] = { ...f, id }; else c.S[k].unshift({ ...f, id });
    c.toast('Saved'); c.closeSheet(); c.render();
  };
  /* Deduct when an order is confirmed, put back when it is cancelled or reopened. Only tracked products are touched. */
  c.X.onStatus = async (order, now) => {
    if (now === 'hold') return; // waiting: the goods stay set aside
    const want = ['confirmed', 'shipped', 'delivered'].includes(now);
    if (want && !order.stockDeducted) {
      for (const i of order.items || []) { const p = c.S.products.find((x) => x.id === i.id); if (p && tracked(p)) await setStock(p, -(Number(i.qty) || 0), 'Order', order.orderId); }
      order.stockDeducted = true; await c.db.updateOrder(order.orderId, { stockDeducted: true });
    } else if (!want && order.stockDeducted) {
      for (const i of order.items || []) { const p = c.S.products.find((x) => x.id === i.id); if (p && tracked(p)) await setStock(p, Number(i.qty) || 0, now === 'returned' ? 'Order returned' : 'Order cancelled', order.orderId); }
      order.stockDeducted = false; await c.db.updateOrder(order.orderId, { stockDeducted: false });
    }
  };
  document.addEventListener('input', (e) => { if (e.target.id === 'invQ') { q = e.target.value; const p = e.target.selectionStart; c.render(); const n = document.getElementById('invQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } } });
}
