// Admin panel (English). Talks to the same data layer as the shop: ../js/db.js
import { CONFIG } from '../js/config.js?v=20261220091834';
import * as db from '../js/db.js?v=20261220091834';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('en-US');
const money = (n) => (CONFIG.currency || 'Tk ') + num(n);
const when = (ts) => {
  const d = ts && ts.toDate ? ts.toDate() : new Date(ts);
  return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const dayKey = (ts) => new Date(ts).toISOString().slice(0, 10);
const STATUS = { new: 'New', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];

const S = { products: [], orders: [], users: [], coupons: [], messages: [], settings: {}, errors: {}, loaded: false };

/* ---------- small helpers ---------- */
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (bad ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), 2600);
}
const busy = (btn, on) => {
  if (!btn) return;
  btn.disabled = on;
  if (on) { btn.dataset.t = btn.innerHTML; btn.innerHTML = '<span class="spin"></span>'; } else if (btn.dataset.t) btn.innerHTML = btn.dataset.t;
};
const errCode = (e) => (e && (e.code || e.message)) || 'error';

function openSheet(title, body) {
  $('#sheet').innerHTML = `<div class="sheet-h"><h2>${esc(title)}</h2><button type="button" data-close aria-label="Close">✕</button></div><div class="sheet-b">${body}</div>`;
  $('#sheet').hidden = false;
  $('#sheetBack').hidden = false;
  $('#sheet').scrollTop = 0;
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  $('#sheet').hidden = true;
  $('#sheetBack').hidden = true;
  document.body.style.overflow = '';
}
$('#sheetBack').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeSheet());

/* ---------- login ---------- */
$('#emailField').hidden = db.isDemo;
$('#lEmail').required = !db.isDemo;
$('#loginHint').textContent = db.isDemo ? 'Demo mode: enter the demo password from js/config.js (demoAdminPassword).' : 'Sign in with the admin email and password you created in Firebase Authentication.';
$('#demoTag').hidden = !db.isDemo;

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr');
  err.hidden = true;
  busy($('#loginBtn'), true);
  try {
    await db.login($('#lEmail').value.trim(), $('#lPass').value);
    $('#lPass').value = '';
  } catch (ex) {
    err.textContent = 'Email or password is wrong.';
    err.hidden = false;
  }
  busy($('#loginBtn'), false);
});
$('#logoutBtn').addEventListener('click', () => db.logout());

db.onAuth(async (user) => {
  if (user && !db.isDemo && !db.adminEmailOk(user.email)) {
    $('#loginErr').textContent = 'This account is not allowed to use the admin panel.';
    $('#loginErr').hidden = false;
    await db.logout();
    return;
  }
  $('#loginView').hidden = !!user;
  $('#appView').hidden = !user;
  if (user) {
    S.user = user;
    route();
    await loadAll();
  }
});

/* ---------- data ---------- */
async function loadAll() {
  S.loaded = false;
  render();
  const jobs = {
    products: db.getProducts(true),
    orders: db.getOrders(),
    users: db.getUsers(),
    coupons: db.adminGetCoupons(),
    messages: db.getMessages(),
    settings: db.getAllSettings()
  };
  S.errors = {};
  await Promise.all(
    Object.entries(jobs).map(async ([k, p]) => {
      try { S[k] = await p; } catch (e) { S.errors[k] = errCode(e); console.warn(k, e); }
    })
  );
  S.products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  S.loaded = true;
  render();
}

/* ---------- router ---------- */
const TABS = [
  ['dashboard', 'Dashboard'], ['orders', 'Orders'], ['products', 'Products'], ['categories', 'Categories'],
  ['customers', 'Customers'], ['coupons', 'Coupons'], ['messages', 'Messages'], ['settings', 'Settings']
];
const cur = () => (location.hash.slice(1).split('/')[0] || 'dashboard');
function route() {
  if (!TABS.some(([k]) => k === cur())) location.hash = '#dashboard';
  render();
}
addEventListener('hashchange', () => { closeSheet(); route(); scrollTo(0, 0); });

const newOrders = () => S.orders.filter((o) => o.status === 'new').length;
const unreadMsgs = () => S.messages.filter((m) => !m.read).length;

function paintTabs() {
  const badge = { orders: newOrders(), messages: unreadMsgs() };
  $('#tabs').innerHTML = TABS.map(([k, l]) => `<a href="#${k}"${cur() === k ? ' aria-current="page"' : ''}>${l}${badge[k] ? `<span class="dot">${badge[k]}</span>` : ''}</a>`).join('');
}

