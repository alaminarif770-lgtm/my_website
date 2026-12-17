import { CONFIG } from './config.js';
import * as db from './db.js';
import { $, $$, esc, num, bn, money, normalizePhone, isValidPhone, toast, BADGES } from './util.js';

const ICONS = { 'গ্যাজেট': '🎧', 'পোশাক': '👕', 'ঘর ও রান্না': '🍳', 'সৌন্দর্য': '💄' };
const CART_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21 7H6"/></svg>';

let products = [];
let cart = loadCart();
let category = 'সব';
let query = '';
let openProductId = null;

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollToEl = (el) => el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });

/* ---------- কার্ট সংরক্ষণ ---------- */
function loadCart() {
  try {
    return JSON.parse(localStorage.getItem('kk_cart') || '{}');
  } catch {
    return {};
  }
}
function saveCart() {
  try {
    localStorage.setItem('kk_cart', JSON.stringify(cart));
  } catch {
    /* ignore */
  }
}

const byId = (id) => products.find((p) => p.id === id);
const inStock = (p) => Number(p.stock) > 0;
const hasOffer = (p) => Number(p.oldPrice) > Number(p.price);
const discountPct = (p) => Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100);
const categories = () => [...new Set(products.map((p) => p.category).filter(Boolean))];

/* ---------- ক্যাটাগরি ---------- */
function renderCats() {
  const cats = categories();
  const all = ['সব', ...cats];

  $('#navCats').innerHTML =
    all.map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${c === 'সব' ? 'সব পণ্য' : esc(c)}</button>`).join('') +
    (hasDeals() ? '<a href="#deals">আজকের ডিল</a>' : '');

  $('#catRow').innerHTML = cats
    .map(
      (c) => `<button class="cat-item" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">
        <span class="cat-ico" aria-hidden="true">${ICONS[c] || '🛍️'}</span>${esc(c)}</button>`
    )
    .join('');
  $('#catSection').classList.toggle('hide', cats.length === 0);

  $('#chips').innerHTML = all
    .map((c) => `<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${c === 'সব' ? 'সব' : esc(c)}</button>`)
    .join('');
}

function setCategory(c, scroll = true) {
  category = c === 'সব' || categories().includes(c) ? c : 'সব';
  renderCats();
  renderGrid();
  if (scroll) scrollToEl($('#shop'));
}

/* ---------- পণ্যের কার্ড ---------- */
function cardHtml(p) {
  const ok = inStock(p);
  return `
    <article class="card ${ok ? '' : 'soldout'}">
      <button class="media" type="button" data-open="${esc(p.id)}" aria-label="${esc(p.name)} বিস্তারিত দেখুন">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
        ${BADGES[p.badge] ? `<span class="tagb ${esc(p.badge)}">${BADGES[p.badge]}</span>` : ''}
        ${hasOffer(p) && ok ? `<span class="off">−${num(discountPct(p))}%</span>` : ''}
        ${ok ? '' : '<span class="soldmark">স্টক শেষ</span>'}
      </button>
      <div class="card-body">
        <h3>${esc(p.name)}</h3>
        <div class="price"><strong>${money(p.price)}</strong>${hasOffer(p) ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
        <button class="fab" type="button" data-add="${esc(p.id)}" aria-label="${esc(p.name)} কার্টে রাখুন" ${ok ? '' : 'disabled'}>${CART_SVG}</button>
      </div>
    </article>`;
}

function renderGrid() {
  const q = query.trim().toLowerCase();
  const list = products.filter(
    (p) => (category === 'সব' || p.category === category) && (!q || p.name.toLowerCase().includes(q))
  );
  $('#shopCount').textContent = products.length ? `${num(list.length)}টি পণ্য` : '';
  if (!list.length) {
    $('#grid').innerHTML = `<p class="empty">${products.length ? 'এই নামে কিছু পাওয়া যায়নি। অন্য নাম দিয়ে খুঁজুন।' : 'এখনো কোনো পণ্য নেই।'}</p>`;
    return;
  }
  $('#grid').innerHTML = list.map(cardHtml).join('');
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

// ডিলের কাউন্টডাউন: আজ রাত ১২টায় শেষ, পরদিন আবার শুরু
function tick() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  const p = (n) => String(n).padStart(2, '0');
  $('#timer').textContent = bn(`${p(Math.floor(s / 3600))} : ${p(Math.floor((s % 3600) / 60))} : ${p(s % 60)}`);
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
function addToCart(id) {
  const p = byId(id);
  if (!p || !inStock(p)) return;
  cart[id] = Math.min((cart[id] || 0) + 1, Math.max(1, Number(p.stock)));
  saveCart();
  renderCart();
  toast('কার্টে রাখা হয়েছে');
}

function setQty(id, qty) {
  if (qty <= 0) delete cart[id];
  else {
    const p = byId(id);
    cart[id] = Math.min(qty, Math.max(1, Number(p?.stock) || qty));
  }
  saveCart();
  renderCart();
}

function cartLines() {
  return Object.entries(cart)
    .map(([id, qty]) => ({ p: byId(id), qty }))
    .filter((l) => l.p);
}

function deliveryCharge() {
  const area = $('input[name="area"]:checked')?.value || 'dhaka';
  return CONFIG.delivery[area] ?? 0;
}

function renderCart() {
  const lines = cartLines();
  const count = lines.reduce((s, l) => s + l.qty, 0);
  $('#cartCount').textContent = num(count);
  $('#bCartCount').textContent = num(count);
  $('#cartCount').classList.toggle('hide', count === 0);
  $('#bCartCount').classList.toggle('hide', count === 0);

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

  const sub = lines.reduce((s, l) => s + l.qty * Number(l.p.price), 0);
  const del = lines.length ? deliveryCharge() : 0;
  $('#sSub').textContent = money(sub);
  $('#sDel').textContent = money(del);
  $('#sTot').textContent = money(sub + del);
}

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

  const sub = lines.reduce((s, l) => s + l.qty * Number(l.p.price), 0);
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
    delivery,
    total: sub + delivery,
    status: 'new',
    createdAt: Date.now()
  };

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

  cart = {};
  saveCart();
  form.reset();
  renderCart();
  btn.disabled = false;
  btn.textContent = 'অর্ডার নিশ্চিত করুন';

  $('#cartDialog').close();
  $('#doneId').textContent = order.orderId;
  $('#doneTotal').textContent = money(order.total);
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
  $('#pTitle').textContent = p.name;
  $('#pImg').src = p.image;
  $('#pImg').alt = p.name;
  $('#pPrice').textContent = money(p.price);
  $('#pOld').textContent = hasOffer(p) ? money(p.oldPrice) : '';
  $('#pDesc').textContent = p.description || '';
  const add = $('#pAdd');
  add.disabled = !inStock(p);
  add.textContent = inStock(p) ? 'কার্টে রাখুন' : 'স্টক শেষ';
  $('#productDialog').showModal();
}

/* ---------- ইভেন্ট ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.cat) setCategory(t.dataset.cat);
  else if (t.dataset.goto) setCategory(t.dataset.goto);
  else if (t.dataset.open) openProduct(t.dataset.open);
  else if (t.dataset.add) addToCart(t.dataset.add);
  else if (t.dataset.inc) setQty(t.dataset.inc, (cart[t.dataset.inc] || 0) + 1);
  else if (t.dataset.dec) setQty(t.dataset.dec, (cart[t.dataset.dec] || 0) - 1);
  else if (t.hasAttribute('data-close')) t.closest('dialog').close();
  else if (t.dataset.nav) {
    const n = t.dataset.nav;
    if (n === 'home') window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    if (n === 'cats') scrollToEl($('#catSection').classList.contains('hide') ? $('#shop') : $('#catSection'));
    if (n === 'search') {
      window.scrollTo({ top: 0 });
      $('#search').focus();
    }
    if (n === 'cart') $('#openCart').click();
  }
});

// ডায়ালগের বাইরে (ব্যাকড্রপে) চাপলে বন্ধ হবে
$$('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  })
);

$('#openCart').addEventListener('click', () => {
  renderCart();
  $('#cartDialog').showModal();
});
$('#pAdd').addEventListener('click', () => {
  addToCart(openProductId);
  $('#productDialog').close();
});
$('#search').addEventListener('input', (e) => {
  query = e.target.value;
  if (query.trim() && category !== 'সব') {
    category = 'সব';
    renderCats();
  }
  renderGrid();
});
$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  scrollToEl($('#shop'));
});
$('#checkout').addEventListener('submit', submitOrder);
$$('input[name="area"]').forEach((r) => r.addEventListener('change', renderCart));

/* ---------- শুরু ---------- */
async function init() {
  document.title = CONFIG.siteName;
  $('#brandName').textContent = CONFIG.siteName;
  $('#footName').textContent = CONFIG.siteName;
  $('#footName2').textContent = CONFIG.siteName;
  $('#demoBanner').classList.toggle('hide', !db.isDemo);

  if (CONFIG.hotline) {
    const tel = 'tel:' + CONFIG.hotline;
    $('#hotline').href = tel;
    $('#hotline').textContent = bn(CONFIG.hotline);
    $('#hotlineWrap').classList.remove('hide');
    $('#footHotlineLink').href = tel;
    $('#footHotlineLink').textContent = bn(CONFIG.hotline);
    $('#footHotline').classList.remove('hide');
  }

  initSlider();
  tick();
  setInterval(tick, 1000);

  $('#grid').innerHTML = '<p class="empty">পণ্য আসছে…</p>';
  try {
    products = (await db.getProducts()).filter((p) => p.active !== false);
  } catch (err) {
    console.error(err);
    $('#grid').innerHTML =
      '<p class="empty">পণ্য আনা যায়নি। পাতাটি আবার খুলুন, নয়তো <a href="?demo=1">ডেমো দেখুন</a>।</p>';
    return;
  }
  // নতুন পণ্য আগে
  products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  renderCats();
  renderDeals();
  renderGrid();
  renderCart();
}

init();
