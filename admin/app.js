// Admin panel (English). Talks to the same data layer as the shop: ../js/db.js
import { addressProblems } from '../js/addresscheck.js?v=20261224211857';
import { CONFIG } from '../js/config.js?v=20261224211857';
import { IC } from './icons.js?v=20261224211857';
import { profitOf } from './ops.js?v=20261224211857';
import * as db from '../js/db.js?v=20261224211857';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Number(n || 0).toLocaleString('en-US');
const money = (n) => (CONFIG.currency || 'Tk ') + num(n);
const when = (ts) => {
  const d = ts && ts.toDate ? ts.toDate() : new Date(ts);
  return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const dayKey = (ts) => new Date(ts).toISOString().slice(0, 10);
const STATUS = { new: 'New', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', hold: 'On hold', cancelled: 'Cancelled', returned: 'Returned' };
const DEAD = ['cancelled', 'returned']; // no money comes from these
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];


const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
const paintIcons = (r = document) => r.querySelectorAll('span[data-i]:not([data-d])').forEach((e) => { e.innerHTML = ico(e.dataset.i); e.dataset.d = '1'; e.style.display = 'inline-flex'; });
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const spark = (vals, color, w = 300, h = 90, fill = true) => {
  const max = Math.max(1, ...vals), n = vals.length;
  const pts = vals.map((v, i) => [n === 1 ? w / 2 : (i / (n - 1)) * w, h - 6 - (v / max) * (h - 16)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const gid = 'g' + Math.random().toString(36).slice(2, 7);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity=".02"/></linearGradient></defs>${fill ? `<path d="${line} L${w} ${h} L0 ${h} Z" fill="url(#${gid})"/>` : ''}<path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
};
const ago = (ts) => { const m = Math.max(0, Math.round((Date.now() - Number(ts || 0)) / 6e4)); return m < 1 ? 'now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hrs ago' : Math.round(m / 1440) + ' days ago'; };

const X = { upload: null, extra: {}, orderExtra: [], orderTop: [], views: {}, acts: {}, forms: {}, load: [], titles: {}, subs: {}, actions: {} };
const S = { products: [], orders: [], calls: [], notes: [], stockLog: [], suppliers: [], warehouses: [], purchases: [], keys: {}, users: [], coupons: [], messages: [], settings: {}, errors: {}, loaded: false };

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
    settings: db.getAllSettings(),
    calls: db.colList('calls'),
    notes: db.colList('crm'),
    stockLog: db.colList('stockLog'),
    suppliers: db.colList('suppliers'),
    warehouses: db.colList('warehouses'),
    purchases: db.colList('purchases'),
    keys: db.isDemo ? Promise.resolve(JSON.parse(localStorage.getItem('kk_keys') || '{}')) : db.colList('private').then((l) => (l.find((x) => x.id === 'keys') || {}))
  };
  X.load.forEach(([k, fn]) => { jobs[k] = fn(); });
  S.errors = {};
  await Promise.all(
    Object.entries(jobs).map(async ([k, p]) => {
      try { S[k] = await Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000))]); } catch (e) { S.errors[k] = errCode(e); console.warn(k, e); }
    })
  );
  S.products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  S.loaded = true;
  render();
  if (wanted && S.orders.some((o) => o.orderId === wanted)) {
    const id = wanted; wanted = '';
    // after the router has settled, or its hash change would close the sheet again
    setTimeout(() => { history.replaceState(null, '', '#orders'); render(); orderSheet(id); }, 100);
  }
}
// a link from Telegram: admin/#order=KK...
let wanted = location.hash.match(/^#order=([\w-]{4,30})$/)?.[1] || '';

/* ---------- router ---------- */
const NAV = [
  ['', [['dashboard', 'Dashboard', 'home'], ['orders', 'Orders', 'orders'], ['calls', 'Call orders', 'phone'], ['products', 'Products', 'box'], ['categories', 'Categories', 'tag'], ['media', 'Media', 'image'], ['inventory', 'Inventory', 'wh']]],
  ['Customers', [['customers', 'Customers', 'users'], ['abandoned', 'Lost carts', 'cart'], ['messages', 'Messages', 'mail'], ['reviews', 'Reviews', 'star'], ['searches', 'Search misses', 'searchx']]],
  ['Marketing', [['landings', 'Landing pages', 'page'], ['content', 'Site content', 'layout'], ['coupons', 'Coupons', 'gift']]],
  ['Money', [['analytics', 'Analytics', 'chart'], ['finance', 'Profit and expenses', 'trend'], ['transactions', 'Transactions', 'receipt'], ['gateway', 'My gateway', 'phone'], ['payments', 'Payment setup', 'card']]],
  ['System', [['staff', 'Staff', 'staff'], ['integrations', 'Integrations', 'plug'], ['settings', 'Settings', 'cog'], ['trash', 'Trash', 'trash'], ['guide', 'Guide', 'help']]]
];
const TITLES = Object.fromEntries(NAV.flatMap(([, l]) => l.map(([k, t]) => [k, t])));
const SUBS = {
  staff: 'Give your team their own logins.',
  content: 'Banners, texts, search words and old links.', landings: 'Pages made for your ads.', guide: 'Step by step help.',
  media: 'Upload photos and videos and get their links.',
  reviews: 'Approve, reply to or hide customer reviews.', searches: 'Words customers searched for and did not find.',
  finance: 'Real profit after buying price, courier and expenses.', abandoned: 'People who typed a phone number but did not order.', trash: 'Deleted orders stay here for 30 days.',
  analytics: 'Sales, profit and growth for any period.', calls: 'Take orders over the phone and follow up.', transactions: 'Every payment, verified and reconciled.', inventory: 'Stock, suppliers, warehouses and purchases.',
  dashboard: 'Here is how your shop is doing.', orders: 'Confirm, ship and track every order.', products: 'Add, edit and hide what you sell.', categories: 'Group your products so customers find them.',
  coupons: 'Discount codes for your customers.', customers: 'People who ordered or created an account.', messages: 'Questions sent from the Help page.',
  payments: 'How customers pay you.', gateway: 'Payments read from your own phones.', integrations: 'Connect other websites and APIs.', settings: 'Contact details, delivery and notices.'
};
const PERIODS = [['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All time']];
let period = '30';
const ACTIONS = {
  get finance() { return X.actions.finance || ''; }, get calls() { return X.actions.calls || ''; }, get analytics() { return X.actions.analytics || ''; }, get transactions() { return X.actions.transactions || ''; }, get inventory() { return X.actions.inventory || ''; },
  get dashboard() { return `<div class="seg" role="group" aria-label="Period">${PERIODS.map(([k, l]) => `<button type="button" data-act="period" data-p="${k}" aria-pressed="${period === k}">${l}</button>`).join('')}</div>${can('calls') ? `<a class="btn primary from-dash" href="#calls">${ico('plus')}New order</a>` : ''}`; },
  get orders() { return `<button class="btn" data-act="reload">${ico('refresh')}Refresh</button><button class="btn" data-act="ordcsv">${ico('download')}Export</button>${can('calls') ? `<a class="btn primary" href="#calls">${ico('plus')}New order</a>` : ''}`; }, products: '<button class="btn primary" data-act="newprod">+ Add product</button>',
  coupons: '<button class="btn primary" data-act="newcoupon">+ New coupon</button>', integrations: '<button class="btn primary" data-act="newhook">+ Add connection</button>', customers: '<button class="btn" data-act="reload">Refresh</button>', messages: '<button class="btn" data-act="reload">Refresh</button>'
};
// What each staff role may open. The owner (no role) opens everything.
const ROLES = {
  manager: (k) => !['settings', 'integrations', 'payments', 'gateway', 'staff', 'trash'].includes(k),
  orders: (k) => ['dashboard', 'orders', 'calls', 'customers', 'abandoned', 'messages', 'guide'].includes(k),
  content: (k) => ['dashboard', 'products', 'categories', 'media', 'content', 'landings', 'reviews', 'searches', 'guide'].includes(k)
};
const can = (k) => !S.role || !!ROLES[S.role]?.(k);
const hashEmail = async (email) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(email).trim().toLowerCase())))].map((b) => b.toString(16).padStart(2, '0')).join('');
const cur = () => (location.hash.slice(1).split('/')[0] || 'dashboard');
function route() {
  if (!TITLES[cur()] || !can(cur())) location.hash = '#dashboard';
  closeMenu();
  render();
}
addEventListener('hashchange', () => { closeSheet(); route(); scrollTo(0, 0); });

const newOrders = () => S.orders.filter((o) => o.status === 'new').length;
const unreadMsgs = () => S.messages.filter((m) => !m.read).length;
const toVerify = () => S.orders.filter((o) => (o.payment === 'online' || o.payment === 'gateway') && o.paymentStatus === 'pending' && !DEAD.includes(o.status)).length;

