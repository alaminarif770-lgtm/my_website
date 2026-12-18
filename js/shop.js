import { CONFIG } from './config.js';
import * as db from './db.js';
import { $, $$, esc, num, bn, money, normalizePhone, isValidPhone, toast, debounce } from './util.js';
import { loadCart, saveCart } from './cart.js';
import { mountChrome, state, catalog, addProduct, isWished, whenUser, refreshMarks } from './common.js';
import { ICONS, HEART_SVG, cardHtml, hasOffer, inStock, discountPct } from './ui.js';

mountChrome({ shop: true, page: 'home' });

const PAGE = 12;
let products = [];
let coupons = [];
let coupon = null;
let cart = loadCart();
let category = 'সব';
let query = '';
let sort = 'new';
let minP = null;
let maxP = null;
let onlyStock = false;
let visible = PAGE;
let openProductId = null;

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollToEl = (el) => el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });

const byId = (id) => catalog.byId(id);
const categories = () => [...new Set(products.map((p) => p.category).filter(Boolean))];

/* ---------- ক্যাটাগরি ---------- */
// ক্যাটাগরির গোল ছবি: ওই ক্যাটাগরির প্রথম পণ্যের ছবি
function catImg(c) {
  const p = products.find((x) => x.category === c && x.image);
  return p ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ICONS[c] || '🛍️';
}

