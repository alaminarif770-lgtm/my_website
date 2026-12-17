import { CONFIG } from './config.js';
import * as db from './db.js';
import { $, $$, esc, num, money, normalizePhone, isValidPhone, toast } from './util.js';

let products = [];
let cart = loadCart();
let category = 'সব';
let query = '';
let openProductId = null;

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

/* ---------- পণ্যের তালিকা ---------- */
function renderCats() {
  const cats = ['সব', ...new Set(products.map((p) => p.category).filter(Boolean))];
  $('#cats').innerHTML = cats
    .map((c) => `<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${esc(c)}</button>`)
    .join('');
}

function renderGrid() {
  const q = query.trim().toLowerCase();
  const list = products.filter(
    (p) => (category === 'সব' || p.category === category) && (!q || p.name.toLowerCase().includes(q))
  );
  if (!list.length) {
    $('#grid').innerHTML = `<p class="empty">${products.length ? 'এই নামে কিছু পাওয়া যায়নি। অন্য নাম দিয়ে খুঁজুন।' : 'এখনো কোনো পণ্য নেই।'}</p>`;
    return;
  }
  $('#grid').innerHTML = list
    .map((p) => {
      const ok = inStock(p);
      return `
      <article class="card ${ok ? '' : 'soldout'}">
        <button class="card-img" type="button" data-open="${esc(p.id)}" aria-label="${esc(p.name)} বিস্তারিত দেখুন">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
          <span class="sticker">${ok ? money(p.price) : 'স্টক শেষ'}</span>
        </button>
        <div class="card-body">
          <h3>${esc(p.name)}</h3>
          ${Number(p.oldPrice) > Number(p.price) ? `<p class="old">${money(p.oldPrice)}</p>` : ''}
          <button class="btn small" type="button" data-add="${esc(p.id)}" ${ok ? '' : 'disabled'}>${ok ? 'কার্টে রাখুন' : 'স্টক শেষ'}</button>
        </div>
      </article>`;
    })
    .join('');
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
  $('#pOld').textContent = Number(p.oldPrice) > Number(p.price) ? money(p.oldPrice) : '';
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
  if (t.dataset.cat) {
    category = t.dataset.cat;
    renderCats();
    renderGrid();
  } else if (t.dataset.open) openProduct(t.dataset.open);
  else if (t.dataset.add) addToCart(t.dataset.add);
  else if (t.dataset.inc) setQty(t.dataset.inc, (cart[t.dataset.inc] || 0) + 1);
  else if (t.dataset.dec) setQty(t.dataset.dec, (cart[t.dataset.dec] || 0) - 1);
  else if (t.hasAttribute('data-close')) t.closest('dialog').close();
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
  renderGrid();
});
$('#checkout').addEventListener('submit', submitOrder);
$$('input[name="area"]').forEach((r) => r.addEventListener('change', renderCart));

/* ---------- শুরু ---------- */
async function init() {
  document.title = CONFIG.siteName;
  $('#brand').textContent = CONFIG.siteName;
  $('#footName').textContent = CONFIG.siteName;
  $('#tagline').textContent = CONFIG.tagline;
  $('#demoBanner').classList.toggle('hide', !db.isDemo);

  $('#grid').innerHTML = '<p class="empty">পণ্য আসছে…</p>';
  try {
    products = (await db.getProducts()).filter((p) => p.active !== false);
  } catch (err) {
    console.error(err);
    $('#grid').innerHTML = '<p class="empty">পণ্য আনা যায়নি। পাতাটি আবার খুলুন।</p>';
    return;
  }
  // নতুন পণ্য আগে
  products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  renderCats();
  renderGrid();
  renderCart();
}

init();