function paintShell() {
  const badge = { orders: newOrders(), messages: unreadMsgs() };
  $('#tabs').innerHTML = NAV.map(([g, l]) => [g, l.filter(([k]) => can(k))]).filter(([, l]) => l.length).map(([g, l]) => `${g ? `<span class="grp">${g}</span>` : ''}${l.map(([k, t, i]) => `<a class="nav" href="#${k}" title="${t}"${cur() === k ? ' aria-current="page"' : ''}><span data-i="${i}"></span><span class="t">${t}</span>${badge[k] ? `<span class="badge">${badge[k]}</span>` : ''}</a>`).join('')}`).join('');
  const who = (S.myName || (S.user && S.user.name) || '').trim() || 'Admin', hour = new Date().getHours();
  $('#pgTitle').textContent = cur() === 'dashboard' ? `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${who}` : TITLES[cur()];
  const shop = S.settings.siteName || CONFIG.siteName || 'Shop';
  $('#brandName').textContent = shop;
  $('#brandMark').innerHTML = `<img class="mark-img" src="${db.safeImage(S.settings.favicon) || '../img/icon-192.png'}" alt="">`;
  $('#brandMark').style.background = 'none';
  $('#today').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  $('#pgCrumb').textContent = SUBS[cur()];
  $('#pgActions').innerHTML = ACTIONS[cur()] || '';
  document.querySelectorAll('#tabbar a').forEach((a) => { a.classList.toggle('on', a.hash === '#' + cur()); a.hidden = !can(a.hash.slice(1)); });
  $('#quickAdd').hidden = !can('products') && !can('calls');
  $('#meBtn').textContent = who.charAt(0).toUpperCase();
  $('#mePop').innerHTML = `<div class="ph">Signed in as<br><b>${esc(who)}</b></div><a href="../" target="_blank" rel="noopener">View shop</a><button class="pi" type="button" data-act="logout">Sign out</button>`;
  const alerts = newOrders() + toVerify() + unreadMsgs();
  $('#ping').hidden = !alerts;
  $('#bellPop').innerHTML = `<div class="ph">Needs your attention</div>
    <a href="#orders" data-filter="new">New orders <b class="n">${newOrders()}</b></a><a href="#orders" data-filter="pay">Payments to verify <b class="n">${toVerify()}</b></a><a href="#messages">Unread messages <b class="n">${unreadMsgs()}</b></a>`;
  paintIcons();
}
$('#themeBtn').addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem('kk_dark', dark ? '1' : '0'); } catch { /* ignore */ }
});
try { document.body.classList.toggle('slim', localStorage.getItem('kk_slim') === '1'); } catch { /* ignore */ }
$('#slimBtn').addEventListener('click', () => {
  const slim = document.body.classList.toggle('slim');
  try { localStorage.setItem('kk_slim', slim ? '1' : '0'); } catch { /* ignore */ }
});
const openMenu = () => { $('#side').classList.add('open'); $('#scrim').hidden = false; };
$('#moreBtn').addEventListener('click', openMenu);
$('#quickAdd').addEventListener('click', () => openSheet('Add new', `<div style="display:grid;gap:10px">${can('calls') ? `<a class="btn" href="#calls">${ico('phone')}Phone order</a>` : ''}${can('products') ? `<button class="btn primary" type="button" data-act="newprod">${ico('plus')}Product</button>` : ''}${can('categories') ? `<a class="btn" href="#categories">${ico('tag')}Category</a>` : ''}${can('landings') ? `<a class="btn" href="#landings">${ico('page')}Landing page</a>` : ''}</div>`));
const closeMenu = () => { $('#side').classList.remove('open'); $('#scrim').hidden = true; };

function render() {
  if ($('#appView').hidden) return;
  paintShell();
  paintColors();
  const v = $('#view');
  const k = cur();
  const errs = Object.entries(S.errors).filter(([e]) => k === 'dashboard' || e === k || (k === 'categories' && e === 'products') || (k === 'customers' && (e === 'users' || e === 'orders')));
  const errHtml = errs.length ? `<div class="banner bad"><b>Could not load: ${errs.map(([e, c]) => `${e} (${esc(c)})`).join(', ')}.</b> If this says permission-denied, check the Firestore rules and sign in with the admin email. <button class="btn sm" data-act="reload" style="margin-left:8px">Retry</button></div>` : '';
  const warn = !db.isDemo && !CONFIG.adminEmail ? '<div class="banner"><b>Security:</b> <code>adminEmail</code> is empty in js/config.js, so any signed-in customer can open this panel. Set it, and publish the secure Firestore rules.</div>' : '';
  if (!S.loaded) { v.innerHTML = '<div class="skel"></div>'.repeat(4); return; }
  v.innerHTML = warn + errHtml + ({ dashboard, orders, products, categories, customers, coupons, messages, payments, integrations, settings, ...X.views }[k] || dashboard)() + Object.entries(X.extra).filter(([n]) => n === k || n.startsWith(k + '_')).map(([, f]) => f()).join('');
  paintIcons(v);
}

/* ======================= DASHBOARD ======================= */
const sumOf = (l) => l.reduce((t, o) => t + (Number(o.total) || 0), 0);
const dayStart = (ago = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ago); return d.getTime(); };
const sinceOf = (p) => (p === 'all' ? 0 : dayStart(p === 'today' ? 0 : Number(p) - 1));
const localDay = (ts) => new Date(ts).toLocaleDateString('en-CA');
const lowStock = () => S.products.filter((p) => p.trackStock && Number(p.stock) <= (Number(p.lowStock) || 5)).length;
const lostCarts = () => (S.abandoned || []).filter((a) => !a.contacted && !S.orders.some((o) => String(o.phone || '').slice(-10) === String(a.phone || '').slice(-10) && o.createdAt >= a.updatedAt - 60000)).length;

function ring(parts) {
  const total = parts.reduce((t, p) => t + p.n, 0), C = 2 * Math.PI * 52;
  let off = 0;
  const arcs = parts.map((p) => { const len = total ? (p.n / total) * C : 0; const a = `<circle cx="64" cy="64" r="52" fill="none" stroke="${p.c}" stroke-width="14" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 64 64)"/>`; off += len; return a; }).join('');
  return `<svg class="ring" viewBox="0 0 128 128" role="img" aria-label="${total} orders"><circle cx="64" cy="64" r="52" fill="none" stroke="var(--soft)" stroke-width="14"/>${arcs}<text x="64" y="66">${total}</text><text x="64" y="84">orders</text></svg>`;
}

function dashboard() {
  const inP = S.orders.filter((o) => Number(o.createdAt) >= sinceOf(period));
  const live = inP.filter((o) => !DEAD.includes(o.status));
  const allLive = S.orders.filter((o) => !DEAD.includes(o.status));
  const label = period === 'today' ? 'today' : period === 'all' ? 'all time' : `last ${period} days`;
  const by = (s) => inP.filter((o) => o.status === s);
  const confirmed = inP.filter((o) => ['confirmed', 'shipped', 'delivered'].includes(o.status));
  const delivered = by('delivered').length, cancelled = by('cancelled').length + by('returned').length;
  const success = delivered + cancelled ? Math.round((delivered / (delivered + cancelled)) * 100) : 0;
  const revenue = sumOf(live), profit = live.reduce((t, o) => t + profitOf(o), 0);
  const noCost = S.products.filter((p) => !Number(p.cost)).length;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const parts = [['New', 'new', 'var(--c-blue)'], ['Confirmed', 'confirmed', 'var(--c-orange)'], ['In transit', 'shipped', 'var(--c-violet)'], ['Delivered', 'delivered', 'var(--c-green)'], ['On hold', 'hold', 'var(--mute)'], ['Returned', 'returned', 'var(--c-orange)'], ['Cancelled', 'cancelled', 'var(--c-red)']].map(([l, k, c]) => ({ l, k, c, n: by(k).length, v: sumOf(by(k)) }));
  const waitShip = S.orders.filter((o) => o.status === 'confirmed').length;
  const attn = [['#orders', 'phone', 'To confirm by call', newOrders(), 'new'], ['#orders', 'truck', 'Send to courier', waitShip, 'confirmed'], ['#abandoned', 'cart', 'Lost carts', lostCarts()], ['#inventory', 'box', 'Low stock', lowStock()]].filter(([h]) => can(h.slice(1)));

  const DAYS = 14;
  const keys = [...Array(DAYS)].map((_, i) => localDay(dayStart(DAYS - 1 - i)));
  const perDay = keys.map((k) => sumOf(allLive.filter((o) => o.createdAt && localDay(o.createdAt) === k)));
  const max = Math.max(1, ...perDay);
  const bars = perDay.map((v, i) => { const h = Math.max(3, Math.round((v / max) * 170)); return `<rect class="${i === DAYS - 1 ? '' : 'dim'}" x="${i * 50 + 12}" y="${190 - h}" width="28" height="${h}" rx="6"><title>${keys[i]}: ${money(v)}</title></rect><text x="${i * 50 + 26}" y="214" text-anchor="middle">${Number(keys[i].slice(8))}</text>`; }).join('');

  const sold = {};
  live.forEach((o) => (o.items || []).forEach((i) => { sold[i.name] = (sold[i.name] || 0) + (Number(i.qty) || 0); }));
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topMax = Math.max(1, ...top.map((t) => t[1]));
  const feed = [
    ...S.orders.slice(0, 6).map((o) => ({ t: o.createdAt, c: o.status === 'cancelled' ? 'var(--c-red)' : 'var(--c-blue)', h: `${o.status === 'cancelled' ? 'Cancelled' : 'New'} order ${o.orderId}`, s: `${o.name} · ${money(o.total)}`, act: `data-act="order" data-id="${esc(o.orderId)}"` })),
    ...S.messages.slice(0, 4).map((m) => ({ t: m.createdAt, c: 'var(--c-orange)', h: 'Message from ' + m.name, s: String(m.text || '').slice(0, 50), act: `data-act="msg" data-id="${esc(m.id)}"` }))
  ].sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 6);
  const st = S.settings || {};
  const meths = Array.isArray(st.payMethods) && st.payMethods.length ? st.payMethods : CONFIG.payment.methods;
  const steps = [
    ['Add your products', S.products.length > 0, '#products'],
    ['Add your shop address and phone', !!((st.address || CONFIG.address) && (st.hotline || CONFIG.hotline)), '#settings'],
    ['Set your real bKash or Nagad number', meths.some((m) => m.number && !FAKE.test(m.number)), '#payments'],
    ['Set delivery charges', st.deliveryDhaka !== undefined, '#settings'],
    ['Add your social media links', ['facebook', 'instagram', 'youtube', 'tiktok'].some((k) => st[k] || CONFIG.social?.[k]), '#settings']
  ];
  const done = steps.filter((x) => x[1]).length;
  const guide = done === steps.length || S.role ? '' : `<section class="card guide"><h2>Get your shop ready <span class="muted">${done} of ${steps.length} done</span></h2><div class="gbar"><i style="width:${Math.round((done / steps.length) * 100)}%"></i></div><ul class="steps">${steps.map(([t, ok, h]) => `<li class="${ok ? 'ok' : ''}"><a href="${h}"><span class="tick">${ok ? '✓' : ''}</span>${t}<span class="go">${ok ? 'Done' : 'Set up →'}</span></a></li>`).join('')}</ul></section>`;

  return `<div class="d-top">
    <section class="hero"><div class="row"><span class="ic">${ico('wallet')}</span><a class="btn sm" href="#orders">View orders</a></div>
      <div><small>Sales, ${label}</small><b>${money(revenue)}</b></div>
      <div class="two"><div><small>Real profit</small><b>${money(profit)}</b></div><div><small>This month</small><b>${money(sumOf(allLive.filter((o) => Number(o.createdAt) >= monthStart)))}</b></div></div></section>
    <section class="card ost"><div class="hd"><h3>Order statistics</h3><small>${label}</small></div>${ring(parts)}<div class="leg">${parts.map((p) => `<a href="#orders" data-filter="${p.k}"><i style="background:${p.c}"></i><span>${p.l}</span><b>${p.n}</b><span>${money(p.v)}</span></a>`).join('')}</div></section>
    <div class="duo">
      <a class="card kpi" href="#orders"><span class="ic">${ico('check')}</span><div><span class="l">Confirmed, ${label}</span><br><b>${confirmed.length}</b> <em>${money(sumOf(confirmed))}</em><br><em>${waitShip} waiting to ship</em></div></a>
      <a class="card kpi v" href="#orders"><span class="ic">${ico('truck')}</span><div><span class="l">Delivery success</span><br><b>${delivered + cancelled ? success + '%' : '–'}</b><br><em>${delivered} delivered, ${cancelled} cancelled</em></div></a>
    </div>
  </div>
  <section class="card"><div class="hd"><h3>Needs your attention</h3></div><div class="attn">${attn.map(([h, i, t, n, f]) => `<a href="${h}" class="${n ? 'hot' : ''}"${f ? ` data-filter="${f}"` : ''}>${ico(i)}<span>${t}</span><b>${n}</b></a>`).join('')}</div></section>
  ${noCost && !S.role ? `<div class="banner">${noCost} product${noCost > 1 ? 's have' : ' has'} no buying price, so profit looks higher than it is. <a href="#products">Add buying prices</a></div>` : ''}
  <div class="x2">
    <section class="card"><div class="hd"><h3>Sales</h3><small>Last 14 days</small></div><div class="chart14"><svg viewBox="0 0 712 222" role="img" aria-label="Sales for the last 14 days">${bars}</svg></div></section>
    <section class="card"><div class="hd"><h3>Best sellers</h3><small>${label}</small></div>${top.length ? top.map(([n, q]) => `<div class="bar-row"><span>${esc(n)}</span><span>${q} sold</span><div class="tr"><i style="width:${Math.round((q / topMax) * 100)}%"></i></div></div>`).join('') : '<div class="empty"><b>No sales yet</b>Best sellers show here after the first order.</div>'}</section>
  </div>
  <section class="card p"><h2>Latest updates</h2>${feed.length ? `<ul class="tl">${feed.map((f) => `<li style="--dot:${f.c}"><span class="tm">${ago(f.t)}</span><div ${f.act} style="cursor:pointer"><b>${esc(f.h)}</b><small>${esc(f.s)}</small></div></li>`).join('')}</ul>` : '<div class="empty"><b>Quiet for now</b>Orders and messages show up here.</div>'}</section>
  ${guide}`;
}