function renderCats() {
  const cats = categories();
  const all = ['সব', ...cats];

  $('#navCats').innerHTML =
    all.map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${c === 'সব' ? 'সব পণ্য' : esc(c)}</button>`).join('') +
    (hasDeals() ? '<a href="#deals">আজকের ডিল</a>' : '');

  $('#catRow').innerHTML = cats
    .map(
      (c) => `<button class="cat-item" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">
        <span class="cat-ico" aria-hidden="true">${catImg(c)}</span>${esc(c)}</button>`
    )
    .join('');
  $('#catSection').classList.toggle('hide', cats.length === 0);

  $('#chips').innerHTML = all
    .map((c) => `<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${esc(c)}</button>`)
    .join('');
}

function setCategory(c, scroll = true) {
  category = c === 'সব' || categories().includes(c) ? c : 'সব';
  visible = PAGE;
  renderCats();
  renderGrid();
  if (scroll) scrollToEl($('#shop'));
}

/* ---------- পণ্যের তালিকা: ফিল্টার, সাজানো, আরও দেখুন ---------- */
const SORTS = {
  new: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  off: (a, b) => discountPct(b) - discountPct(a)
};

function filtered() {
  const q = query.trim().toLowerCase();
  return products
    .filter(
      (p) =>
        (category === 'সব' || p.category === category) &&
        (!q || p.name.toLowerCase().includes(q)) &&
        (minP === null || p.price >= minP) &&
        (maxP === null || p.price <= maxP) &&
        (!onlyStock || inStock(p))
    )
    .sort(SORTS[sort]);
}

const skeleton = () =>
  Array.from({ length: 8 }, () => '<div class="card skel" aria-hidden="true"><div class="sk-img"></div><div class="sk-line"></div><div class="sk-line short"></div></div>').join('');

function renderGrid() {
  const list = filtered();
  $('#shopCount').textContent = products.length ? `${num(list.length)}টি পণ্য` : '';
  if (!list.length) {
    $('#grid').innerHTML = products.length
      ? `<div class="empty-state"><div class="empty-ico" aria-hidden="true">🔍</div><p><strong>কিছু পাওয়া যায়নি</strong></p><p class="meta">ফিল্টার বদলে বা অন্য নাম লিখে খুঁজুন।</p><button class="btn ghost small" type="button" id="resetF2">সব ফিল্টার মুছুন</button></div>`
      : '<div class="empty-state"><div class="empty-ico" aria-hidden="true">🛍️</div><p><strong>এখনো কোনো পণ্য নেই</strong></p><p class="meta">অ্যাডমিন থেকে পণ্য যোগ করুন।</p></div>';
    $('#moreBtn').classList.add('hide');
    return;
  }
  $('#grid').innerHTML = list.slice(0, visible).map((p) => cardHtml(p, isWished(p.id))).join('');
  const rest = list.length - visible;
  $('#moreBtn').classList.toggle('hide', rest <= 0);
  $('#moreBtn').textContent = `আরও দেখুন (আর ${num(Math.max(rest, 0))}টি)`;
}

/* ---------- লাইভ সার্চ সাজেশন ---------- */
function renderSuggest() {
  const box = $('#suggest');
  const q = query.trim().toLowerCase();
  if (!q) {
    box.classList.add('hide');
    return;
  }
  const list = products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6);
  box.innerHTML = list.length
    ? list
        .map(
          (p) => `<button type="button" role="option" data-open="${esc(p.id)}"><img src="${esc(p.image)}" alt=""><span>${esc(p.name)}</span><b>${money(p.price)}</b></button>`
        )
        .join('')
    : '<p class="sg-empty">এই নামে কিছু পাওয়া যায়নি</p>';
  box.classList.remove('hide');
}

/* ---------- আজকের ডিল ---------- */
const dealProducts = () =>
  products
    .filter((p) => inStock(p) && hasOffer(p))
    .sort((a, b) => discountPct(b) - discountPct(a))
    .slice(0, 3);
const hasDeals = () => dealProducts().length > 0;

function renderDeals() {
  const list = dealProducts();
  $('#deals').classList.toggle('hide', !list.length);
  $('#dealList').innerHTML = list
    .map(
      (p) => `
      <article class="deal">
        <button class="deal-img" type="button" data-open="${esc(p.id)}" aria-label="${esc(p.name)} বিস্তারিত দেখুন">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
          <span class="off">−${num(discountPct(p))}%</span>
        </button>
        <div>
          <h3>${esc(p.name)}</h3>
          <div class="price"><strong>${money(p.price)}</strong><s>${money(p.oldPrice)}</s></div>
          <button class="btn small" type="button" data-add="${esc(p.id)}">কার্টে রাখুন</button>
        </div>
      </article>`
    )
    .join('');
}

function tick() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  const p = (n) => String(n).padStart(2, '0');
  $('#timer').textContent = bn(`${p(Math.floor(s / 3600))} : ${p(Math.floor((s % 3600) / 60))} : ${p(s % 60)}`);
}

/* ---------- সম্প্রতি দেখা পণ্য ---------- */
const RK = 'kk_recent';
const getRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RK) || '[]');
  } catch {
    return [];
  }
};
function pushRecent(id) {
  const next = [id, ...getRecent().filter((x) => x !== id)].slice(0, 8);
  try {
    localStorage.setItem(RK, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  renderRecent();
}
function renderRecent() {
  const list = getRecent().map(byId).filter(Boolean).slice(0, 5);
  $('#recentSec').classList.toggle('hide', !list.length);
  $('#recentGrid').innerHTML = list.map((p) => cardHtml(p, isWished(p.id))).join('');
}

/* ---------- হিরো স্লাইডার ---------- */
function initSlider() {
  const track = $('#track');
  const slides = $$('.slide', track);
  const dots = $('#dots');
  dots.innerHTML = slides.map((_, i) => `<button type="button" aria-label="অফার ${num(i + 1)}"></button>`).join('');
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  const mark = () => $$('button', dots).forEach((b, i) => b.setAttribute('aria-current', i === current()));
  const go = (i) => {
    const n = (i + slides.length) % slides.length;
    track.scrollTo({ left: n * track.clientWidth, behavior: reduceMotion() ? 'auto' : 'smooth' });
  };
  track.addEventListener('scroll', mark, { passive: true });
  dots.addEventListener('click', (e) => {
    const i = $$('button', dots).indexOf(e.target.closest('button'));
    if (i >= 0) go(i);
  });
  $('#prevSlide').addEventListener('click', () => go(current() - 1));
  $('#nextSlide').addEventListener('click', () => go(current() + 1));
  mark();
}

/* ---------- কার্ট ---------- */
function setQty(id, qty) {
  if (qty <= 0) delete cart[id];
  else {
    const p = byId(id);
    cart[id] = Math.min(qty, Math.max(1, Number(p?.stock) || qty));
  }
  saveCart(cart);
}

const cartLines = () =>
  Object.entries(cart)
    .map(([id, qty]) => ({ p: byId(id), qty }))
    .filter((l) => l.p);

const subtotal = () => cartLines().reduce((s, l) => s + l.qty * Number(l.p.price), 0);

function discountFor(sub) {
  if (!coupon || sub < (coupon.min || 0)) return 0;
  const d = coupon.type === 'percent' ? Math.round((sub * coupon.value) / 100) : Number(coupon.value);
  return Math.min(d, sub);
}

function deliveryCharge() {
  const area = $('input[name="area"]:checked')?.value || 'dhaka';
  return CONFIG.delivery[area] ?? 0;
}

function renderCart() {
  cart = loadCart();
  const lines = cartLines();
  $('#cartEmpty').classList.toggle('hide', lines.length > 0);
  $('#checkout').classList.toggle('hide', lines.length === 0);

  $('#lines').innerHTML = lines
    .map(
      ({ p, qty }) => `
      <li class="line">
        <img src="${esc(p.image)}" alt="">
        <div><div class="line-name">${esc(p.name)}</div><div class="line-price">${money(p.price)}</div></div>
        <div class="qty" role="group" aria-label="${esc(p.name)} পরিমাণ">
          <button type="button" data-dec="${esc(p.id)}" aria-label="কমান">−</button>
          <span>${num(qty)}</span>
          <button type="button" data-inc="${esc(p.id)}" aria-label="বাড়ান">+</button>
        </div>
      </li>`
    )
    .join('');

  const sub = subtotal();
  const disc = lines.length ? discountFor(sub) : 0;
  const del = lines.length ? deliveryCharge() : 0;
  $('#sSub').textContent = money(sub);
  $('#sDiscRow').classList.toggle('hide', !disc);
  $('#sDisc').textContent = '−' + money(disc);
  $('#sDel').textContent = money(del);
  $('#sTot').textContent = money(sub - disc + del);

  if (coupon && !disc && lines.length) {
    $('#couponMsg').textContent = `এই কুপনের জন্য কমপক্ষে ${money(coupon.min || 0)} টাকার পণ্য লাগবে।`;
  }
}

function applyCoupon() {
  const code = $('#fCoupon').value.trim().toUpperCase();
  const msg = $('#couponMsg');
  if (!code) {
    coupon = null;
    msg.textContent = '';
    renderCart();
    return;
  }
  const c = coupons.find((x) => String(x.code).toUpperCase() === code);
  if (!c) {
    coupon = null;
    msg.textContent = 'কুপন কোডটি ঠিক নেই।';
    renderCart();
    return;
  }
  if (subtotal() < (c.min || 0)) {
    coupon = null;
    msg.textContent = `এই কুপনের জন্য কমপক্ষে ${money(c.min || 0)} টাকার পণ্য লাগবে।`;
    renderCart();
    return;
  }
  coupon = c;
  msg.textContent = c.note ? `কুপন লেগেছে: ${c.note}` : 'কুপন লেগেছে।';
  renderCart();
}

/* ---------- চেকআউটে অ্যাকাউন্টের তথ্য ---------- */
function prefill() {
  const u = state.user;
  $('#loginHint').classList.toggle('hide', !!u);
  $('#saveAddrWrap').classList.toggle('hide', !u);
  const addrs = Array.isArray(state.profile.addresses) ? state.profile.addresses : [];
  $('#savedAddrWrap').classList.toggle('hide', !addrs.length);
  $('#savedAddr').innerHTML =
    '<option value="">নতুন ঠিকানা লিখব</option>' +
    addrs.map((a) => `<option value="${esc(a.id)}">${esc(a.label || 'ঠিকানা')}: ${esc(a.address)}</option>`).join('');
  if (u) {
    if (!$('#fName').value) $('#fName').value = state.profile.name || u.name || '';
    if (!$('#fPhone').value) $('#fPhone').value = state.profile.phone || '';
  }
}

$('#savedAddr').addEventListener('change', (e) => {
  const a = (state.profile.addresses || []).find((x) => x.id === e.target.value);
  if (!a) return;
  $('#fName').value = a.name || $('#fName').value;
  $('#fPhone').value = a.phone || $('#fPhone').value;
  $('#fAddr').value = a.address;
  const r = $(`input[name="area"][value="${a.area}"]`);
  if (r) r.checked = true;
  renderCart();
});

/* ---------- অর্ডার ---------- */
async function submitOrder(e) {
  e.preventDefault();
  const form = e.target;
  const lines = cartLines();
  if (!lines.length) return;

  const phoneOk = isValidPhone(form.phone.value);
  $('#phoneErr').classList.toggle('hide', phoneOk);
  if (!form.name.value.trim() || !form.address.value.trim() || !phoneOk) {
    (form.name.value.trim() ? (phoneOk ? form.address : form.phone) : form.name).focus();
    toast('নাম, নম্বর আর ঠিকানা দিন');
    return;
  }

  const sub = subtotal();
  const discount = discountFor(sub);
  const delivery = deliveryCharge();
  const order = {
    orderId: 'KK' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10),
    name: form.name.value.trim(),
    phone: normalizePhone(form.phone.value),
    address: form.address.value.trim(),
    area: form.area.value,
    note: form.note.value.trim(),
    items: lines.map((l) => ({ id: l.p.id, name: l.p.name, price: Number(l.p.price), qty: l.qty })),
    subtotal: sub,
    discount,
    delivery,
    total: sub - discount + delivery,
    status: 'new',
    createdAt: Date.now()
  };
  if (discount && coupon) order.coupon = coupon.code;
  if (state.user) {
    order.uid = state.user.uid;
    order.email = state.user.email;
  }

  const btn = $('#placeBtn');
  btn.disabled = true;
  btn.textContent = 'অর্ডার হচ্ছে…';
  try {
    await db.placeOrder(order);
  } catch (err) {
    console.error(err);
    toast('অর্ডার যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।');
    btn.disabled = false;
    btn.textContent = 'অর্ডার নিশ্চিত করুন';
    return;
  }

  // লগইন থাকলে ঠিকানাটা সেভ করে রাখি (একই ঠিকানা দুবার নয়)
  if (state.user && $('#saveAddr').checked) {
    const addrs = Array.isArray(state.profile.addresses) ? [...state.profile.addresses] : [];
    if (!addrs.some((a) => a.address === order.address)) {
      addrs.push({ id: 'a' + Date.now().toString(36), label: 'ঠিকানা ' + bn(addrs.length + 1), name: order.name, phone: order.phone, address: order.address, area: order.area });
      state.profile.addresses = addrs;
      db.saveProfile(state.user.uid, { addresses: addrs, phone: state.profile.phone || order.phone }).catch(() => {});
    }
  }

  cart = {};
  saveCart(cart);
  coupon = null;
  $('#couponMsg').textContent = '';
  form.reset();
  renderCart();
  btn.disabled = false;
  btn.textContent = 'অর্ডার নিশ্চিত করুন';

  $('#cartDialog').close();
  $('#doneId').textContent = order.orderId;
  $('#doneTotal').textContent = money(order.total);
  $('#doneTrack').classList.toggle('hide', !state.user);
  const wa = $('#doneWa');
  if (CONFIG.whatsapp) {
    const text = `অর্ডার ${order.orderId}\n${order.items.map((i) => `${i.name} × ${i.qty}`).join('\n')}\nমোট ${money(order.total)}`;
    wa.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
    wa.classList.remove('hide');
  } else {
    wa.classList.add('hide');
  }
  $('#doneDialog').showModal();
}

/* ---------- পণ্যের বিবরণ ---------- */
function openProduct(id) {
  const p = byId(id);
  if (!p) return;
  openProductId = id;
  $('#suggest').classList.add('hide');
  $('#pTitle').textContent = p.name;
  $('#pImg').src = p.image;
  $('#pImg').alt = p.name;
  $('#pPrice').textContent = money(p.price);
  $('#pOld').textContent = hasOffer(p) ? money(p.oldPrice) : '';
  $('#pDesc').textContent = p.description || '';
  const stock = $('#pStock');
  stock.textContent = !inStock(p) ? 'স্টক শেষ' : Number(p.stock) <= 5 ? `মাত্র ${num(p.stock)}টি বাকি` : 'স্টকে আছে';
  stock.className = 'stockpill ' + (!inStock(p) ? 'out' : Number(p.stock) <= 5 ? 'low' : 'ok');
  const add = $('#pAdd');
  add.disabled = !inStock(p);
  add.textContent = inStock(p) ? 'কার্টে রাখুন' : 'স্টক শেষ';
  const w = $('#pWish');
  w.dataset.wish = id;
  w.innerHTML = HEART_SVG;
  w.setAttribute('aria-pressed', isWished(id));

  const rel = products.filter((x) => x.id !== id && x.category === p.category).slice(0, 4);
  $('#relatedWrap').classList.toggle('hide', !rel.length);
  $('#related').innerHTML = rel
    .map((x) => `<button type="button" data-open="${esc(x.id)}"><img src="${esc(x.image)}" alt=""><span>${esc(x.name)}</span><b>${money(x.price)}</b></button>`)
    .join('');

  if (!$('#productDialog').open) $('#productDialog').showModal();
  pushRecent(id);
}

/* ---------- ইভেন্ট ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) {
    if (!e.target.closest('.searchwrap')) $('#suggest').classList.add('hide');
    return;
  }
  if (!t.closest('.searchwrap')) $('#suggest').classList.add('hide');
  if (t.dataset.cat) setCategory(t.dataset.cat);
  else if (t.dataset.goto) setCategory(t.dataset.goto);
  else if (t.dataset.open) openProduct(t.dataset.open);
  else if (t.dataset.inc) setQty(t.dataset.inc, (cart[t.dataset.inc] || 0) + 1);
  else if (t.dataset.dec) setQty(t.dataset.dec, (cart[t.dataset.dec] || 0) - 1);
  else if (t.hasAttribute('data-close')) t.closest('dialog').close();
  else if (t.id === 'resetF' || t.id === 'resetF2') resetFilters();
  else if (t.dataset.nav) {
    e.preventDefault();
    const n = t.dataset.nav;
    if (n === 'home') window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    if (n === 'cats') scrollToEl($('#catSection').classList.contains('hide') ? $('#shop') : $('#catSection'));
    if (n === 'cart') openCart();
  }
});

$$('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  })
);

function openCart() {
  renderCart();
  prefill();
  if (!$('#cartDialog').open) $('#cartDialog').showModal();
}

function resetFilters() {
  category = 'সব';
  query = '';
  sort = 'new';
  minP = maxP = null;
  onlyStock = false;
  visible = PAGE;
  $('#search').value = '';
  $('#sort').value = 'new';
  $('#minP').value = '';
  $('#maxP').value = '';
  $('#onlyStock').checked = false;
  renderCats();
  renderGrid();
}

$('#openCart').addEventListener('click', openCart);
$('#pAdd').addEventListener('click', () => {
  if (addProduct(openProductId)) $('#productDialog').close();
});
$('#moreBtn').addEventListener('click', () => {
  visible += PAGE;
  renderGrid();
});

const onSearch = (e) => {
  query = e.target.value;
  if (query.trim() && category !== 'সব') {
    category = 'সব';
    renderCats();
  }
  visible = PAGE;
  renderGrid();
  renderSuggest();
};
$('#search').addEventListener('input', debounce(onSearch, 120));
$('#search').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#suggest').classList.add('hide');
});
$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  $('#suggest').classList.add('hide');
  scrollToEl($('#shop'));
});

$('#sort').addEventListener('change', (e) => {
  sort = e.target.value;
  visible = PAGE;
  renderGrid();
});
const num0 = (v) => (v === '' || isNaN(Number(v)) ? null : Number(v));
$('#minP').addEventListener('input', debounce((e) => { minP = num0(e.target.value); visible = PAGE; renderGrid(); }, 200));
$('#maxP').addEventListener('input', debounce((e) => { maxP = num0(e.target.value); visible = PAGE; renderGrid(); }, 200));
$('#onlyStock').addEventListener('change', (e) => {
  onlyStock = e.target.checked;
  visible = PAGE;
  renderGrid();
});

$('#applyCoupon').addEventListener('click', applyCoupon);
$('#fCoupon').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    applyCoupon();
  }
});
$('#checkout').addEventListener('submit', submitOrder);
$$('input[name="area"]').forEach((r) => r.addEventListener('change', renderCart));

window.addEventListener('kk:cart', () => {
  renderCart();
});
whenUser(() => {
  prefill();
});

/* ---------- শুরু ---------- */
const sameList = (a, b) => JSON.stringify(a.map((p) => [p.id, p.price, p.stock, p.image, p.name])) === JSON.stringify(b.map((p) => [p.id, p.price, p.stock, p.image, p.name]));

function applyProducts(list) {
  products = list.filter((p) => p.active !== false);
  products.sort(SORTS.new);
  catalog.list = products;
  renderCats();
  renderDeals();
  renderGrid();
  renderRecent();
  renderCart();
  refreshMarks();
}

async function init() {
  document.title = CONFIG.siteName;
  initSlider();
  tick();
  setInterval(tick, 1000);

  const params = new URLSearchParams(location.search);
  if (params.get('q')) {
    query = params.get('q');
    $('#search').value = query;
  }

  // ১) আগে মনে রাখা তালিকা দিয়ে সঙ্গে সঙ্গে দেখাই (লোডিং ছাড়াই)
  const first = db.cachedProducts();
  applyProducts(first);
  if (params.get('p')) openProduct(params.get('p'));
  if (location.hash === '#cart') openCart();

  // ২) পেছনে নতুন তালিকা এনে বদলালে আবার সাজাই
  db.getCoupons().then((c) => {
    coupons = c;
    renderCart();
  });
  try {
    const fresh = await db.getProducts();
    if (!sameList(first.filter((p) => p.active !== false), fresh.filter((p) => p.active !== false))) applyProducts(fresh);
  } catch (err) {
    console.error(err);
  }
}

init();
