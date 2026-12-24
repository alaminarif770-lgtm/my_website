import * as db from './db.js?v=20261224194327';
import { CONFIG } from './config.js?v=20261224194327';
import { $, $$, esc, num, money, formatDate, STATUS, normalizePhone, isValidPhone, toast, initials, shrinkImage } from './util.js?v=20261224194327';
import { mountChrome, hydrate, hideBoot, state, catalog, getWish, whenUser, signOut, refreshAccount } from './common.js?v=20261224194327';
import { icon } from './icons.js?v=20261224194327';
import { upazilaField, getUpazila, upazilaName } from './upazilas.js?v=20261224194327';
import { areaOf, districtOptions } from './bd.js?v=20261224194327';
import { getLang } from './lang.js?v=20261224194327';

mountChrome({ page: 'account' });

const TABS = [
  ['orders', 'My orders'],
  ['addresses', 'My addresses'],
  ['transactions', 'My transactions'],
  ['payments', 'Payments'],
  ['settings', 'Settings'],
  ['edit', 'Edit profile']
];
const FLOW = ['new', 'confirmed', 'shipped', 'delivered'];

if (location.hash === '#wishlist') location.replace('wishlist.html');
let tab = TABS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : 'home';
let loadFailed = false;
let orders = [];
let expanded = new Set();
let cancelAsk = null;
let loaded = false;
let newPhoto = '';
let editAddr = null;
const errorState = (t, d) => `<div class="err-state"><div class="err-ico">${icon('wifi', 34)}</div><strong>${t}</strong><p class="meta">${d}</p>${typeof loadFailed === 'string' ? `<p class="err-code">${esc(loadFailed)}</p>` : ''}<button class="btn" type="button" data-retry>Try again</button></div>`;
const spinner = (t) => `<div class="spin-wrap" role="status" aria-label="${t}"><span class="spin"></span></div>`;

/* ---------- লগইন / নতুন অ্যাকাউন্ট ---------- */
const showErr = (id, msg) => {
  const el = $(id);
  el.textContent = msg;
  el.classList.toggle('hide', !msg);
};

const labels = new WeakMap();
function busy(btn, text) {
  labels.set(btn, btn.innerHTML);
  btn.disabled = true;
  btn.classList.add('busy');
  btn.innerHTML = `<span class="spin sm"></span><span>${text}</span>`;
}
function idle(btn) {
  if (labels.has(btn)) btn.innerHTML = labels.get(btn);
  labels.delete(btn);
  btn.disabled = false;
  btn.classList.remove('busy');
}

function authTab(which) {
  const login = which === 'login';
  $('#tabLogin').setAttribute('aria-selected', login);
  $('#tabReg').setAttribute('aria-selected', !login);
  $('#loginForm').classList.toggle('hide', !login);
  $('#regForm').classList.toggle('hide', login);
  showErr('#lgErr', '');
  showErr('#rgErr', '');
}
$('#tabLogin').addEventListener('click', () => authTab('login'));
$('#tabReg').addEventListener('click', () => authTab('reg'));

$('#googleBtn').hidden = db.isDemo;
$('#orRow').hidden = db.isDemo;

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr('#lgErr', '');
  $('#lgOk').classList.add('hide');
  const email = $('#lgEmail').value.trim();
  const pass = $('#lgPass').value;
  if (!email || !pass) return showErr('#lgErr', 'ইমেইল আর পাসওয়ার্ড দিন।');
  const btn = $('#lgBtn');
  busy(btn, 'Logging in…');
  try {
    await db.loginUser(email, pass);
    $('#lgPass').value = '';
    setTimeout(() => idle(btn), 4000);
  } catch (err) {
    showErr('#lgErr', err.message);
    idle(btn);
  }
});

$('#regForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr('#rgErr', '');
  const name = $('#rgName').value.trim();
  const email = $('#rgEmail').value.trim();
  const pass = $('#rgPass').value;
  const phone = normalizePhone($('#rgPhone').value);
  if (!name || !email) return showErr('#rgErr', 'নাম আর ইমেইল দিন।');
  if (!isValidPhone(phone)) return showErr('#rgErr', 'নম্বরটি ১১ অঙ্কের হতে হবে, যেমন 01712345678।');
  const btn = $('#rgBtn');
  busy(btn, 'Creating account…');
  try {
    await db.registerUser({ name, email, password: pass, phone });
    $('#rgPass').value = '';
    setTimeout(() => idle(btn), 4000);
  } catch (err) {
    showErr('#rgErr', err.message);
    idle(btn);
  }
});