/* ======================= ORDERS ======================= */
let ordFilter = 'all';
let ordQuery = '';
let ordDays = 'all';
let ordSort = 'new';
const payPill = (o) => (o.payment === 'gateway' ? `<span class="pill ${o.paymentStatus === 'paid' ? 'paid' : 'pending'}">${esc(o.payMethod || 'Gateway')} · ${o.paymentStatus === 'paid' ? 'Paid' : 'Awaiting'}</span>` : o.payment === 'online' ? `<span class="pill ${o.paymentStatus === 'paid' ? 'paid' : 'pending'}">${esc(o.payMethod || 'Online')} · ${o.paymentStatus === 'paid' ? 'Paid' : 'Verify'}</span>` : '<span class="pill">Cash on delivery</span>');
const itemsN = (o) => (o.items || []).reduce((t, i) => t + (Number(i.qty) || 0), 0);
const refundDue = (o) => ['online', 'gateway'].includes(o.payment) && o.paymentStatus === 'paid' && ['cancelled', 'returned'].includes(o.status);
const toCheck = (o) => (o.payment === 'online' || o.payment === 'gateway') && o.paymentStatus === 'pending' && !DEAD.includes(o.status);
const inFilter = (o, f) => (f === 'all' ? true : f === 'pay' ? toCheck(o) : o.status === f);
const waNumber = (p) => String(p || '').replace(/\D/g, '').replace(/^0/, '880');

// an order on hold goes back to Confirmed
const nextOf = (s) => (s === 'hold' ? 'confirmed' : FLOW.indexOf(s) >= 0 ? FLOW[FLOW.indexOf(s) + 1] || null : null);