function render() {
  if ($('#appView').hidden) return;
  paintTabs();
  const v = $('#view');
  const k = cur();
  const errs = Object.entries(S.errors).filter(([e]) => ({ dashboard: 1 }[k] || e === k || (k === 'categories' && e === 'products') || (k === 'customers' && (e === 'users' || e === 'orders'))));
  const errHtml = errs.length ? `<div class="banner bad"><b>Could not load: ${errs.map(([e, c]) => `${e} (${esc(c)})`).join(', ')}.</b> If this says permission-denied, check the Firestore rules and sign in with the admin email. <button class="btn sm" data-act="reload" style="margin-left:8px">Retry</button></div>` : '';
  const warn = !db.isDemo && !CONFIG.adminEmail ? '<div class="banner"><b>Security:</b> <code>adminEmail</code> is empty in js/config.js, so any signed-in customer can open this panel. Set it, and secure the Firestore rules (firestore.rules.secure).</div>' : '';
  if (!S.loaded) { v.innerHTML = '<div class="skel"></div>'.repeat(5); return; }
  v.innerHTML = warn + errHtml + ({ dashboard, orders, products, categories, customers, coupons, messages, settings }[k] || dashboard)();
}

/* ======================= DASHBOARD ======================= */
function dashboard() {
  const live = S.orders.filter((o) => o.status !== 'cancelled');
  const revenue = live.reduce((t, o) => t + (Number(o.total) || 0), 0);
  const today = dayKey(Date.now());
  const todayN = S.orders.filter((o) => o.createdAt && dayKey(o.createdAt) === today).length;
  const pendingPay = S.orders.filter((o) => o.payment === 'online' && o.paymentStatus === 'pending' && o.status !== 'cancelled');
  const days = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); return { key: dayKey(d), label: d.toLocaleDateString('en-GB', { weekday: 'short' }), n: 0 }; });
  S.orders.forEach((o) => { const d = days.find((x) => o.createdAt && x.key === dayKey(o.createdAt)); if (d) d.n++; });
  const max = Math.max(1, ...days.map((d) => d.n));
  const sold = {};
  live.forEach((o) => (o.items || []).forEach((i) => { sold[i.name] = (sold[i.name] || 0) + (Number(i.qty) || 0); }));
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const recent = S.orders.slice(0, 5);
  return `<div class="head"><h1>Dashboard</h1><button class="btn sm" data-act="reload">Refresh</button></div>
  <div class="grid">
    <a class="kpi k2" href="#orders" data-filter="new"><b>${newOrders()}</b><span>New orders to confirm</span></a>
    <div class="kpi"><b>${todayN}</b><span>Orders today</span></div>
    <div class="kpi k3"><b>${money(revenue)}</b><span>Sales (excl. cancelled)</span></div>
    <a class="kpi k4" href="#orders" data-filter="pay"><b>${pendingPay.length}</b><span>Payments to verify</span></a>
    <a class="kpi k5" href="#products"><b>${S.products.length}</b><span>Products</span></a>
    <a class="kpi" href="#customers"><b>${customerList().length}</b><span>Customers</span></a>
    <a class="kpi k2" href="#messages"><b>${unreadMsgs()}</b><span>Unread messages</span></a>
  </div>
  <div class="two">
    <section class="card"><h2>Orders, last 7 days</h2><div class="bars">${days.map((d) => `<div><b>${d.n}</b><i style="height:${Math.round((d.n / max) * 80)}%"></i>${d.label}</div>`).join('')}</div></section>
    <section class="card"><h2>Best sellers</h2>${top.length ? `<table class="tbl">${top.map(([n, q]) => `<tr><td>${esc(n)}</td><td>${q} sold</td></tr>`).join('')}</table>` : '<p class="muted">Sales will show here after the first order.</p>'}</section>
  </div>
  <section class="card"><h2>Latest orders</h2>${recent.length ? `<ul class="list">${recent.map(orderRow).join('')}</ul>` : '<p class="muted">No orders yet.</p>'}</section>`;
}