$('#googleBtn').addEventListener('click', async () => {
  showErr('#lgErr', '');
  const gb = $('#googleBtn');
  busy(gb, 'Opening Google…');
  try {
    await db.googleLogin();
    setTimeout(() => idle(gb), 4000);
  } catch (err) {
    idle(gb);
    authTab('login');
    showErr('#lgErr', err.message);
  }
});

const doLogout = async () => {
  await signOut();
  orders = [];
  loaded = false;
  tab = 'home';
  authTab('login');
  toast('লগআউট হয়েছে');
};
document.addEventListener('click', (e) => e.target.closest('#logoutBtn2') && doLogout());

/* ---------- ডেটা আনা ---------- */
async function loadData() {
  const u = state.user;
  if (!u) return;
  loadFailed = false;
  try {
    catalog.list = db.cachedProducts().filter((p) => p.active !== false);
    db.getProducts()
      .then((products) => {
        catalog.list = products.filter((p) => p.active !== false);
      })
      .catch(() => {});
    orders = await db.getMyOrders(u.uid);
    try { sessionStorage.setItem('kk_my_orders', JSON.stringify({ uid: u.uid, orders })); } catch { /* ignore */ }
  } catch (err) {
    console.error(err);
    loadFailed = String(err.code || err.message || 'error');
  }
  loaded = true;
}

/* ---------- দেখানো ---------- */
const empty = (ico, title, text, action = '') =>
  `<div class="empty-state"><div class="empty-ico" aria-hidden="true">${ico}</div><p><strong>${title}</strong></p><p class="meta">${text}</p>${action}</div>`;

function avatarHtml(size = '') {
  const u = state.user;
  const name = state.profile.name || u.name || '';
  const photo = newPhoto || state.profile.photo || u.photo || '';
  return photo
    ? `<img class="avatar ${size}" src="${esc(photo)}" alt="">`
    : `<span class="avatar ${size}">${esc(initials(name || 'Customer'))}</span>`;
}