// the owner's own status colours (Settings)
function paintColors() {
  let tag = document.getElementById('stColors');
  if (!tag) { tag = document.createElement('style'); tag.id = 'stColors'; document.head.append(tag); }
  tag.textContent = Object.entries(S.settings.statusColors || {}).filter(([k, v]) => STATUS[k] && /^#[0-9a-f]{6}$/i.test(v))
    .map(([k, v]) => `.pill.${k}{background:color-mix(in srgb, ${v} 16%, var(--card));color:color-mix(in srgb, ${v} 80%, var(--ink, #111))}`).join('');
}

function orderList() {
  const q = ordQuery.trim().toLowerCase();
  const list = S.orders.filter((o) => inFilter(o, ordFilter) && Number(o.createdAt) >= sinceOf(ordDays) && (!q || [o.orderId, o.name, o.phone, o.email, o.trxId].some((x) => String(x || '').toLowerCase().includes(q))));
  const sorts = { new: (a, b) => b.createdAt - a.createdAt, old: (a, b) => a.createdAt - b.createdAt, big: (a, b) => b.total - a.total };
  return list.sort(sorts[ordSort]);
}

function exportOrders() {
  // a leading = + - @ would run as a formula in a spreadsheet
  const cell = (v) => `"${String(v ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
  const rows = [['Order', 'Date', 'Name', 'Phone', 'Address', 'Items', 'Delivery', 'Total', 'Status'], ...orderList().map((o) => [o.orderId, when(o.createdAt), o.name, o.phone, o.address, (o.items || []).map((i) => `${i.name} x ${i.qty}`).join('; '), o.delivery, o.total, STATUS[o.status] || o.status])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `orders-${localDay(Date.now())}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function orders() {
  const list = orderList();
  const shown = list.slice(0, 100);
  const tabs = [['all', 'All orders'], ...Object.entries(STATUS), ['pay', 'Payments to verify']];
  const pics = new Map(S.products.map((p) => [p.id, (p.images && p.images[0]) || p.image]));
  const history = new Map();
  S.orders.forEach((o) => { const k = String(o.phone || '').slice(-10); const h = history.get(k) || { n: 0, c: 0, r: 0 }; h.n++; if (o.status === 'cancelled') h.c++; if (o.status === 'returned') h.r++; history.set(k, h); });
  const opts = (l, v) => l.map(([k, t]) => `<option value="${k}"${v === k ? ' selected' : ''}>${t}</option>`).join('');
  const card = (o) => {
    const next = nextOf(o.status);
    const h = history.get(String(o.phone || '').slice(-10)) || { n: 1, c: 0, r: 0 };
    const d = new Date(o.createdAt);
    return `<article class="o" data-act="order" data-id="${esc(o.orderId)}">
      <div class="o-id"><b>#${esc(o.orderId)}</b><small>${isNaN(d) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</small></div>
      <div class="o-st"><span class="pill ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span></div>
      <div class="o-cu"><b>${esc(o.name)}</b><div class="o-ph"><span>${esc(o.phone)}</span><a href="tel:${esc(o.phone)}" aria-label="Call ${esc(o.name)}">${ico('phone')}</a><a class="wa" href="https://wa.me/${waNumber(o.phone)}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(o.name)}">${ico('wa')}</a></div><small class="o-ad">${esc(o.address)}</small></div>
      <div class="o-it">${(o.items || []).slice(0, 3).map((x) => `<span title="${esc(x.name)}">${pics.get(x.id) ? `<img src="${esc(pics.get(x.id))}" alt="${esc(x.name)}" loading="lazy">` : ico('box')}<em>×${num(x.qty)}</em></span>`).join('')}${(o.items || []).length > 3 ? `<small>+${o.items.length - 3}</small>` : ''}</div>
      <div class="o-am"><b>${money(o.total)}</b><small>Delivery ${money(o.delivery)}</small></div>
      <div class="o-hi">${!o.addressOk && !DEAD.includes(o.status) && o.status !== 'delivered' && addressProblems(o).length ? '<span class="red">⚠ Check address</span>' : ''}${refundDue(o) ? '<span class="red">↩ Refund due</span>' : ''}${payPill(o)}<span>${h.n} order${h.n > 1 ? 's' : ''}</span>${h.c ? `<span class="red">${h.c} cancelled</span>` : ''}${h.r ? `<span class="red">${h.r} returned</span>` : ''}</div>
      <div class="o-ac">${next ? `<button class="btn primary" data-act="status" data-id="${esc(o.orderId)}" data-s="${next}">${{ confirmed: 'Confirm', shipped: 'Ship', delivered: 'Delivered' }[next]}</button>` : ''}<button class="btn" data-act="order" data-id="${esc(o.orderId)}">${ico('eye')}Open</button></div>
    </article>`;
  };
  const owed = S.orders.filter(refundDue);
  return `${owed.length ? `<div class="banner">Refund due on ${owed.length} cancelled order${owed.length > 1 ? 's' : ''}: ${owed.slice(0, 5).map((o) => `<button class="btn sm" data-act="order" data-id="${esc(o.orderId)}">${esc(o.orderId)}</button>`).join(' ')}</div>` : ''}<div class="stabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-filter="${k}" aria-selected="${ordFilter === k}">${l} <small>(${S.orders.filter((o) => inFilter(o, k)).length})</small></button>`).join('')}</div>
  <div class="ofil"><input id="ordQ" type="search" placeholder="Order no, name, phone or TrxID" value="${esc(ordQuery)}"><select id="ordDays" aria-label="Date">${opts([['all', 'Any time'], ['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']], ordDays)}</select><select id="ordSort" aria-label="Sort">${opts([['new', 'Newest'], ['old', 'Oldest'], ['big', 'Biggest total']], ordSort)}</select></div>
  ${list.length ? `<div class="olist">${shown.map(card).join('')}</div>${list.length > shown.length ? `<p class="muted center" style="padding:14px">Showing the first ${shown.length} of ${list.length}. Search or filter to find others.</p>` : ''}` : '<section class="card"><div class="empty"><b>No orders here</b>Orders placed on the shop appear in this list.</div></section>'}`;
}
// picture, name and a button that opens the product in the shop
function itemLink(i) {
  const p = S.products.find((x) => x.id === i.id);
  return `<div class="oi">${p?.image ? `<img src="${esc(p.image)}" alt="">` : ''}<div><div>${esc(i.name)} × ${num(i.qty)}</div>${p ? `<a class="btn sm" target="_blank" rel="noopener" href="../product.html?id=${encodeURIComponent(p.id)}">View in shop ↗</a>` : '<small class="muted">No longer in the shop</small>'}</div></div>`;
}
// shown first in an order when its address does not agree with itself
function addressBox(o) {
  const list = o.addressOk || DEAD.includes(o.status) || o.status === 'delivered' ? [] : addressProblems(o);
  if (!list.length) return '';
  return `<div class="banner bad" translate="no" style="display:block"><b>⚠ Call and confirm the address before sending</b>${list.map((x) => `<div>${esc(x)}</div>`).join('')}
    <div class="actions" style="margin-top:10px"><a class="btn sm" href="tel:${esc(o.phone)}">Call</a><button class="btn sm" type="button" data-act="addrok" data-id="${esc(o.orderId)}">Confirmed by phone</button></div></div>`;
}
function orderSheet(id) {
  const o = S.orders.find((x) => x.orderId === id);
  if (!o) return;
  const next = nextOf(o.status);
  const move = (s, label, cls = '') => `<button class="btn ${cls}" data-act="status" data-id="${esc(o.orderId)}" data-s="${s}">${label}</button>`;
  const wa = String(o.phone || '').replace(/^0/, '880');
  openSheet('Order ' + o.orderId, `
    ${addressBox(o)}
    ${X.orderTop.map((f) => f(o)).join('')}
    <div class="card"><div class="actions" style="margin:0 0 12px"><span class="pill ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span>${o.payment === 'online' ? `<span class="pill ${o.paymentStatus === 'paid' ? 'paid' : 'pending'}">Online payment: ${o.paymentStatus === 'paid' ? 'received' : 'to verify'}</span>` : '<span class="pill">Cash on delivery</span>'}</div>
      <div class="actions">
        ${next ? `<button class="btn primary" data-act="status" data-id="${esc(o.orderId)}" data-s="${next}">Mark as ${STATUS[next]}</button>` : ''}
        ${['new', 'confirmed'].includes(o.status) ? move('hold', 'Put on hold') : ''}
        ${['shipped', 'delivered'].includes(o.status) ? move('returned', 'Mark as Returned', 'danger') : ''}
        ${!DEAD.includes(o.status) && o.status !== 'delivered' ? move('cancelled', 'Cancel order', 'danger') : ''}
        ${DEAD.includes(o.status) ? move('new', 'Reopen') : ''}
        ${!S.role && (o.payment === 'online' || o.payment === 'gateway') && o.paymentStatus !== 'paid' ? `<button class="btn" data-act="paid" data-id="${esc(o.orderId)}">Payment received</button>` : ''}
      </div></div>
    <div class="card"><h2>Customer</h2><dl class="kv">
      <dt>Name</dt><dd>${esc(o.name)}</dd><dt>Phone</dt><dd><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></dd>
      ${o.email ? `<dt>Email</dt><dd>${esc(o.email)}</dd>` : ''}<dt>Address</dt><dd>${esc(o.address)}</dd>${o.note ? `<dt>Note</dt><dd>${esc(o.note)}</dd>` : ''}<dt>Placed</dt><dd>${esc(when(o.createdAt))}</dd></dl></div>
    <div class="card"><h2>Items</h2><table class="tbl">${(o.items || []).map((i) => `<tr><td>${itemLink(i)}</td><td>${money((Number(i.price) || 0) * (Number(i.qty) || 0))}</td></tr>`).join('')}
      <tr><td class="muted">Subtotal</td><td>${money(o.subtotal ?? o.total)}</td></tr>
      ${o.discount ? `<tr><td class="muted">Discount${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</td><td>− ${money(o.discount)}</td></tr>` : ''}
      <tr><td class="muted">Delivery</td><td>${money(o.delivery)}</td></tr><tr><td><b>Total</b></td><td><b>${money(o.total)}</b></td></tr></table></div>
    ${o.payment === 'online' ? `<div class="card"><h2>Payment</h2><dl class="kv"><dt>Method</dt><dd>${esc(o.payMethod || '')}</dd><dt>Sender</dt><dd>${esc(o.payFrom || '')}</dd><dt>TrxID</dt><dd><b>${esc(o.trxId || '')}</b></dd></dl></div>` : ''}
 ${X.orderExtra.map((f) => f(o)).join('')}
    <button class="btn danger block" data-act="delorder" data-id="${esc(o.orderId)}">Delete this order</button>`);
}

/* ======================= PRODUCTS ======================= */
// Categories are made on the Categories page. Ones already used by a product count too.
const catNames = () => [...new Set([...(S.settings.categories || []), ...S.products.map((p) => p.category)].filter(Boolean))];
async function saveCats(list) { await db.saveSettings({ categories: list }); S.settings.categories = list; }
let prodQuery = '';
function products() {
  const q = prodQuery.toLowerCase();
  const list = S.products.filter((p) => !q || [p.name, p.category].some((x) => String(x || '').toLowerCase().includes(q)));
  return `<section class="card p"><h2>Products <span class="muted">${list.length} of ${S.products.length}</span></h2>
  <div class="tools"><input id="prodQ" type="search" placeholder="Search products or category" value="${esc(prodQuery)}"></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Product</th><th>Category</th><th class="r">Price</th><th>Status</th></tr></thead><tbody>${list.map((p) => `<tr data-act="editprod" data-id="${esc(p.id)}"><td><div class="who"><img class="av" src="${esc((p.images && p.images[0]) || p.image || '')}" alt="" loading="lazy"><div><b>${esc(p.name)}</b><small>${esc(p.badge ? {best:'Best seller',trend:'Trending',new:'New'}[p.badge] || '' : '')}</small></div></div></td><td class="hm" data-l="Category">${esc(p.category || '-')}</td><td class="r" data-l="Price"><b>${money(p.price)}</b>${p.oldPrice ? ` <s class="muted">${money(p.oldPrice)}</s>` : ''}</td><td><span class="pill ${p.active === false ? 'off' : 'on'}">${p.active === false ? 'Hidden' : 'Live'}</span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><b>${S.products.length ? 'No match' : 'No products yet'}</b>${S.products.length ? 'Try another word.' : 'Add your first product, or load sample products to see how the shop looks.'}${S.products.length ? '' : '<div class="actions" style="justify-content:center;margin-top:12px"><button class="btn primary" data-act="newprod">+ Add product</button><button class="btn" data-act="seed">Load sample products</button></div>'}</div>`}</section>`;
}
let formImages = [];
const vidHtml = (u) => (u ? `<video src="${esc(u)}" controls preload="metadata" playsinline style="width:100%;max-height:240px;background:#000"></video><button type="button" class="btn sm danger" data-act="rmvid">Remove video</button>` : '');
function setVideo(u) { $('#vidUrl').value = u; $('#vidBox').innerHTML = vidHtml(u); }
// Save stays locked until every picked file has finished uploading.
let uploading = 0;
function lockSave(form, delta) {
  uploading += delta;
  const b = form.querySelector('#saveProd');
  if (b) { b.disabled = uploading > 0; b.textContent = uploading > 0 ? 'Uploading, please wait…' : 'Save product'; }
}
function imgsHtml() {
  return formImages.map((u, i) => `<div><img src="${esc(u)}" alt=""><button type="button" data-act="rmimg" data-i="${i}" aria-label="Remove image">×</button>${i === 0 ? '<em>Main</em>' : ''}</div>`).join('');
}
function productSheet(id) {
  const p = S.products.find((x) => x.id === id) || { active: true };
  formImages = (p.images && p.images.length ? p.images : p.image ? [p.image] : []).slice();
  const cats = catNames();
  uploading = 0;
  openSheet(id ? 'Edit product' : 'New product', `
  <form id="prodForm" data-id="${esc(id || '')}">
    <label class="fld"><span>Product name</span><input name="name" required maxlength="120" value="${esc(p.name || '')}"></label>
    <label class="fld"><span>Category</span><select name="category" required><option value="">Select a category</option>${cats.map((c) => `<option value="${esc(c)}"${p.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>${cats.length ? '' : '<small>No category yet. Make one first on the <a href="#categories">Categories</a> page.</small>'}</label>
    <div class="row2">
      <label class="fld"><span>Selling price (Tk)</span><input name="price" type="number" min="0" step="1" required value="${esc(p.price ?? '')}"></label>
      <label class="fld"><span>Old price (Tk, optional)</span><input name="oldPrice" type="number" min="0" step="1" value="${esc(p.oldPrice || '')}"></label>
    </div>
    <div class="row2"><label class="fld"><span>Buying price (Tk, for profit)</span><input name="cost" type="number" min="0" step="1" value="${esc(p.cost || '')}"></label><label class="fld"><span>SKU (optional)</span><input name="sku" maxlength="40" value="${esc(p.sku || '')}"></label></div>
    <div class="toggle"><div><b>Count stock for this product</b><small>Off means it is always available. On shows "Out of stock" in the shop at zero.</small></div><button type="button" class="sw" id="trackSw" role="switch" aria-checked="${!!p.trackStock}"></button></div>
    <div id="stockBox" ${p.trackStock ? '' : 'hidden'}><div class="row2"><label class="fld"><span>In stock</span><input name="stock" type="number" step="1" value="${esc(p.stock ?? 0)}"></label><label class="fld"><span>Warn me below</span><input name="lowStock" type="number" min="0" value="${esc(p.lowStock ?? 5)}"></label></div>
    <div class="row2"><label class="fld"><span>Supplier</span><input name="supplier" list="supList" value="${esc(p.supplier || '')}"><datalist id="supList">${S.suppliers.map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist></label><label class="fld"><span>Warehouse</span><input name="warehouse" list="whList" value="${esc(p.warehouse || '')}"><datalist id="whList">${S.warehouses.map((x) => `<option value="${esc(x.name)}">`).join('')}</datalist></label></div></div>
    <div class="row2"><label class="fld"><span>Colours (optional)</span><input name="colors" maxlength="200" value="${esc((p.colors || []).join(', '))}" placeholder="Black, White"></label><label class="fld"><span>Sizes (optional)</span><input name="sizes" maxlength="200" value="${esc((p.sizes || []).join(', '))}" placeholder="M, L, XL"></label></div>
    <label class="fld"><span>Search words (optional)</span><input name="keywords" maxlength="300" value="${esc(p.keywords || '')}" placeholder="ghori, ঘড়ি, smart watch, gift"><small class="muted">Extra words customers may type to find this product.</small></label>
    <label class="fld"><span>Google title (optional)</span><input name="seoTitle" maxlength="70" value="${esc(p.seoTitle || '')}" placeholder="Shown in search results and on the browser tab"></label>
    <label class="fld"><span>Label on the card</span><select name="badge">${[['', 'None'], ['best', 'Best seller'], ['trend', 'Trending'], ['new', 'New']].map(([k, l]) => `<option value="${k}"${(p.badge || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <div class="fld"><span>Photos (first one is the main photo)</span><div class="imgs" id="imgs">${imgsHtml()}</div>
      <div class="actions"><label class="btn sm" style="cursor:pointer">Upload from phone<input id="imgFile" type="file" accept="image/*" multiple hidden></label></div>
      <details><summary class="muted">Or use image links</summary><textarea id="imgUrls" placeholder="One link per line" style="min-height:64px"></textarea></details></div>
    <div class="fld"><span>Video (optional, MP4 or WEBM, up to 100 MB)</span><div id="vidBox">${vidHtml(p.video)}</div>
      <div class="actions"><label class="btn sm" style="cursor:pointer">Upload video<input id="vidFile" type="file" accept="video/mp4,video/webm" hidden></label><span class="muted" id="vidMsg"></span></div>
      <details><summary class="muted">Or use a video link</summary><input id="vidUrl" name="video" type="url" placeholder="https://… .mp4" value="${esc(p.video || '')}"></details></div>
    <label class="fld"><span>Description</span><textarea name="description" maxlength="1500">${esc(p.description || '')}</textarea></label>
    <div class="toggle"><div><b>Show in the shop</b><small>Turn off to hide it without deleting.</small></div><button type="button" class="sw" id="activeSw" role="switch" aria-checked="${p.active !== false}"></button></div>
    <div class="actions"><button class="btn primary" type="submit" id="saveProd">Save product</button>${id ? '<button class="btn danger" type="button" data-act="delprod">Delete</button>' : ''}</div>
  </form>`);
}

/* ======================= CATEGORIES ======================= */
function categories() {
  const count = (c) => S.products.filter((p) => (p.category || '') === c).length;
  const rows = catNames();
  return `<section class="card p"><h2>Categories <span class="muted">${rows.length}</span></h2>
  <form id="newCatForm" class="tools"><input name="n" required maxlength="40" placeholder="New category name"><button class="btn primary" type="submit">+ Add category</button></form>
  ${rows.length ? `<div class="tw"><table class="rt"><thead><tr><th>Category</th><th>Products</th><th class="r"></th></tr></thead><tbody>${rows.map((c, i) => `<tr><td>${(S.settings.catImages || {})[c] ? `<img src="${esc(S.settings.catImages[c])}" alt="" style="width:36px;height:36px;object-fit:cover;vertical-align:middle;margin-right:8px">` : ''}<b>${esc(c)}</b></td><td data-l="Products">${count(c)}</td><td class="r">${i ? `<button class="btn sm" data-act="catup" data-c="${esc(c)}" aria-label="Move up">↑</button> ` : ''}<label class="btn sm" style="cursor:pointer">Picture<input type="file" accept="image/*" class="catpic" data-c="${esc(c)}" hidden></label> <button class="btn sm" data-act="renamecat" data-c="${esc(c)}">Rename</button>${count(c) ? '' : ` <button class="btn sm danger" data-act="delcat" data-c="${esc(c)}">Delete</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No categories yet</b>Add one here, then pick it when you add a product.</div>'}</section>`;
}

/* ======================= CUSTOMERS ======================= */
function customerList() {
  const map = new Map();
  const key = (x) => (x.email || x.phone || x.uid || '').toLowerCase();
  S.users.forEach((u) => { const k = key(u); if (k) map.set(k, { name: u.name || '', email: u.email || '', phone: u.phone || '', sid: u.supportId || '', member: true, orders: 0, spent: 0, last: 0 }); });
  S.orders.forEach((o) => {
    const k = (o.email || o.phone || '').toLowerCase();
    if (!k) return;
    const c = map.get(k) || map.get((o.phone || '').toLowerCase()) || { name: o.name, email: o.email || '', phone: o.phone || '', member: false, orders: 0, spent: 0, last: 0 };
    c.orders++;
    if (!DEAD.includes(o.status)) c.spent += Number(o.total) || 0;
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
  const all = customerList();
  const list = all.filter((c) => !q || [c.name, c.email, c.phone, c.sid, (c.sid || '').replace(/-/g, '')].some((x) => String(x).toLowerCase().includes(q)));
  return `<section class="card p"><h2>Customers <span class="muted">${list.length} of ${all.length}</span></h2>
  <div class="tools"><input id="custQ" type="search" placeholder="Search name, phone, email or support ID" value="${esc(custQuery)}"></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th class="r">Spent</th><th>Type</th></tr></thead><tbody>${list.map((c) => `<tr><td><div class="who"><span class="av">${esc(initials(c.name))}</span><div><b>${esc(c.name || 'Unnamed')}</b><small>${esc(c.email)}</small>${c.sid ? `<small>ID: ${esc(c.sid)}</small>` : ''}</div></div></td><td data-l="Phone"><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></td><td class="hm" data-l="Orders">${c.orders}</td><td class="r" data-l="Spent"><b>${money(c.spent)}</b></td><td><span class="pill ${c.member ? 'on' : ''}">${c.member ? 'Account' : 'Guest'}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No customers yet</b>People who register or order appear here.</div>'}</section>`;
}

/* ======================= COUPONS ======================= */
const usedBy = (code) => S.orders.filter((o) => o.coupon === code && !DEAD.includes(o.status)).length;
const synced = {};
function syncCoupons() {
  if (S.errors.orders || S.errors.coupons) return;
  for (const c of S.coupons.filter((x) => x.limit)) {
    const n = usedBy(c.code);
    if (synced[c.code] !== n) { synced[c.code] = n; db.setCouponUse(c.code, n).catch(() => { delete synced[c.code]; }); }
  }
}
function coupons() {
  syncCoupons();
  return `<section class="card p"><h2>Coupons </h2>
  ${S.coupons.length ? `<div class="tw"><table class="rt"><thead><tr><th>Code</th><th>Discount</th><th>Minimum order</th><th>Used</th><th>Note</th><th>Status</th></tr></thead><tbody>${S.coupons.map((c) => `<tr data-act="editcoupon" data-code="${esc(c.code)}"><td><b>${esc(c.code)}</b></td><td data-l="Discount">${c.type === 'flat' ? money(c.value) + ' off' : c.value + '% off'}</td><td data-l="Used">${usedBy(c.code)}${c.limit ? ' of ' + c.limit : ''}</td><td class="hm" data-l="Minimum">${money(c.min)}</td><td class="hm">${esc(c.note || '')}</td><td><span class="pill ${c.active === false ? 'off' : 'on'}">${c.active === false ? 'Off' : 'Active'}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No coupons</b>Create a code your customers can use at checkout.</div>'}</section>`;
}

function couponSheet(code) {
  const c = S.coupons.find((x) => x.code === code) || { type: 'percent', active: true };
  openSheet(code ? 'Edit coupon' : 'New coupon', `<form id="couponForm" data-old="${esc(code || '')}">
    <label class="fld"><span>Code</span><input name="code" required maxlength="20" style="text-transform:uppercase" value="${esc(c.code || '')}"${code ? ' readonly' : ''}></label>
    <div class="row2"><label class="fld"><span>Type</span><select name="type"><option value="percent"${c.type !== 'flat' ? ' selected' : ''}>Percent off</option><option value="flat"${c.type === 'flat' ? ' selected' : ''}>Flat amount off</option></select></label>
    <label class="fld"><span>Value</span><input name="value" type="number" min="1" required value="${esc(c.value ?? '')}"></label></div>
    <label class="fld"><span>Minimum order (Tk)</span><input name="min" type="number" min="0" value="${esc(c.min ?? 0)}"></label>
    <div class="row2"><label class="fld"><span>Highest discount (Tk, optional)</span><input name="maxDiscount" type="number" min="0" value="${esc(c.maxDiscount || '')}"></label><label class="fld"><span>Last day (optional)</span><input name="expires" type="date" value="${esc(c.expires || '')}"></label></div>
    <label class="fld"><span>How many orders may use it (optional)</span><input name="limit" type="number" min="0" placeholder="No limit" value="${esc(c.limit || '')}"></label>
    <label class="fld"><span>Note (shown to you only)</span><input name="note" maxlength="80" value="${esc(c.note || '')}"></label>
    <div class="toggle"><div><b>Active</b></div><button type="button" class="sw" id="coupActive" role="switch" aria-checked="${c.active !== false}"></button></div>
    <div class="actions"><button class="btn primary" type="submit">Save coupon</button>${code ? '<button class="btn danger" type="button" data-act="delcoupon" data-code="' + esc(code) + '">Delete</button>' : ''}</div></form>`);
}

/* ======================= MESSAGES ======================= */
function messages() {
  return `<section class="card p"><h2>Messages <span class="muted">${S.messages.length}</span></h2>
  ${S.messages.length ? `<div class="tw"><table class="rt"><thead><tr><th>From</th><th>Message</th><th>Received</th></tr></thead><tbody>${S.messages.map((m) => `<tr data-act="msg" data-id="${esc(m.id)}"><td><div class="who"><span class="av">${esc(initials(m.name))}</span><div><b>${m.read ? '' : '● '}${esc(m.name)}</b><small>${esc(m.phone)}</small></div></div></td><td data-l="Message">${esc(String(m.text || '').slice(0, 90))}</td><td class="hm">${esc(when(m.createdAt))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>No messages</b>Messages from the Help page show up here.</div>'}</section>`;
}
function msgSheet(id) {
  const m = S.messages.find((x) => x.id === id);
  if (!m) return;
  const wa = String(m.phone || '').replace(/^0/, '880');
  openSheet('Message', `<div class="card"><dl class="kv"><dt>From</dt><dd>${esc(m.name)}</dd><dt>Phone</dt><dd><a href="tel:${esc(m.phone)}">${esc(m.phone)}</a> · <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></dd><dt>Sent</dt><dd>${esc(when(m.createdAt))}</dd></dl><p style="margin-top:12px;white-space:pre-wrap">${esc(m.text)}</p></div>
  <div class="actions"><button class="btn" data-act="msgread" data-id="${esc(m.id)}">${m.read ? 'Mark unread' : 'Mark as read'}</button><button class="btn danger" data-act="delmsg" data-id="${esc(m.id)}">Delete</button></div>`);
  if (!m.read) { m.read = true; db.updateMessage(m.id, { read: true }).catch(() => {}); paintShell(); }
}

/* ======================= SETTINGS ======================= */
function settings() {
  const st = S.settings || {};
  const val = (k, fb = '') => esc(st[k] ?? CONFIG[k] ?? fb);
  const soc = (k) => esc(st[k] ?? CONFIG.social?.[k] ?? '');
  const notices = Array.isArray(st.notices) && st.notices.length ? st.notices : CONFIG.notices;
  const dh = st.deliveryDhaka ?? CONFIG.delivery.dhaka;
  const dout = st.deliveryOutside ?? CONFIG.delivery.outside;
  return `  <form id="setForm"><div class="set-grid">
    <section class="card p"><h2>Contact details (shown in the footer and Help)</h2>
      <label class="fld"><span>Shop address</span><input name="address" value="${val('address')}" placeholder="House 12, Road 3, Dhanmondi, Dhaka"></label>
      <div class="row2"><label class="fld"><span>Hotline</span><input name="hotline" value="${val('hotline')}" placeholder="01XXXXXXXXX"></label>
      <label class="fld"><span>WhatsApp number</span><input name="whatsapp" value="${val('whatsapp')}" placeholder="8801XXXXXXXXX"></label></div>
      <label class="fld"><span>Email</span><input name="email" type="email" value="${val('email')}"></label></section>
    <section class="card p"><h2>Social media links</h2><small class="muted">Only the filled ones show as icons in the footer.</small><div style="height:10px"></div>
      ${['facebook', 'instagram', 'youtube', 'tiktok'].map((k) => `<label class="fld"><span>${k[0].toUpperCase() + k.slice(1)}</span><input name="${k}" type="url" value="${soc(k)}" placeholder="https://"></label>`).join('')}</section>
    <section class="card p"><h2>Delivery charge (Tk)</h2><div class="row2"><label class="fld"><span>Inside Dhaka</span><input name="deliveryDhaka" type="number" min="0" value="${esc(dh)}"></label><label class="fld"><span>Outside Dhaka</span><input name="deliveryOutside" type="number" min="0" value="${esc(dout)}"></label></div></section>
    <section class="card p"><h2>Notice bar on the home page</h2><label class="fld"><span>One message per line</span><textarea name="notices" style="min-height:110px">${esc(notices.join('\n'))}</textarea></label></section>
    <section class="card p"><h2>Product page</h2><div class="toggle"><div><b>Show how many people saved a product</b><small>"12 people have saved this to their wishlist" on the product page.</small></div><button type="button" class="sw" id="showWish" aria-label="Show wishlist count" role="switch" aria-checked="${st.showWishCount !== false}"></button></div></section>
    </div><button class="btn primary block" type="submit" id="saveSet" style="margin-top:4px">Save settings</button>
  </form>
  <section class="card p" style="margin-top:16px"><h2>Security checklist</h2><p class="muted">Admin email check: ${CONFIG.adminEmail ? '<b>on</b> (' + esc(CONFIG.adminEmail) + ')' : '<b>off</b>. Set <code>adminEmail</code> in js/config.js.'}<br>Firestore rules: publish <code>firestore.rules.secure</code> (with your admin email) before real customers use the shop.</p></section>`;
}

const FAKE = /^(0170000|0180000|0190000)/;
function payments() {
  const st = S.settings || {};
  const meths = Array.isArray(st.payMethods) && st.payMethods.length ? st.payMethods : CONFIG.payment.methods;
  const online = typeof st.payOnline === 'boolean' ? st.payOnline : CONFIG.payment.online;
  const gw = st.gateway || CONFIG.payment.gateway || {};
  const prov = gw.provider || 'sslcommerz';
  return `<form id="payForm"><div class="set-grid">
    <section class="card p"><h2>Pay by mobile banking (manual)</h2>
      <div class="toggle"><div><b>Accept bKash, Nagad and Rocket</b><small>The customer sends money to your number, then types the TrxID. You check it in Orders and tap "Payment received".</small></div><button type="button" class="sw" id="payOnline" aria-label="Accept bKash, Nagad and Rocket" role="switch" aria-checked="${online}"></button></div>
      <div id="pmRows">${meths.map((m) => pmRow(m)).join('')}</div>
      <button type="button" class="btn sm" data-act="addpm">+ Add method</button>
      ${meths.some((m) => FAKE.test(m.number || '')) ? '<div class="banner" style="margin:14px 0 0;box-shadow:none">These look like sample numbers. Replace them with your real bKash, Nagad and Rocket numbers.</div>' : ''}</section>
    <section class="card p"><h2>Payment gateway (automatic)</h2>
      <div class="toggle"><div><b>Let customers pay on a secure payment page</b><small>Fill in your SSLCommerz Store ID and password, turn this on and save. Try it in Test mode first.</small></div><button type="button" class="sw" id="gwOn" aria-label="Payment gateway" role="switch" aria-checked="${!!gw.enabled}"></button></div>
      <label class="fld"><span>Provider</span><select id="gwProv">${[['sslcommerz', 'SSLCommerz'], ['custom', 'Other (my own payment server)']].map(([k, l]) => `<option value="${k}"${(prov === 'custom') === (k === 'custom') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="fld"><span>Button text at checkout</span><input id="gwLabel" maxlength="40" value="${esc(gw.label || 'Card or mobile banking')}"></label>
      <div class="row2"><label class="fld"><span>Mode</span><select id="gwMode"><option value="sandbox"${gw.mode !== 'live' ? ' selected' : ''}>Test (sandbox)</option><option value="live"${gw.mode === 'live' ? ' selected' : ''}>Live</option></select></label>
      <label class="fld"><span>Store ID</span><input id="gwKey" autocomplete="off" value="${esc(gw.publicKey || '')}"></label></div>
      <label class="fld" data-gw="sslcommerz"${prov === 'custom' ? ' hidden' : ''}><span>Store password</span><input id="gwPass" type="password" autocomplete="new-password"><small>Saved locked on the server. Leave empty to keep the saved one.</small></label>
      <label class="fld" data-gw="custom"${prov === 'custom' ? '' : ' hidden'}><span>Your payment server address</span><input id="gwUrl" type="url" value="${esc(gw.url || '')}" placeholder="https://"><small>See docs/PAYMENT_GATEWAY.md.</small></label></section>
    </div><button class="btn primary block" type="submit" id="savePay" style="margin-top:4px">Save payment settings</button></form>`;
}

const EVENTS = [['order.created', 'A new order is placed'], ['order.status', 'An order status changes'], ['message.created', 'A customer sends a message']];
function integrations() {
  const list = S.settings.integrations || [];
  return `<section class="card"><h2>Connected websites and APIs <span class="muted">${list.length}</span></h2>
  <div class="tools"><span class="muted">Each connection receives a small JSON message when something happens in your shop (for example to update a spreadsheet, send an SMS or tell a courier service). Do not put secret passwords here: these addresses are saved in public shop settings.</span></div>
  ${list.length ? `<div class="tw"><table class="rt"><thead><tr><th>Name</th><th>Address</th><th>Sends when</th><th>Status</th></tr></thead><tbody>${list.map((h, i) => `<tr data-act="edithook" data-i="${i}"><td><b>${esc(h.name)}</b></td><td class="hm" data-l="Address">${esc(h.url.replace(/^https?:\/\//, '').slice(0, 42))}</td><td data-l="Events">${(h.events || []).map((e) => `<span class="pill">${esc(e)}</span>`).join(' ') || '-'}</td><td><span class="pill ${h.enabled === false ? 'off' : 'on'}">${h.enabled === false ? 'Off' : 'Active'}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><b>Nothing connected yet</b>Add a connection to send your orders to another website or tool.<div class="actions" style="justify-content:center;margin-top:12px"><button class="btn primary" data-act="newhook">+ Add connection</button></div></div>'}</section>`;
}
function hookSheet(i) {
  const h = i === '' ? { enabled: true, events: ['order.created'] } : S.settings.integrations[Number(i)];
  openSheet(i === '' ? 'New connection' : 'Edit connection', `<form id="hookForm" data-i="${i}">
    <label class="fld"><span>Name</span><input name="name" required maxlength="40" value="${esc(h.name || '')}" placeholder="e.g. Orders to Google Sheet"></label>
    <label class="fld"><span>Address that receives the data (URL)</span><input name="url" type="url" required value="${esc(h.url || '')}" placeholder="https://"></label>
    <div class="fld"><span>Send a message when</span>${EVENTS.map(([k, l]) => `<label class="toggle" style="padding:6px 0"><span>${l}</span><input type="checkbox" name="ev" value="${k}"${(h.events || []).includes(k) ? ' checked' : ''}></label>`).join('')}</div>
    <div class="row2"><label class="fld"><span>Header name (optional)</span><input name="headerName" value="${esc(h.headerName || '')}" placeholder="X-Api-Key"></label><label class="fld"><span>Header value (optional)</span><input name="headerValue" value="${esc(h.headerValue || '')}"></label></div>
    <small class="muted" style="display:block;margin:-6px 0 14px">With a header, the other site must allow requests from this shop (CORS). Without one the message is sent but its answer cannot be read.</small>
    <div class="toggle"><div><b>Active</b></div><button type="button" class="sw" id="hookOn" role="switch" aria-checked="${h.enabled !== false}"></button></div>
    <div class="actions"><button class="btn primary" type="submit">Save connection</button><button class="btn" type="button" data-act="testhook">Send a test</button>${i !== '' ? '<button class="btn danger" type="button" data-act="delhook">Delete</button>' : ''}</div></form>`);
}

const pmRow = (m = {}) => `<div class="pm"><input data-pm="name" placeholder="Name" value="${esc(m.name || '')}"><input data-pm="number" placeholder="Number" value="${esc(m.number || '')}">
  <label class="pm-logo" title="Upload logo">${m.logo ? `<img src="${esc(m.logo)}" alt="${esc(m.name || '')} logo">` : '<span>+ Logo</span>'}<input type="file" accept="image/*"></label>
  <input data-pm="color" type="hidden" value="${esc(m.color || '#5b3fd9')}"><input data-pm="logo" type="hidden" value="${esc(m.logo || '')}"></div>`;
// a small PNG (keeps transparency), light enough to live in shop settings
const logoData = (file) => new Promise((ok, no) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const k = Math.min(1, 240 / img.width, 96 / img.height), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url); ok(cv.toDataURL('image/png'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('bad image')); };
  img.src = url;
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'gwProv') document.querySelectorAll('[data-gw]').forEach((el) => { el.hidden = el.dataset.gw !== e.target.value; });
});
document.addEventListener('change', async (e) => {
  const box = e.target.closest?.('.pm-logo');
  const file = box && e.target.files?.[0];
  if (!file) return;
  try {
    const data = await logoData(file);
    box.parentElement.querySelector('[data-pm=logo]').value = data;
    let img = box.querySelector('img');
    if (!img) { box.querySelector('span')?.remove(); img = document.createElement('img'); img.alt = 'logo'; box.prepend(img); }
    img.src = data;
    toast('Logo added. Press Save.');
  } catch { toast('That picture could not be opened', true); }
});

async function saveSettings(form, btn) {
  const f = new FormData(form);
  const patch = {};
  ['address', 'hotline', 'whatsapp', 'email', 'facebook', 'instagram', 'youtube', 'tiktok'].forEach((k) => { if (f.has(k)) patch[k] = String(f.get(k) || '').trim(); });
  if (f.has('deliveryDhaka')) { patch.deliveryDhaka = Number(f.get('deliveryDhaka')) || 0; patch.deliveryOutside = Number(f.get('deliveryOutside')) || 0; }
  if (f.has('notices')) patch.notices = String(f.get('notices') || '').split('\n').map((x) => x.trim()).filter(Boolean);
  if ($('#showWish')) patch.showWishCount = $('#showWish').getAttribute('aria-checked') === 'true';
  if ($('#payOnline')) {
    patch.payOnline = $('#payOnline').getAttribute('aria-checked') === 'true';
    patch.payMethods = [...document.querySelectorAll('#pmRows .pm')].map((r, i) => {
      const name = r.querySelector('[data-pm=name]').value.trim();
      return { id: (name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'm' + i), name, number: r.querySelector('[data-pm=number]').value.trim(), color: r.querySelector('[data-pm=color]').value, logo: r.querySelector('[data-pm=logo]').value };
    }).filter((m) => m.name && m.number);
    patch.gateway = { enabled: $('#gwOn').getAttribute('aria-checked') === 'true', provider: $('#gwProv').value, label: $('#gwLabel').value.trim(), mode: $('#gwMode').value, publicKey: $('#gwKey').value.trim(), url: $('#gwUrl').value.trim() };
    const g = patch.gateway;
    if (g.provider === 'custom' && g.enabled && !/^https:\/\//.test(g.url)) { toast('Enter your payment server address (it must start with https://)', true); return; }
    const password = $('#gwPass').value;
    if (g.provider === 'sslcommerz' && !db.isDemo && (g.enabled || password)) {
      busy(btn, true);
      try { await (await import('./connect.js?v=20261224211857')).saveGateway({ storeId: g.publicKey, password, live: g.mode === 'live' }); $('#gwPass').value = ''; }
      catch (e) { busy(btn, false); toast(e.message, true); return; }
      busy(btn, false);
    }
  }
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

$('#menuBtn').addEventListener('click', openMenu);
$('#scrim').addEventListener('click', closeMenu);
const togglePop = (btn, pop) => btn.addEventListener('click', (e) => { e.stopPropagation(); const open = pop.hidden; document.querySelectorAll('.pop').forEach((p) => (p.hidden = true)); pop.hidden = !open; });
togglePop($('#bellBtn'), $('#bellPop'));
togglePop($('#meBtn'), $('#mePop'));
$('#gSearch').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#gQ').value.trim();
  if (!q) return;
  if (/^(kk|\d)/i.test(q) || /^[a-z0-9]{8,}$/i.test(q)) { ordQuery = q; ordFilter = 'all'; location.hash = '#orders'; } else { prodQuery = q; location.hash = '#products'; }
  render();
  $('#gQ').blur();
});

document.addEventListener('click', async (e) => {
  if (!e.target.closest('.pop-wrap')) document.querySelectorAll('.pop').forEach((p) => (p.hidden = true));
  else if (e.target.closest('.pop a, .pop .pi')) document.querySelectorAll('.pop').forEach((p) => (p.hidden = true));
  const sw = e.target.closest('.sw');
  if (sw) { flip(sw); if (sw.id === 'trackSw') $('#stockBox').hidden = sw.getAttribute('aria-checked') !== 'true'; return; }
  if (e.target.closest('[data-close]')) return closeSheet();
  const kp = e.target.closest('[data-filter]');
  if (kp) { ordFilter = kp.dataset.filter; ordQuery = ''; ordDays = 'all'; if (cur() === 'orders') render(); else if (kp.tagName !== 'A') location.hash = '#orders'; return; }
  // call and WhatsApp links sit inside a clickable order: let the link work, do not open the order
  if (e.target.closest('a[href^="tel:"], a[href^="https://wa.me/"]')) return;
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  try {
    if (X.acts[act]) { await X.acts[act](el, e); return; }
    if (act === 'logout') db.logout();
    else if (act === 'period') { period = el.dataset.p; render(); }
    else if (act === 'ordcsv') exportOrders();
    else if (act === 'reload') { await loadAll(); toast('Refreshed'); }
    else if (act === 'order') orderSheet(id);
    else if (act === 'addrok') {
      busy(el, true);
      await db.updateOrder(id, { addressOk: true });
      S.orders.find((o) => o.orderId === id).addressOk = true;
      toast('Marked as confirmed'); orderSheet(id); render();
    }
    else if (act === 'status') {
      busy(el, true);
      await db.updateOrder(id, { status: el.dataset.s });
      db.fireHooks('order.status', { orderId: id, status: el.dataset.s });
      const oo = S.orders.find((o) => o.orderId === id), was = oo.status;
      oo.status = el.dataset.s;
      if (X.onStatus) await X.onStatus(oo, el.dataset.s, was);
      syncCoupons();
      toast('Order updated'); closeSheet(); render();
    } else if (act === 'paid') {
      busy(el, true);
      await db.updateOrder(id, { paymentStatus: 'paid' });
      S.orders.find((o) => o.orderId === id).paymentStatus = 'paid';
      toast('Payment marked as received'); orderSheet(id); render();
    } else if (act === 'delorder') {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete for good'; return; }
      if (X.beforeDelete) await X.beforeDelete(S.orders.find((o) => o.orderId === id));
      await db.deleteOrder(id);
      S.orders = S.orders.filter((o) => o.orderId !== id);
      toast('Order deleted'); closeSheet(); render();
    } else if (act === 'newprod') productSheet('');
    else if (act === 'editprod') productSheet(id);
    else if (act === 'rmvid') { setVideo(''); $('#vidMsg').textContent = ''; }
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
    } else if (act === 'catup') {
      const names = catNames(), i = names.indexOf(el.dataset.c);
      if (i > 0) { [names[i - 1], names[i]] = [names[i], names[i - 1]]; await saveCats(names); render(); }
    } else if (act === 'delcat') {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again'; return; }
      await saveCats(catNames().filter((c) => c !== el.dataset.c));
      toast('Category deleted'); render();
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
    } else if (act === 'newhook') hookSheet('');
    else if (act === 'edithook') hookSheet(el.dataset.i);
    else if (act === 'delhook') {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Tap again to delete'; return; }
      const list = (S.settings.integrations || []).filter((_, k) => k !== Number($('#hookForm').dataset.i));
      await db.saveSettings({ integrations: list });
      S.settings.integrations = list;
      toast('Connection deleted'); closeSheet(); render();
    } else if (act === 'testhook') {
      const f = new FormData($('#hookForm'));
      const h = { url: String(f.get('url')).trim(), headerName: String(f.get('headerName') || '').trim(), headerValue: String(f.get('headerValue') || '').trim() };
      if (!/^https?:\/\//.test(h.url)) { toast('Enter the address first', true); return; }
      busy(el, true);
      try {
        const r = await db.sendHook(h, 'test', { message: 'Test message from your shop admin', orderId: 'KK000000' });
        toast(r.status ? 'Sent. They answered ' + r.status : 'Sent. (The other site cannot be read, so check that it received it.)');
      } catch { toast('Could not reach that address (blocked or wrong)', true); }
      busy(el, false);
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
  if (t.classList.contains('catpic') && t.files[0]) {
    const file = t.files[0], name = t.dataset.c;
    t.value = '';
    try {
      toast('Uploading…');
      const url = db.isDemo ? await (await import('../js/util.js?v=20261224211857')).shrinkImage(file, 300, 0.75) : await X.upload(file);
      const catImages = { ...(S.settings.catImages || {}), [name]: url };
      await db.saveSettings({ catImages }); S.settings.catImages = catImages;
      toast('Picture saved'); render();
    } catch (ex) { toast(ex.message, true); }
    return;
  }
  if (t.id === 'ordDays') { ordDays = t.value; render(); }
  else if (t.id === 'ordSort') { ordSort = t.value; render(); }
  else if (t.id === 'imgFile') {
    const form = $('#prodForm'), picked = [...t.files], mine = formImages;
    t.value = '';
    lockSave(form, 1);
    const { shrinkImage } = await import('../js/util.js?v=20261224211857');
    for (const f of picked) {
      try {
        let url = '';
        if (S.settings.serverUrl && X.upload && !db.isDemo) {
          toast('Uploading photo…');
          try { url = await X.upload(f); toast('Photo uploaded'); } catch (ex) { toast(ex.message + ' Photo saved inside the product instead.', true); }
        }
        mine.push(url || await shrinkImage(f, 800, 0.78));
      } catch { toast('Could not open that photo', true); }
      // The form may have been closed, or another product opened, while this was uploading.
      if (form.isConnected) $('#imgs').innerHTML = imgsHtml();
    }
    if (form.isConnected) lockSave(form, -1);
  } else if (t.id === 'vidFile' && t.files[0]) {
    const form = $('#prodForm'), file = t.files[0], msg = $('#vidMsg');
    t.value = '';
    lockSave(form, 1);
    try {
      const url = await X.upload(file, (n) => (msg.textContent = `Uploading ${n}%`));
      if (form.isConnected) { setVideo(url); msg.textContent = 'Video added'; }
    } catch (ex) { msg.textContent = ex.message; }
    if (form.isConnected) lockSave(form, -1);
  }
});

document.addEventListener('submit', async (e) => {
  const form = e.target;
  if (form.id === 'loginForm') return;
  e.preventDefault();
  const btn = form.querySelector('[type=submit]');
  try {
    if (X.forms[form.id]) { await X.forms[form.id](form, btn); return; }
    if (form.id === 'prodForm') {
      const f = new FormData(form);
      const extra = $('#imgUrls').value.split(/\s+/).map((x) => x.trim()).filter((x) => /^https?:\/\//.test(x));
      const images = [...formImages, ...extra];
      const old = S.products.find((p) => p.id === form.dataset.id) || {};
      const data = {
        name: String(f.get('name')).trim(), category: String(f.get('category')).trim(), price: Number(f.get('price')) || 0,
        oldPrice: Number(f.get('oldPrice')) || 0, badge: String(f.get('badge') || ''), description: String(f.get('description')).trim(),
        cost: Number(f.get('cost')) || 0, sku: String(f.get('sku') || '').trim(), trackStock: $('#trackSw').getAttribute('aria-checked') === 'true',
        ...($('#trackSw').getAttribute('aria-checked') === 'true' ? { stock: Math.trunc(Number(f.get('stock')) || 0), lowStock: Number(f.get('lowStock')) || 5, supplier: String(f.get('supplier') || '').trim(), warehouse: String(f.get('warehouse') || '').trim() } : {}),
        keywords: String(f.get('keywords') || '').trim(), seoTitle: String(f.get('seoTitle') || '').trim(), colors: list(f.get('colors')), sizes: list(f.get('sizes')),
        image: images[0] || '', images, video: String(f.get('video') || '').trim(), active: $('#activeSw').getAttribute('aria-checked') === 'true'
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
    } else if (form.id === 'newCatForm') {
      const n = String(new FormData(form).get('n')).trim();
      if (!n) return;
      if (catNames().some((c) => c.toLowerCase() === n.toLowerCase())) { toast('That category already exists', true); return; }
      busy(btn, true);
      await saveCats([...catNames(), n]);
      toast('Category added'); render();
    } else if (form.id === 'catForm') {
      const old = form.dataset.old, nu = new FormData(form).get('n').trim();
      busy(btn, true);
      if (!nu) { busy(btn, false); return; }
      const names = [...new Set(catNames().map((c) => (c === old ? nu : c)))];
      for (const p of S.products.filter((x) => (x.category || '') === old)) await db.saveProduct({ id: p.id, category: nu });
      await saveCats(names);
      const pics = { ...(S.settings.catImages || {}) };
      if (pics[old] && nu !== old) { pics[nu] = pics[old]; delete pics[old]; await db.saveSettings({ catImages: pics }); S.settings.catImages = pics; }
      await refreshProducts();
      toast('Category renamed'); closeSheet(); render();
    } else if (form.id === 'setForm' || form.id === 'payForm') await saveSettings(form, btn);
    else if (form.id === 'hookForm') {
      const f = new FormData(form);
      const h = { name: String(f.get('name')).trim(), url: String(f.get('url')).trim(), events: f.getAll('ev'), headerName: String(f.get('headerName') || '').trim(), headerValue: String(f.get('headerValue') || '').trim(), enabled: $('#hookOn').getAttribute('aria-checked') === 'true' };
      if (!h.events.length) { toast('Choose when to send a message', true); return; }
      const list = [...(S.settings.integrations || [])];
      if (form.dataset.i === '') list.push(h); else list[Number(form.dataset.i)] = h;
      busy(btn, true);
      await db.saveSettings({ integrations: list });
      S.settings.integrations = list;
      toast('Connection saved'); closeSheet(); render();
    }
  } catch (ex) {
    busy(btn, false);
    toast('Failed (' + errCode(ex) + ')', true);
  }
});

// "Black, White" becomes ['Black', 'White']. "~" is kept for the cart, so it is removed here.
const list = (v) => [...new Set(String(v || '').split(',').map((x) => x.replace(/[~"<>]/g, '').trim()).filter(Boolean))];

async function refreshProducts() {
  S.products = await db.getProducts(true);
  S.products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}


/* Auth starts last so every table above exists before the first render. */
db.onAuth(async (user) => {
  $('#splash').hidden = true;
  S.role = '';
  if (user && !db.isDemo && !db.adminEmailOk(user.email)) {
    const hash = await hashEmail(user.email);
    const member = ((await db.getSettings().catch(() => ({}))).staff || []).find((m) => m.hash === hash);
    S.role = member && ROLES[member.role] ? member.role : '';
  }
  if (user && !db.isDemo && !db.adminEmailOk(user.email) && !S.role) {
    $('#loginErr').textContent = 'This account is not allowed to use the admin panel.';
    $('#loginErr').hidden = false;
    await db.logout();
    $('#loginView').hidden = false;
    return;
  }
  $('#loginView').hidden = !!user;
  $('#appView').hidden = !user;
  if (user) {
    S.user = user;
    S.myName = db.isDemo ? '' : (await db.getProfile(user.uid).catch(() => ({}))).name || '';
    route();
    await loadAll();
  }
});

/* ---------- feature modules ---------- */
const ctx = { hashEmail, S, X, db, CONFIG, $, esc, num, money, when, dayKey, STATUS, FLOW, openSheet, closeSheet, toast, busy, errCode, render, ico, spark, initials, ago, customerList, payPill, orderSheet, itemsN, loadAll, paintIcons, refreshProducts, FAKE };
import('./analytics.js?v=20261224211857').then((m) => m.init(ctx));
import('./calls.js?v=20261224211857').then((m) => m.init(ctx));
import('./crm.js?v=20261224211857').then((m) => m.init(ctx));
import('./transactions.js?v=20261224211857').then((m) => m.init(ctx));
import('./refund.js?v=20261224211857').then((m) => m.init(ctx));
import('./inventory.js?v=20261224211857').then((m) => m.init(ctx));
import('./connect.js?v=20261224211857').then((m) => m.init(ctx));
import('./courier.js?v=20261224211857').then((m) => m.init(ctx));
import('./ops.js?v=20261224211857').then((m) => m.init(ctx));
import('./orderedit.js?v=20261224211857').then((m) => m.init(ctx));
import('./hub.js?v=20261224211857').then((m) => m.init(ctx));
import('./content.js?v=20261224211857').then((m) => m.init(ctx));
import('./media.js?v=20261224211857').then((m) => m.init(ctx));
import('./extra.js?v=20261224211857').then((m) => m.init(ctx));
import('./gateway.js?v=20261224211857').then((m) => m.init(ctx));