/* ======================= ORDERS ======================= */
let ordFilter = 'all';
let ordQuery = '';
function orderRow(o) {
  const onl = o.payment === 'online';
  return `<li class="item" data-act="order" data-id="${esc(o.orderId)}">
    <div class="grow"><strong>${esc(o.orderId)} · ${esc(o.name)}</strong><span class="muted">${esc(when(o.createdAt))} · ${(o.items || []).reduce((t, i) => t + (Number(i.qty) || 0), 0)} item(s)</span></div>
    <div class="end"><strong>${money(o.total)}</strong><br><span class="pill ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span>${onl ? ` <span class="pill ${o.paymentStatus === 'paid' ? 'paid' : 'pending'}">${o.paymentStatus === 'paid' ? 'Paid' : 'Verify'}</span>` : ''}</div></li>`;
}
function orders() {
  const q = ordQuery.toLowerCase();
  let list = S.orders.filter((o) => (ordFilter === 'all' ? true : ordFilter === 'pay' ? o.payment === 'online' && o.paymentStatus === 'pending' && o.status !== 'cancelled' : o.status === ordFilter));
  if (q) list = list.filter((o) => [o.orderId, o.name, o.phone, o.email, o.trxId].some((x) => String(x || '').toLowerCase().includes(q)));
  const opt = [['all', 'All orders'], ...Object.entries(STATUS), ['pay', 'Payments to verify']];
  return `<div class="head"><h1>Orders <span class="muted">(${S.orders.length})</span></h1><button class="btn sm" data-act="reload">Refresh</button></div>
  <div class="tools"><input id="ordQ" type="search" placeholder="Search order ID, name, phone, TrxID" value="${esc(ordQuery)}"><select id="ordF">${opt.map(([k, l]) => `<option value="${k}"${ordFilter === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
  ${list.length ? `<ul class="list">${list.map(orderRow).join('')}</ul>` : '<div class="empty"><b>No orders here</b>Orders placed on the shop appear in this list.</div>'}`;
}
function orderSheet(id) {
  const o = S.orders.find((x) => x.orderId === id);
  if (!o) return;
  const idx = FLOW.indexOf(o.status);
  const next = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const wa = String(o.phone || '').replace(/^0/, '880');
  openSheet('Order ' + o.orderId, `
    <div class="card"><div class="actions" style="margin:0 0 12px"><span class="pill ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span>${o.payment === 'online' ? `<span class="pill ${o.paymentStatus === 'paid' ? 'paid' : 'pending'}">Online payment: ${o.paymentStatus === 'paid' ? 'received' : 'to verify'}</span>` : '<span class="pill">Cash on delivery</span>'}</div>
      <div class="actions">
        ${next ? `<button class="btn primary" data-act="status" data-id="${esc(o.orderId)}" data-s="${next}">Mark as ${STATUS[next]}</button>` : ''}
        ${o.status !== 'cancelled' && o.status !== 'delivered' ? `<button class="btn danger" data-act="status" data-id="${esc(o.orderId)}" data-s="cancelled">Cancel order</button>` : ''}
        ${o.status === 'cancelled' ? `<button class="btn" data-act="status" data-id="${esc(o.orderId)}" data-s="new">Reopen</button>` : ''}
        ${o.payment === 'online' && o.paymentStatus !== 'paid' ? `<button class="btn" data-act="paid" data-id="${esc(o.orderId)}">Payment received</button>` : ''}
      </div></div>
    <div class="card"><h2>Customer</h2><dl class="kv">
      <dt>Name</dt><dd>${esc(o.name)}</dd><dt>Phone</dt><dd><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></dd>
      ${o.email ? `<dt>Email</dt><dd>${esc(o.email)}</dd>` : ''}<dt>Address</dt><dd>${esc(o.address)}</dd>${o.note ? `<dt>Note</dt><dd>${esc(o.note)}</dd>` : ''}<dt>Placed</dt><dd>${esc(when(o.createdAt))}</dd></dl></div>
    <div class="card"><h2>Items</h2><table class="tbl">${(o.items || []).map((i) => `<tr><td>${esc(i.name)} × ${num(i.qty)}</td><td>${money((Number(i.price) || 0) * (Number(i.qty) || 0))}</td></tr>`).join('')}
      <tr><td class="muted">Subtotal</td><td>${money(o.subtotal ?? o.total)}</td></tr>
      ${o.discount ? `<tr><td class="muted">Discount${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</td><td>− ${money(o.discount)}</td></tr>` : ''}
      <tr><td class="muted">Delivery</td><td>${money(o.delivery)}</td></tr><tr><td><b>Total</b></td><td><b>${money(o.total)}</b></td></tr></table></div>
    ${o.payment === 'online' ? `<div class="card"><h2>Payment</h2><dl class="kv"><dt>Method</dt><dd>${esc(o.payMethod || '')}</dd><dt>Sender</dt><dd>${esc(o.payFrom || '')}</dd><dt>TrxID</dt><dd><b>${esc(o.trxId || '')}</b></dd></dl></div>` : ''}
    <button class="btn danger block" data-act="delorder" data-id="${esc(o.orderId)}">Delete this order</button>`);
}

/* ======================= PRODUCTS ======================= */
let prodQuery = '';
function products() {
  const q = prodQuery.toLowerCase();
  const list = S.products.filter((p) => !q || [p.name, p.category].some((x) => String(x || '').toLowerCase().includes(q)));
  return `<div class="head"><h1>Products <span class="muted">(${S.products.length})</span></h1><button class="btn primary" data-act="newprod">+ Add product</button></div>
  <div class="tools"><input id="prodQ" type="search" placeholder="Search products or category" value="${esc(prodQuery)}"></div>
  ${list.length ? `<ul class="list">${list.map((p) => `<li class="item" data-act="editprod" data-id="${esc(p.id)}"><img class="thumb" src="${esc((p.images && p.images[0]) || p.image || '')}" alt="" loading="lazy"><div class="grow"><strong>${esc(p.name)}</strong><span class="muted">${esc(p.category || 'No category')} · ${money(p.price)}${p.oldPrice ? ` <s>${money(p.oldPrice)}</s>` : ''}</span></div><div class="end"><span class="pill ${p.active === false ? 'off' : 'on'}">${p.active === false ? 'Hidden' : 'Live'}</span></div></li>`).join('')}</ul>`
    : `<div class="empty"><b>${S.products.length ? 'No match' : 'No products yet'}</b>${S.products.length ? 'Try another word.' : 'Add your first product, or load sample products to see how the shop looks.'}${S.products.length ? '' : '<div class="actions" style="justify-content:center;margin-top:12px"><button class="btn primary" data-act="newprod">+ Add product</button><button class="btn" data-act="seed">Load sample products</button></div>'}</div>`}`;
}
let formImages = [];
function imgsHtml() {
  return formImages.map((u, i) => `<div><img src="${esc(u)}" alt=""><button type="button" data-act="rmimg" data-i="${i}" aria-label="Remove image">×</button>${i === 0 ? '<em>Main</em>' : ''}</div>`).join('');
}
function productSheet(id) {
  const p = S.products.find((x) => x.id === id) || { active: true };
  formImages = (p.images && p.images.length ? p.images : p.image ? [p.image] : []).slice();
  const cats = [...new Set(S.products.map((x) => x.category).filter(Boolean))];
  openSheet(id ? 'Edit product' : 'New product', `
  <form id="prodForm" data-id="${esc(id || '')}">
    <label class="fld"><span>Product name</span><input name="name" required maxlength="120" value="${esc(p.name || '')}"></label>
    <label class="fld"><span>Category</span><input name="category" list="catList" maxlength="40" value="${esc(p.category || '')}" placeholder="e.g. Gadgets"><datalist id="catList">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
    <div class="row2">
      <label class="fld"><span>Selling price (Tk)</span><input name="price" type="number" min="0" step="1" required value="${esc(p.price ?? '')}"></label>
      <label class="fld"><span>Old price (Tk, optional)</span><input name="oldPrice" type="number" min="0" step="1" value="${esc(p.oldPrice || '')}"></label>
    </div>
    <label class="fld"><span>Label on the card</span><select name="badge">${[['', 'None'], ['best', 'Best seller'], ['trend', 'Trending'], ['new', 'New']].map(([k, l]) => `<option value="${k}"${(p.badge || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="fld"><span>Photos (first one is the main photo)</span><div class="imgs" id="imgs">${imgsHtml()}</div>
      <div class="actions"><label class="btn sm" style="cursor:pointer">Upload from phone<input id="imgFile" type="file" accept="image/*" multiple hidden></label></div>
      <textarea id="imgUrls" placeholder="Or paste image links, one per line" style="min-height:64px"></textarea>
      <small>Uploaded photos are shrunk and stored with the product. Links to hosted images keep the shop faster.</small></div>
    <label class="fld"><span>Description</span><textarea name="description" maxlength="1500">${esc(p.description || '')}</textarea></label>
    <div class="toggle"><div><b>Show in the shop</b><small>Turn off to hide it without deleting.</small></div><button type="button" class="sw" id="activeSw" role="switch" aria-checked="${p.active !== false}"></button></div>
    <div class="actions"><button class="btn primary" type="submit" id="saveProd">Save product</button>${id ? '<button class="btn danger" type="button" data-act="delprod">Delete</button>' : ''}</div>
  </form>`);
}

/* ======================= CATEGORIES ======================= */
function categories() {
  const map = {};
  S.products.forEach((p) => { const c = p.category || ''; map[c] = (map[c] || 0) + 1; });
  const rows = Object.entries(map).sort((a, b) => b[1] - a[1]);
  return `<div class="head"><h1>Categories</h1></div>
  <p class="muted" style="margin-bottom:12px">Categories come from your products. Rename one here and every product in it moves too. To make a new category, type its name in a product.</p>
  ${rows.length ? `<ul class="list">${rows.map(([c, n]) => `<li class="item" data-act="renamecat" data-c="${esc(c)}"><div class="grow"><strong>${esc(c || 'No category')}</strong><span class="muted">${n} product(s)</span></div><div class="end"><span class="pill">Rename</span></div></li>`).join('')}</ul>` : '<div class="empty"><b>No categories yet</b>Add products with a category and they appear here.</div>'}`;
}

/* ======================= CUSTOMERS ======================= */
function customerList() {
  const map = new Map();
  const key = (x) => (x.email || x.phone || x.uid || '').toLowerCase();
  S.users.forEach((u) => { const k = key(u); if (k) map.set(k, { name: u.name || '', email: u.email || '', phone: u.phone || '', member: true, orders: 0, spent: 0, last: 0 }); });
  S.orders.forEach((o) => {
    const k = (o.email || o.phone || '').toLowerCase();
    if (!k) return;
    const c = map.get(k) || map.get((o.phone || '').toLowerCase()) || { name: o.name, email: o.email || '', phone: o.phone || '', member: false, orders: 0, spent: 0, last: 0 };
    c.orders++;
    if (o.status !== 'cancelled') c.spent += Number(o.total) || 0;
    c.last = Math.max(c.last, Number(o.createdAt) || 0);
    if (!c.phone) c.phone = o.phone || '';
    if (!c.name) c.name = o.name;
    map.set(k, c);
  });
  return [...map.values()].sort((a, b) => b.last - a.last || b.spent - a.spent);
}
let custQuery = '';
function customers() {
  const q = custQuery.toLowerCase();
  const list = customerList().filter((c) => !q || [c.name, c.email, c.phone].some((x) => String(x).toLowerCase().includes(q)));
  return `<div class="head"><h1>Customers <span class="muted">(${customerList().length})</span></h1></div>
  <div class="tools"><input id="custQ" type="search" placeholder="Search name, phone or email" value="${esc(custQuery)}"></div>
  ${list.length ? `<ul class="list">${list.map((c) => `<li class="item" style="cursor:default"><div class="grow"><strong>${esc(c.name || 'Unnamed')}</strong><span class="muted">${esc(c.phone)}${c.email ? ' · ' + esc(c.email) : ''}</span></div><div class="end"><strong>${money(c.spent)}</strong><br><span class="muted">${c.orders} order(s)${c.member ? ' · account' : ' · guest'}</span></div></li>`).join('')}</ul>` : '<div class="empty"><b>No customers yet</b>People who register or order appear here.</div>'}`;
}

/* ======================= COUPONS ======================= */
function coupons() {
  return `<div class="head"><h1>Coupons</h1><button class="btn primary" data-act="newcoupon">+ New coupon</button></div>
  ${S.coupons.length ? `<ul class="list">${S.coupons.map((c) => `<li class="item" data-act="editcoupon" data-code="${esc(c.code)}"><div class="grow"><strong>${esc(c.code)}</strong><span class="muted">${c.type === 'flat' ? money(c.value) + ' off' : c.value + '% off'} · min order ${money(c.min)}${c.note ? ' · ' + esc(c.note) : ''}</span></div><div class="end"><span class="pill ${c.active === false ? 'off' : 'on'}">${c.active === false ? 'Off' : 'Active'}</span></div></li>`).join('')}</ul>` : '<div class="empty"><b>No coupons</b>Create a code your customers can use at checkout.</div>'}`;
}
function couponSheet(code) {
  const c = S.coupons.find((x) => x.code === code) || { type: 'percent', active: true };
  openSheet(code ? 'Edit coupon' : 'New coupon', `<form id="couponForm" data-old="${esc(code || '')}">
    <label class="fld"><span>Code</span><input name="code" required maxlength="20" style="text-transform:uppercase" value="${esc(c.code || '')}"${code ? ' readonly' : ''}></label>
    <div class="row2"><label class="fld"><span>Type</span><select name="type"><option value="percent"${c.type !== 'flat' ? ' selected' : ''}>Percent off</option><option value="flat"${c.type === 'flat' ? ' selected' : ''}>Flat amount off</option></select></label>
    <label class="fld"><span>Value</span><input name="value" type="number" min="1" required value="${esc(c.value ?? '')}"></label></div>
    <label class="fld"><span>Minimum order (Tk)</span><input name="min" type="number" min="0" value="${esc(c.min ?? 0)}"></label>
    <label class="fld"><span>Note (shown to you only)</span><input name="note" maxlength="80" value="${esc(c.note || '')}"></label>
    <div class="toggle"><div><b>Active</b></div><button type="button" class="sw" id="coupActive" role="switch" aria-checked="${c.active !== false}"></button></div>
    <div class="actions"><button class="btn primary" type="submit">Save coupon</button>${code ? '<button class="btn danger" type="button" data-act="delcoupon" data-code="' + esc(code) + '">Delete</button>' : ''}</div></form>`);
}

/* ======================= MESSAGES ======================= */
function messages() {
  return `<div class="head"><h1>Messages <span class="muted">(${S.messages.length})</span></h1></div>
  ${S.messages.length ? `<ul class="list">${S.messages.map((m) => `<li class="item" data-act="msg" data-id="${esc(m.id)}"><div class="grow"><strong>${m.read ? '' : '● '}${esc(m.name)} · ${esc(m.phone)}</strong><span class="muted">${esc(String(m.text || '').slice(0, 80))}</span></div><div class="end muted">${esc(when(m.createdAt))}</div></li>`).join('')}</ul>` : '<div class="empty"><b>No messages</b>Messages from the Help page show up here.</div>'}`;
}
function msgSheet(id) {
  const m = S.messages.find((x) => x.id === id);
  if (!m) return;
  const wa = String(m.phone || '').replace(/^0/, '880');
  openSheet('Message', `<div class="card"><dl class="kv"><dt>From</dt><dd>${esc(m.name)}</dd><dt>Phone</dt><dd><a href="tel:${esc(m.phone)}">${esc(m.phone)}</a> · <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></dd><dt>Sent</dt><dd>${esc(when(m.createdAt))}</dd></dl><p style="margin-top:12px;white-space:pre-wrap">${esc(m.text)}</p></div>
  <div class="actions"><button class="btn" data-act="msgread" data-id="${esc(m.id)}">${m.read ? 'Mark unread' : 'Mark as read'}</button><button class="btn danger" data-act="delmsg" data-id="${esc(m.id)}">Delete</button></div>`);
  if (!m.read) { m.read = true; db.updateMessage(m.id, { read: true }).catch(() => {}); paintTabs(); }
}

/* ======================= SETTINGS ======================= */
function settings() {
  const st = S.settings || {};
  const val = (k, fb = '') => esc(st[k] ?? CONFIG[k] ?? fb);
  const soc = (k) => esc(st[k] ?? CONFIG.social?.[k] ?? '');
  const meths = Array.isArray(st.payMethods) && st.payMethods.length ? st.payMethods : CONFIG.payment.methods;
  const online = typeof st.payOnline === 'boolean' ? st.payOnline : CONFIG.payment.online;
  const notices = Array.isArray(st.notices) && st.notices.length ? st.notices : CONFIG.notices;
  const dh = st.deliveryDhaka ?? CONFIG.delivery.dhaka;
  const dout = st.deliveryOutside ?? CONFIG.delivery.outside;
  return `<div class="head"><h1>Settings</h1></div>
  <form id="setForm">
    <section class="card"><h2>Contact details (shown in the footer and Help)</h2>
      <label class="fld"><span>Shop address</span><input name="address" value="${val('address')}" placeholder="House 12, Road 3, Dhanmondi, Dhaka"></label>
      <div class="row2"><label class="fld"><span>Hotline</span><input name="hotline" value="${val('hotline')}" placeholder="01XXXXXXXXX"></label>
      <label class="fld"><span>WhatsApp number</span><input name="whatsapp" value="${val('whatsapp')}" placeholder="8801XXXXXXXXX"></label></div>
      <label class="fld"><span>Email</span><input name="email" type="email" value="${val('email')}"></label></section>
    <section class="card"><h2>Social media links</h2><small class="muted">Only the filled ones show as icons in the footer.</small><div style="height:10px"></div>
      ${['facebook', 'instagram', 'youtube', 'tiktok'].map((k) => `<label class="fld"><span>${k[0].toUpperCase() + k.slice(1)}</span><input name="${k}" type="url" value="${soc(k)}" placeholder="https://"></label>`).join('')}</section>
    <section class="card"><h2>Delivery charge (Tk)</h2><div class="row2"><label class="fld"><span>Inside Dhaka</span><input name="deliveryDhaka" type="number" min="0" value="${esc(dh)}"></label><label class="fld"><span>Outside Dhaka</span><input name="deliveryOutside" type="number" min="0" value="${esc(dout)}"></label></div></section>
    <section class="card"><h2>Online payment</h2>
      <div class="toggle"><div><b>Accept bKash / Nagad / Rocket</b><small>Customers send money, then enter the TrxID. You confirm it in Orders.</small></div><button type="button" class="sw" id="payOnline" role="switch" aria-checked="${online}"></button></div>
      <div id="pmRows">${meths.map((m) => pmRow(m)).join('')}</div>
      <button type="button" class="btn sm" data-act="addpm">+ Add method</button></section>
    <section class="card"><h2>Notice bar on the home page</h2><label class="fld"><span>One message per line</span><textarea name="notices" style="min-height:110px">${esc(notices.join('\n'))}</textarea></label></section>
    <section class="card"><h2>Product page</h2><div class="toggle"><div><b>Show how many people saved a product</b><small>"12 people have saved this to their wishlist" on the product page.</small></div><button type="button" class="sw" id="showWish" role="switch" aria-checked="${st.showWishCount !== false}"></button></div></section>
    <button class="btn primary block" type="submit" id="saveSet">Save settings</button>
  </form>
  <section class="card" style="margin-top:14px"><h2>Security checklist</h2><p class="muted">Admin email check: ${CONFIG.adminEmail ? '<b>on</b> (' + esc(CONFIG.adminEmail) + ')' : '<b>off</b>. Set <code>adminEmail</code> in js/config.js.'}<br>Firestore rules: publish <code>firestore.rules.secure</code> (with your admin email) before real customers use the shop.</p></section>`;
}
const pmRow = (m = {}) => `<div class="pm"><input data-pm="name" placeholder="Name" value="${esc(m.name || '')}"><input data-pm="number" placeholder="Number" value="${esc(m.number || '')}"><input data-pm="color" type="color" value="${esc(m.color || '#5b3fd9')}"></div>`;

async function saveSettings(form, btn) {
  const f = new FormData(form);
  const patch = {};
  ['address', 'hotline', 'whatsapp', 'email', 'facebook', 'instagram', 'youtube', 'tiktok'].forEach((k) => (patch[k] = String(f.get(k) || '').trim()));
  patch.deliveryDhaka = Number(f.get('deliveryDhaka')) || 0;
  patch.deliveryOutside = Number(f.get('deliveryOutside')) || 0;
  patch.notices = String(f.get('notices') || '').split('\n').map((x) => x.trim()).filter(Boolean);
  patch.payOnline = $('#payOnline').getAttribute('aria-checked') === 'true';
  patch.showWishCount = $('#showWish').getAttribute('aria-checked') === 'true';
  patch.payMethods = [...document.querySelectorAll('#pmRows .pm')].map((r, i) => {
    const name = r.querySelector('[data-pm=name]').value.trim();
    return { id: (name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'm' + i), name, number: r.querySelector('[data-pm=number]').value.trim(), color: r.querySelector('[data-pm=color]').value };
  }).filter((m) => m.name && m.number);
  busy(btn, true);
  try {
    await db.saveSettings(patch);
    S.settings = { ...S.settings, ...patch };
    toast('Settings saved. The shop uses them from the next page load.');
  } catch (e) { toast('Could not save (' + errCode(e) + ')', true); }
  busy(btn, false);
}

/* ======================= EVENTS ======================= */
const flip = (el) => el.setAttribute('aria-checked', el.getAttribute('aria-checked') !== 'true');

document.addEventListener('click', async (e) => {
  const sw = e.target.closest('.sw');
  if (sw) return flip(sw);
  if (e.target.closest('[data-close]')) return closeSheet();
  const kp = e.target.closest('[data-filter]');
  if (kp) { ordFilter = kp.dataset.filter; return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  try {
    if (act === 'reload') { await loadAll(); toast('Refreshed'); }
    else if (act === 'order') orderSheet(id);
    else if (act === 'status') {
      busy(el, true);
      await db.updateOrder(id, { status: el.dataset.s });
      S.orders.find((o) => o.orderId === id).status = el.dataset.s;
      toast('Order updated'); closeSheet(); render();
    } else if (act === 'paid') {
      busy(el, true);
      await db.updateOrder(id, { paymentStatus: 'paid' });
      S.orders.find((o) => o.orderId === id).paymentStatus = 'paid';
      toast('Payment marked as received'); orderSheet(id); render();
    } else if (act === 'delorder') {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete for good'; return; }
      await db.deleteOrder(id);
      S.orders = S.orders.filter((o) => o.orderId !== id);
      toast('Order deleted'); closeSheet(); render();
    } else if (act === 'newprod') productSheet('');
    else if (act === 'editprod') productSheet(id);
    else if (act === 'rmimg') { formImages.splice(Number(el.dataset.i), 1); $('#imgs').innerHTML = imgsHtml(); }
    else if (act === 'delprod') {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; }
      const pid = $('#prodForm').dataset.id;
      await db.deleteProduct(pid);
      S.products = S.products.filter((p) => p.id !== pid);
      toast('Product deleted'); closeSheet(); render();
    } else if (act === 'seed') {
      busy(el, true);
      await db.seedProducts();
      await loadAll(); toast('Sample products added');
    } else if (act === 'renamecat') {
      const old = el.dataset.c;
      openSheet('Rename category', `<form id="catForm" data-old="${esc(old)}"><label class="fld"><span>New name</span><input name="n" required maxlength="40" value="${esc(old)}"></label><button class="btn primary block" type="submit">Rename</button></form>`);
    } else if (act === 'newcoupon') couponSheet('');
    else if (act === 'editcoupon') couponSheet(el.dataset.code);
    else if (act === 'delcoupon') {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; }
      await db.deleteCoupon(el.dataset.code);
      S.coupons = S.coupons.filter((c) => c.code !== el.dataset.code);
      toast('Coupon deleted'); closeSheet(); render();
    } else if (act === 'msg') msgSheet(id);
    else if (act === 'msgread') {
      const m = S.messages.find((x) => x.id === id);
      m.read = !m.read; await db.updateMessage(id, { read: m.read });
      closeSheet(); render();
    } else if (act === 'delmsg') {
      await db.deleteMessage(id);
      S.messages = S.messages.filter((m) => m.id !== id);
      toast('Message deleted'); closeSheet(); render();
    } else if (act === 'addpm') $('#pmRows').insertAdjacentHTML('beforeend', pmRow());
  } catch (ex) {
    busy(el, false);
    toast('Failed (' + errCode(ex) + ')', true);
  }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  const keep = (fn) => { const pos = t.selectionStart; fn(); const n = $('#' + t.id); n.focus(); try { n.setSelectionRange(pos, pos); } catch { /* ignore */ } };
  if (t.id === 'ordQ') { ordQuery = t.value; keep(render); }
  else if (t.id === 'prodQ') { prodQuery = t.value; keep(render); }
  else if (t.id === 'custQ') { custQuery = t.value; keep(render); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'ordF') { ordFilter = t.value; render(); }
  else if (t.id === 'imgFile') {
    const { shrinkImage } = await import('../js/util.js?v=20261220091834');
    for (const f of t.files) {
      try { formImages.push(await shrinkImage(f, 800, 0.78)); } catch { toast('Could not open that photo', true); }
    }
    $('#imgs').innerHTML = imgsHtml();
    t.value = '';
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target;
  if (form.id === 'loginForm') return;
  e.preventDefault();
  const btn = form.querySelector('[type=submit]');
  try {
    if (form.id === 'prodForm') {
      const f = new FormData(form);
      const extra = $('#imgUrls').value.split(/\s+/).map((x) => x.trim()).filter((x) => /^https?:\/\//.test(x));
      const images = [...formImages, ...extra];
      const old = S.products.find((p) => p.id === form.dataset.id) || {};
      const data = {
        name: String(f.get('name')).trim(), category: String(f.get('category')).trim(), price: Number(f.get('price')) || 0,
        oldPrice: Number(f.get('oldPrice')) || 0, badge: String(f.get('badge') || ''), description: String(f.get('description')).trim(),
        image: images[0] || '', images, active: $('#activeSw').getAttribute('aria-checked') === 'true'
      };
      if (!data.image) { toast('Add at least one photo', true); return; }
      if (old.art && old.image === data.image) data.art = old.art;
      busy(btn, true);
      await db.saveProduct(form.dataset.id ? { ...data, id: form.dataset.id } : data);
      await refreshProducts();
      toast('Product saved'); closeSheet(); render();
    } else if (form.id === 'couponForm') {
      const f = Object.fromEntries(new FormData(form));
      busy(btn, true);
      await db.saveCoupon({ ...f, active: $('#coupActive').getAttribute('aria-checked') === 'true' });
      S.coupons = await db.adminGetCoupons();
      toast('Coupon saved'); closeSheet(); render();
    } else if (form.id === 'catForm') {
      const old = form.dataset.old, nu = new FormData(form).get('n').trim();
      busy(btn, true);
      for (const p of S.products.filter((x) => (x.category || '') === old)) await db.saveProduct({ id: p.id, category: nu });
      await refreshProducts();
      toast('Category renamed'); closeSheet(); render();
    } else if (form.id === 'setForm') await saveSettings(form, btn);
  } catch (ex) {
    busy(btn, false);
    toast('Failed (' + errCode(ex) + ')', true);
  }
});

async function refreshProducts() {
  S.products = await db.getProducts(true);
  S.products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