function steps(o) {
  if (o.status === 'cancelled') return '<p class="cancelled-note">এই অর্ডার বাতিল করা হয়েছে।</p>';
  if (o.status === 'returned') return '<p class="cancelled-note">This order was returned.</p>';
  if (o.status === 'hold') return '<p class="meta">This order is on hold. We will contact you.</p>';
  const idx = FLOW.indexOf(o.status);
  return `<ol class="steps" aria-label="অর্ডারের অবস্থা">${FLOW.map(
    (k, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><span class="dot"></span>${STATUS[k]}</li>`
  ).join('')}</ol>`;
}

function orderHtml(o) {
  const open = expanded.has(o.orderId);
  const thumbs = (o.items || [])
    .slice(0, 4)
    .map((i) => {
      const p = catalog.byId(i.id);
      return p ? `<a class="thumb-a" href="product.html?id=${esc(p.id)}" aria-label="${esc(p.name)}"><img src="${esc(p.image)}" alt=""></a>` : '';
    })
    .join('');
  const more = (o.items || []).length > 4 ? `<span class="more-n">+${num(o.items.length - 4)}</span>` : '';
  const details = open
    ? `<div class="ord-more">
        ${steps(o)}
        ${o.courier?.trackingCode && o.status !== 'cancelled' ? `<p class="meta">Courier: <strong>${esc(o.courier.name || '')}</strong><br>Tracking code: <strong>${esc(o.courier.trackingCode)}</strong></p>` : ''}
        <table class="ord-items"><tbody>${(o.items || [])
          .map((i) => `<tr><td>${catalog.byId(i.id) ? `<a href="product.html?id=${esc(i.id)}">${esc(i.name)}</a>` : esc(i.name)} × ${num(i.qty)}</td><td>${money(i.price * i.qty)}</td></tr>`)
          .join('')}</tbody></table>
        <dl class="sums">
          <div><dt>পণ্যের দাম</dt><dd>${money(o.subtotal)}</dd></div>
          ${o.discount ? `<div><dt>কুপন ছাড়${o.coupon ? ' (' + esc(o.coupon) + ')' : ''}</dt><dd>−${money(o.discount)}</dd></div>` : ''}
          <div><dt>ডেলিভারি চার্জ</dt><dd>${money(o.delivery)}</dd></div>
          <div class="total"><dt>${o.payment === 'cod' || !o.payment ? 'মোট (ক্যাশ অন ডেলিভারি)' : 'মোট (অনলাইন পেমেন্ট)'}</dt><dd>${money(o.total)}</dd></div>
        </dl>
        ${['cancelled', 'returned'].includes(o.status) && o.paymentStatus === 'paid' ? '<p class="meta"><strong>আপনার পরিশোধ করা টাকা ফেরত দেওয়া হবে।</strong></p>' : o.paymentStatus === 'refunded' ? '<p class="meta"><strong>আপনার টাকা ফেরত দেওয়া হয়েছে।</strong></p>' : ''}
        <p class="meta"><strong>${esc(o.name)}</strong>, ${esc(o.phone)}<br>${esc(o.address)} (${o.area === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'})${o.note ? `<br>নোট: ${esc(o.note)}` : ''}</p>
        <div class="ord-actions">
          <button class="btn ghost small" type="button" data-invoice="${esc(o.orderId)}">ইনভয়েস ডাউনলোড</button>
          ${
            o.status === 'new'
              ? cancelAsk === o.orderId
                ? `<span class="ask">সত্যিই বাতিল করবেন?</span>
                   <button class="btn danger small" type="button" data-cancel-yes="${esc(o.orderId)}">হ্যাঁ, বাতিল করুন</button>
                   <button class="btn ghost small" type="button" data-cancel-no>না</button>`
                : `<button class="btn danger small" type="button" data-cancel="${esc(o.orderId)}">অর্ডার বাতিল করুন</button>`
              : ''
          }
        </div>
      </div>`
    : '';
  return `
    <li class="ord">
      <div class="ord-top">
        <div><strong>${esc(o.orderId)}</strong><div class="meta">${formatDate(o.createdAt)}</div></div>
        <span class="badge ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span>
      </div>
      <div class="ord-mid">
        <div class="thumbs">${thumbs}${more}</div>
        <strong class="ord-total">${money(o.total)}</strong>
      </div>
      <button class="btn ghost small" type="button" data-ord="${esc(o.orderId)}" aria-expanded="${open}">${open ? 'Hide details' : 'Details and tracking'}</button>
      ${details}
    </li>`;
}

function panelHtml() {
  if (tab === 'orders') {
    if (!loaded) return spinner('Loading');
    if (loadFailed) return errorState('We could not load your orders', 'Check your internet connection and try again.');
    return orders.length
      ? `<ul class="ord-list">${orders.map(orderHtml).join('')}</ul>`
      : empty(icon('package', 38), 'এখনো কোনো অর্ডার নেই', 'লগইন অবস্থায় দেওয়া অর্ডারগুলো এখানে দেখা যাবে।', '<a class="btn" href="index.html">কেনাকাটা শুরু করুন</a>');
  }
  if (tab === 'addresses') {
    const addrs = state.profile.addresses || [];
    const ed = editAddr && addrs.find((x) => x.id === editAddr);
    const v = (k, d = '') => esc(ed ? ed[k] || '' : d);
    return `
      <div class="addr-grid">
        ${addrs
          .map(
            (a) => `<article class="addr">
              <strong>${esc(a.label || 'ঠিকানা')}</strong>
              <p>${esc(a.name || '')}${a.phone ? ', ' + esc(a.phone) : ''}<br>${esc(a.address)}${a.landmark ? ', চিহ্ন: ' + esc(a.landmark) : ''}${a.postOffice ? ', ডাকঘর: ' + esc(a.postOffice) : ''}<br>${esc([a.thana && 'থানা: ' + a.thana, upazilaName(a.district, a.upazila), a.district].filter(Boolean).join(', '))}<br><span class="meta">${areaOf(a.district) === 'dhaka' || a.area === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'}</span></p>
              <div class="addr-act"><button class="btn ghost small" type="button" data-editaddr="${esc(a.id)}">Edit</button><button class="btn danger small" type="button" data-deladdr="${esc(a.id)}">মুছুন</button></div>
            </article>`
          )
          .join('')}
        ${addrs.length ? '' : '<p class="meta">এখনো কোনো ঠিকানা সেভ করা নেই।</p>'}
      </div>
      <form class="form card-form" id="addrForm" novalidate>
        <h2 class="mini-h">${ed ? 'Edit address' : 'নতুন ঠিকানা যোগ করুন'}</h2>
        <div class="two">
          <div class="field"><label for="adLabel">নাম দিন (যেমন বাসা, অফিস)</label><input id="adLabel" placeholder="বাসা" value="${v('label')}"></div>
          <div class="field"><label for="adName">যিনি গ্রহণ করবেন</label><input id="adName" value="${v('name', state.profile.name || state.user.name || '')}"></div>
        </div>
        <div class="field"><label for="adPhone">মোবাইল নম্বর</label><input id="adPhone" type="tel" inputmode="numeric" placeholder="01XXXXXXXXX" value="${v('phone', state.profile.phone || '')}"></div>
        <div class="two">
          <div class="field"><label for="adDistrict">জেলা</label><select id="adDistrict">${districtOptions(ed ? ed.district : '')}</select></div>
          <div class="field"><label for="adUpazila">Upazila / Thana</label>${upazilaField('adUpazila', 'adDistrict', ed ? ed.district : '', ed ? ed.upazila : '')}</div>
        </div>
        <div class="field"><label for="adPost">পোস্ট অফিস (ডাকঘর)</label><input id="adPost" value="${v('postOffice')}"></div>
        <div class="field"><label for="adAddr">বাড়ি, রাস্তা, এলাকা</label><textarea id="adAddr" placeholder="বাড়ি নম্বর, রাস্তা, গ্রাম বা মহল্লা">${v('address')}</textarea></div>
        <div class="field"><label for="adMark">Nearby landmark (optional)</label><input id="adMark" maxlength="100" value="${v('landmark')}"></div>
        <p class="meta" id="adFee">ডেলিভারি: ক্যাশ অন ডেলিভারি। ঢাকার ভেতরে ${money(CONFIG.delivery.dhaka)}, ঢাকার বাইরে ${money(CONFIG.delivery.outside)}।</p>
        <span class="err hide" id="adErr" role="alert"></span>
        <div class="form-act"><button class="btn" type="submit">${ed ? 'Update address' : 'ঠিকানা সেভ করুন'}</button>${ed ? '<button class="btn ghost" type="button" data-canceledit>Cancel</button>' : ''}</div>
      </form>`;
  }
  if (tab === 'transactions') return transactionsHtml();
  if (tab === 'payments') return paymentsHtml();
  if (tab === 'settings') return settingsHtml();
  if (tab === 'edit') return editHtml();
  return homeHtml();
}

const MENU = [
  ['orders', 'package', 'My orders', 'Track, view and cancel orders'],
  ['addresses', 'pin', 'My addresses', 'Where we deliver your orders'],
  ['transactions', 'cash', 'My transactions', 'Payments made for your orders'],
  ['payments', 'shield', 'Payments', 'Payment methods you can use'],
  ['settings', 'cog', 'Settings', 'Email, password and language']
];

const sumOf = (list) => list.filter((o) => !['cancelled', 'returned'].includes(o.status)).reduce((t, o) => t + (Number(o.total) || 0), 0);
let statsShown = false;
const stat = (cls, ic, val, label, opts = {}) => {
  const body = opts.wait ? '<b class="sk"></b>' : `<strong data-count="${Number(val) || 0}"${opts.money ? ' data-money="1"' : ''}>${opts.money ? money(val) : num(val)}</strong>`;
  const inner = `<div>${body}<span>${label}</span></div><i>${icon(ic, 26)}</i>`;
  const c = `st ${cls}${statsShown ? '' : ' in'}`;
  return opts.href ? `<a class="${c}" href="${opts.href}">${inner}</a>` : `<button type="button" class="${c}" data-tab="${opts.tab}">${inner}</button>`;
};
function statsHtml() {
  const p0 = state.profile;
  const wait = !loaded && !loadFailed;
  const running = orders.filter((o) => !['delivered', 'cancelled', 'returned'].includes(o.status)).length;
  let cartN = 0;
  try { cartN = Object.values(JSON.parse(localStorage.getItem('kk_cart') || '{}')).reduce((a, b) => a + (Number(b) || 0), 0); } catch (e) { /* ignore */ }
  const wl = getWish().length;
  const o = { wait, tab: 'orders' };
  const html = `<section class="stats" aria-label="Your account at a glance">
    ${stat('s1', 'package', orders.length, 'Total orders placed', o)}
    ${stat('s2', 'truck', running, 'Running orders', o)}
    ${stat('s3', 'cart', cartN, 'Items in cart', { href: 'cart.html' })}
    ${stat('s4', 'heart', wl, 'Products in wishlist', { href: 'wishlist.html' })}
    ${stat('s5', 'cash', sumOf(orders), 'Amount spent', { wait, money: true, tab: 'payments' })}
    ${stat('s6', 'pin', (p0.addresses || []).length, 'Saved addresses', { tab: 'addresses' })}
  </section>`;
  statsShown = true;
  return html;
}
let counted = false;
function countUp() {
  if (counted) return; // count up once, not again every time the page is redrawn
  if (loaded) counted = true;
  document.querySelectorAll('.stats [data-count]').forEach((el) => {
    const to = Number(el.dataset.count) || 0;
    if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const money0 = !!el.dataset.money, t0 = performance.now(), d = 700;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / d), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      el.textContent = money0 ? money(v) : num(v);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function homeHtml() {
  return profileCard() + statsHtml() + menuHtml();
}

function profileCard() {
  const p = state.profile;
  const addr = [p.address, upazilaName(p.district, p.upazila), p.district].filter(Boolean).join(', ');
  return `
    <section class="me-card">
      <div class="me-top">
        <span id="profAvatar">${avatarHtml('big')}</span>
        <div class="me-id">
          <h1>${esc((p.name || state.user.name || '').trim() || 'Customer')}</h1>
          ${p.supportId ? `<button class="me-sid" type="button" data-copy="${esc(p.supportId)}" aria-label="Copy support ID">ID: <b>${esc(p.supportId)}</b> ${icon('copy', 14)}</button>` : ''}
          <p>${p.phone ? '+88 ' + esc(p.phone) : '<span class="muted">Add your phone number</span>'}</p>
        </div>
        <button class="btn ghost small" type="button" data-tab="edit">${icon('edit', 16)} Edit</button>
      </div>
      <p class="me-addr">${icon('pin', 16)} ${addr ? esc(addr) : '<span class="muted">No permanent address yet</span>'}</p>
    </section>`;
}

function menuHtml() {
  return `
    <nav class="me-menu" aria-label="Account options">
      ${MENU.map(([k, ic, t, d]) => `<button type="button" data-tab="${k}"><span class="mi">${icon(ic, 20)}</span><span class="mt"><strong>${t}</strong><em>${d}</em></span>${icon('right', 18)}</button>`).join('')}
      <a href="wishlist.html"><span class="mi">${icon('heart', 20)}</span><span class="mt"><strong>Wishlist</strong><em>Items you saved for later</em></span>${icon('right', 18)}</a>
      <a href="help.html"><span class="mi">${icon('headset', 20)}</span><span class="mt"><strong>Help and contact</strong><em>We are here to help</em></span>${icon('right', 18)}</a>
    </nav>
    <button class="btn ghost danger-o" type="button" id="logoutBtn2">${icon('x', 16)} Log out</button>`;
}

const txState = (o) => (o.status === 'returned' ? ['Returned', 'returned'] : o.status === 'cancelled' ? ['Cancelled', 'cancelled'] : o.payment === 'online' ? (o.paymentStatus === 'paid' ? ['Paid', 'delivered'] : ['Verifying', 'new']) : o.status === 'delivered' ? ['Paid on delivery', 'delivered'] : ['Pay on delivery', 'new']);
const shortId = (id) => (String(id).length > 12 ? '#' + String(id).slice(-8).toUpperCase() : String(id));
function txRow(o) {
  const [lab, cls] = txState(o);
  const how = o.payment === 'online' ? esc(o.payMethod || 'Online') + (o.trxId ? ' · ' + esc(o.trxId) : '') : 'Cash on Delivery';
  const when = formatDate(o.createdAt);
  return `<li><span class="mi">${icon(o.payment === 'online' ? 'shield' : 'cash', 18)}</span><div class="tx-m"><strong>${esc(shortId(o.orderId))}</strong><em>${how}</em>${when ? `<em>${when}</em>` : ''}</div><div class="tx-r"><strong>${money(o.total || 0)}</strong><span class="tx-st ${cls}">${lab}</span></div></li>`;
}
function transactionsHtml() {
  if (!loaded) return spinner('Loading');
  if (loadFailed) return errorState('We could not load your transactions', 'Check your internet connection and try again.');
  if (!orders.length) return empty(icon('cash', 38), 'No transactions yet', 'Payments for your orders will be listed here.', '<a class="btn" href="index.html">Start shopping</a>');
  return `<ul class="tx-list">${orders.map(txRow).join('')}</ul>`;
}

function paymentsHtml() {
  const ms = CONFIG.payment?.methods || [];
  const now = new Date();
  const inMonths = (m) => orders.filter((o) => o.createdAt && new Date(typeof o.createdAt === 'object' ? (o.createdAt.seconds || 0) * 1000 : o.createdAt) >= new Date(now.getFullYear(), now.getMonth() - m, now.getDate()));
  const thisMonth = orders.filter((o) => {
    const d = new Date(typeof o.createdAt === 'object' ? (o.createdAt?.seconds || 0) * 1000 : o.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const big = (cls, ic, val, label) => `<article class="bigst ${cls}"><i>${icon(ic, 30)}</i><strong>${val}</strong><span>${label}</span></article>`;
  const spent = loaded && !loadFailed
    ? `<div class="bigs">${big('b1', 'cash', money(sumOf(thisMonth)), 'This month spent')}${big('b2', 'clock', money(sumOf(inMonths(6))), 'Last 6 months spent')}${big('b3', 'bag', money(sumOf(orders)), 'Total spent')}</div>
       <h2 class="mini-h">Payment history</h2>${orders.length ? `<ul class="tx-list">${orders.map(txRow).join('')}</ul>` : '<p class="meta">No payments yet.</p>'}
       <h2 class="mini-h">Payment methods</h2>`
    : loadFailed ? errorState('We could not load your payments', 'Check your internet connection and try again.') : spinner('Loading');
  return spent + `<div class="pay-cards">
    <article><span class="mi">${icon('cash', 20)}</span><div><strong>Cash on Delivery</strong><p class="meta">Pay in cash when your order arrives. Available everywhere.</p></div><b class="ok">Active</b></article>
    ${CONFIG.payment?.online ? `<article><span class="mi">${icon('shield', 20)}</span><div><strong>Mobile banking</strong><p class="meta">${ms.map((m) => esc(m.name)).join(', ')}. Send money, then enter the TrxID at checkout.</p></div><b class="ok">Active</b></article>` : ''}
    <article class="soon"><span class="mi">${icon('shield', 20)}</span><div><strong>Cards</strong><p class="meta">Visa, Mastercard and saved cards will be added with the payment gateway.</p></div><b>Soon</b></article>
  </div>`;
}

function settingsHtml() {
  const sid = state.profile.supportId;
  return `
    ${sid ? `<section class="card-form form"><h2 class="mini-h">Support ID</h2><p class="meta">Tell us this code when you contact support, so we can find your account.</p><button class="btn ghost" type="button" data-copy="${esc(sid)}"><b>${esc(sid)}</b> ${icon('copy', 16)}</button></section>` : ''}
    <form class="form card-form" id="mailForm" novalidate>
      <h2 class="mini-h">Email</h2>
      <div class="field"><label for="pfMail">Email</label><input id="pfMail" type="email" inputmode="email" value="${esc(state.user.email)}"></div>
      <div class="field"><label for="pfMailPass">Current password (to confirm)</label><input id="pfMailPass" type="password" autocomplete="current-password"></div>
      <span class="err hide" id="mlErr" role="alert"></span>
      <button class="btn" type="submit">Update email</button>
    </form>
    <section class="card-form form">
      <h2 class="mini-h">Password</h2>
      <p class="meta">We will email you a link to set a new password.</p>
      <a class="btn ghost" href="forgot.html?email=${encodeURIComponent(state.user.email)}">Forgot password?</a>
    </section>`;
}

function editHtml() {
  return `
    <form class="form card-form" id="profForm" novalidate>
      <div class="photo-row">
        <span id="profAvatar">${avatarHtml('big')}</span>
        <div class="field">
          <label for="profFile">প্রোফাইল ছবি</label>
          <input id="profFile" type="file" accept="image/*">
          <span class="hint">ফোনের যেকোনো ছবি দিন, আমরা ছোট করে নেব।</span>
        </div>
      </div>
      <div class="field"><label for="pfName">নাম</label><input id="pfName" value="${esc(state.profile.name || state.user.name || '')}" required></div>
      <div class="field"><label for="pfPhone">মোবাইল নম্বর</label><input id="pfPhone" type="tel" inputmode="numeric" placeholder="01XXXXXXXXX" value="${esc(state.profile.phone || '')}"></div>
      <fieldset class="prof-addr"><legend>Permanent address</legend>
        <div class="two">
          <div class="field"><label for="pfDistrict">জেলা</label><select id="pfDistrict">${districtOptions(state.profile.district || '')}</select></div>
          <div class="field"><label for="pfUpazila">Upazila / Thana</label>${upazilaField('pfUpazila', 'pfDistrict', state.profile.district || '', state.profile.upazila || '')}</div>
        </div>
        <div class="field"><label for="pfPost">পোস্ট অফিস (ডাকঘর)</label><input id="pfPost" value="${esc(state.profile.postOffice || '')}"></div>
        <div class="field"><label for="pfAddr">বাড়ি, রাস্তা, এলাকা</label><textarea id="pfAddr">${esc(state.profile.address || '')}</textarea></div>
      </fieldset>
      <span class="err hide" id="pfErr" role="alert"></span>
      <div class="form-act"><button class="btn" type="submit">সেভ করুন</button><button class="btn ghost" type="button" data-tab="home">Cancel</button></div>
    </form>`;
}

function render() {
  const u = state.user;
  $('#authView').classList.toggle('hide', !!u);
  $('#dashView').classList.toggle('hide', !u);
  document.title = u ? 'আমার অ্যাকাউন্ট' : 'লগইন';
  if (!u) return;
  const cur = TABS.find(([k]) => k === tab);
  const back = tab === 'home' ? '' : `<div class="me-bar"><button type="button" data-tab="home" aria-label="Back">${icon('left', 22)}</button><h1>${cur ? cur[1] : ''}</h1><span></span></div>`;
  $('#panel').innerHTML = back + panelHtml();
  hydrate();
  if (tab === 'home') countUp();
}

/* tabs are real history entries, so the phone's Back button goes one step back inside the account */
function go(next) {
  if (next === tab) return;
  if (next === 'home' && history.state?.kk) return history.back();
  tab = next;
  editAddr = null;
  cancelAsk = null;
  history.pushState({ kk: 1 }, '', '#' + tab);
  render();
  scrollTo({ top: 0 });
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-copy]');
  if (!c) return;
  const v = c.dataset.copy;
  if (navigator.clipboard) navigator.clipboard.writeText(v).then(() => toast('Copied'), () => toast(v));
  else toast(v);
});
window.addEventListener('popstate', () => {
  const h = location.hash.slice(1);
  tab = TABS.some(([k]) => k === h) ? h : 'home';
  editAddr = null;
  render();
});

/* ---------- ক্লিক ---------- */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.hasAttribute('data-retry')) {
    loaded = false;
    render();
    await loadData();
    render();
  } else if (t.dataset.tab) {
    go(t.dataset.tab);
  } else if (t.dataset.ord) {
    expanded.has(t.dataset.ord) ? expanded.delete(t.dataset.ord) : expanded.add(t.dataset.ord);
    cancelAsk = null;
    render();
  } else if (t.dataset.cancel) {
    cancelAsk = t.dataset.cancel;
    render();
  } else if (t.hasAttribute('data-cancel-no')) {
    cancelAsk = null;
    render();
  } else if (t.dataset.cancelYes) {
    try {
      await db.cancelMyOrder(t.dataset.cancelYes, state.user.uid);
      toast('অর্ডার বাতিল হয়েছে');
    } catch (err) {
      toast(err.message);
    }
    cancelAsk = null;
    await loadData();
    render();
  } else if (t.dataset.invoice) {
    const o = orders.find((x) => x.orderId === t.dataset.invoice);
    if (o) downloadInvoice(o);
  } else if (t.dataset.editaddr) {
    editAddr = t.dataset.editaddr;
    render();
    $('#addrForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (t.hasAttribute('data-canceledit')) {
    editAddr = null;
    render();
  } else if (t.dataset.deladdr) {
    const addrs = (state.profile.addresses || []).filter((a) => a.id !== t.dataset.deladdr);
    state.profile.addresses = addrs;
    await db.saveProfile(state.user.uid, { addresses: addrs });
    toast('ঠিকানা মুছে ফেলা হয়েছে');
    render();
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'addrForm') {
    e.preventDefault();
    const address = $('#adAddr').value.trim();
    const phone = $('#adPhone').value;
    const dist = $('#adDistrict').value;
    if (!dist || !getUpazila('adUpazila') || !address) return showErr('#adErr', 'Select district and upazila, and write the address.');
    if (phone && !isValidPhone(phone)) return showErr('#adErr', 'নম্বরটি ১১ অঙ্কের হতে হবে, যেমন 01712345678।');
    const addrs = [...(state.profile.addresses || [])];
    const rec = {
      id: editAddr || 'a' + Date.now().toString(36),
      label: $('#adLabel').value.trim() || 'ঠিকানা ' + num(addrs.length + 1),
      name: $('#adName').value.trim(),
      phone: phone ? normalizePhone(phone) : '',
      district: dist,
      upazila: getUpazila('adUpazila'),
      landmark: $('#adMark').value.trim(),
      postOffice: $('#adPost').value.trim(),
      address,
      area: areaOf(dist)
    };
    const at = addrs.findIndex((x) => x.id === editAddr);
    if (at >= 0) addrs[at] = rec;
    else addrs.push(rec);
    editAddr = null;
    state.profile.addresses = addrs;
    try {
      await db.saveProfile(state.user.uid, { addresses: addrs });
      toast('ঠিকানা সেভ হয়েছে');
    } catch {
      toast('সেভ হয়নি। আবার চেষ্টা করুন।');
    }
    render();
  }
  if (e.target.id === 'mailForm') {
    e.preventDefault();
    const em = $('#pfMail').value.trim();
    if (em.toLowerCase() === state.user.email.toLowerCase()) return showErr('#mlErr', 'This is already your email.');
    if (!$('#pfMailPass').value) return showErr('#mlErr', 'Enter your current password to confirm.');
    try {
      await db.changeEmail(em, $('#pfMailPass').value);
      showErr('#mlErr', '');
      toast('Email updated');
    } catch (err) {
      showErr('#mlErr', err.message);
    }
  }
  if (e.target.id === 'profForm') {
    e.preventDefault();
    const name = $('#pfName').value.trim();
    const phone = $('#pfPhone').value;
    if (!name) return showErr('#pfErr', 'নাম দিন।');
    if (phone && !isValidPhone(phone)) return showErr('#pfErr', 'নম্বরটি ১১ অঙ্কের হতে হবে, যেমন 01712345678।');
    const data = { name, phone: phone ? normalizePhone(phone) : '', district: $('#pfDistrict').value, upazila: getUpazila('pfUpazila'), postOffice: $('#pfPost').value.trim(), address: $('#pfAddr').value.trim() };
    if (newPhoto) data.photo = newPhoto;
    try {
      await db.saveProfile(state.user.uid, data);
      Object.assign(state.profile, data);
      newPhoto = '';
      refreshAccount();
      toast('Profile saved');
      tab = 'home';
      history.replaceState(null, '', '#home');
    } catch {
      toast('সেভ হয়নি। আবার চেষ্টা করুন।');
    }
    render();
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'profFile' && e.target.files[0]) {
    try {
      newPhoto = await shrinkImage(e.target.files[0], 160, 0.8);
      $('#profAvatar').innerHTML = avatarHtml('big');
    } catch (err) {
      toast(err.message);
    }
  }
});

window.addEventListener('kk:wish', () => {
  if (state.user && (tab === 'wishlist' || tab === 'orders')) render();
});
window.addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (TABS.some(([k]) => k === h)) {
    tab = h;
    render();
  }
});

/* ---------- ইনভয়েস ---------- */
function downloadInvoice(o) {
  const rows = (o.items || [])
    .map((i) => `<tr><td>${esc(i.name)}</td><td style="text-align:center">${num(i.qty)}</td><td style="text-align:right">${money(i.price)}</td><td style="text-align:right">${money(i.price * i.qty)}</td></tr>`)
    .join('');
  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>ইনভয়েস ${esc(o.orderId)}</title>
<style>body{font-family:'Hind Siliguri',Arial,sans-serif;max-width:680px;margin:32px auto;padding:0 16px;color:#101828}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{padding:8px;border-bottom:1px solid #e3e7f0;text-align:left}.r{text-align:right}</style></head><body>
<h1>ইনভয়েস</h1><p>অর্ডার নম্বর: <strong>${esc(o.orderId)}</strong><br>তারিখ: ${formatDate(o.createdAt)}</p>
<p><strong>${esc(o.name)}</strong><br>${esc(o.phone)}<br>${esc(o.address)}</p>
<table><thead><tr><th>পণ্য</th><th>পরিমাণ</th><th class="r">দাম</th><th class="r">মোট</th></tr></thead><tbody>${rows}</tbody></table>
<p class="r">পণ্যের দাম: ${money(o.subtotal)}<br>${o.discount ? `কুপন ছাড়: −${money(o.discount)}<br>` : ''}ডেলিভারি চার্জ: ${money(o.delivery)}<br><strong>মোট: ${money(o.total)}</strong><br>পেমেন্ট: ক্যাশ অন ডেলিভারি</p>
</body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  a.download = `invoice-${o.orderId}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- শুরু ---------- */
// আগের বার লগইন থাকলে ড্যাশবোর্ড সঙ্গে সঙ্গে দেখাই, লগইন ফর্মের ঝলক ছাড়াই
// the orders seen a moment ago show at once, and are refreshed quietly behind
if (state.user) {
  try {
    const c = JSON.parse(sessionStorage.getItem('kk_my_orders') || 'null');
    if (c && c.uid === state.user.uid) { orders = c.orders; loaded = true; counted = true; }
  } catch { /* ignore */ }
  render();
}
hideBoot();
let fetched = false;
whenUser(async (u) => {
  if (u) {
    render();
    if (!fetched) {
      fetched = true;
      await loadData();
      render();
    }
  } else {
    loaded = false;
    fetched = false;
    orders = [];
    try { sessionStorage.removeItem('kk_my_orders'); } catch { /* ignore */ }
    render();
  }
});
