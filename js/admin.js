import { CONFIG } from './config.js?v=20261220033902';
import * as db from './db.js?v=20261220033902';
import { $, $$, esc, num, money, formatDate, STATUS, toast } from './util.js?v=20261220033902';

let orders = [];
let products = [];
let imageData = ''; // নতুন বাছা ছবি (ছোট করা)

/* ---------- লগইন ---------- */
$('#emailField').classList.toggle('hide', db.isDemo);
$('#lEmail').required = !db.isDemo;
$('#loginHint').textContent = db.isDemo
  ? 'ডেমো মোড: পাসওয়ার্ড দিন (js/config.js ফাইলে আছে)।'
  : 'অ্যাডমিনের ইমেইল আর পাসওয়ার্ড দিন।';
$('#demoNote').classList.toggle('hide', !db.isDemo);

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#loginErr');
  err.classList.add('hide');
  try {
    await db.login($('#lEmail').value.trim(), $('#lPass').value);
    $('#lPass').value = '';
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove('hide');
  }
});

$('#logoutBtn').addEventListener('click', () => db.logout());

db.onAuth(async (user) => {
  $('#loginView').classList.toggle('hide', !!user);
  $('#appView').classList.toggle('hide', !user);
  if (user) await loadAll();
});

async function loadAll() {
  try {
    [orders, products] = await Promise.all([db.getOrders(), db.getProducts(true)]);
  } catch (err) {
    console.error(err);
    toast('ডেটা আনা যায়নি। এই ইমেইল অ্যাডমিন কি না দেখুন।');
    return;
  }
  products.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  renderStats();
  renderOrders();
  renderProducts();
}

/* ---------- ট্যাব ---------- */
function showTab(name) {
  const isOrders = name === 'orders';
  $('#tabOrders').setAttribute('aria-selected', isOrders);
  $('#tabProducts').setAttribute('aria-selected', !isOrders);
  $('#ordersPanel').classList.toggle('hide', !isOrders);
  $('#productsPanel').classList.toggle('hide', isOrders);
}
$('#tabOrders').addEventListener('click', () => showTab('orders'));
$('#tabProducts').addEventListener('click', () => showTab('products'));
$('#refreshBtn').addEventListener('click', async () => {
  await loadAll();
  toast('নতুন করে আনা হয়েছে');
});

/* ---------- অর্ডার ---------- */
$('#statusFilter').innerHTML =
  '<option value="all">সব অর্ডার</option>' +
  Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#statusFilter').addEventListener('change', renderOrders);

function renderStats() {
  const startOfDay = new Date().setHours(0, 0, 0, 0);
  const live = orders.filter((o) => o.status !== 'cancelled');
  const today = live.filter((o) => o.createdAt >= startOfDay);
  const stats = [
    ['নতুন অর্ডার', num(orders.filter((o) => o.status === 'new').length)],
    ['আজকের বিক্রি', money(today.reduce((s, o) => s + o.total, 0))],
    ['মোট অর্ডার', num(orders.length)]
  ];
  $('#stats').innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}

function renderOrders() {
  const f = $('#statusFilter').value;
  const list = orders.filter((o) => f === 'all' || o.status === f);
  if (!list.length) {
    $('#orderList').innerHTML = '<li class="empty">কোনো অর্ডার নেই।</li>';
    return;
  }
  $('#orderList').innerHTML = list
    .map(
      (o) => `
    <li class="row">
      <div class="row-head">
        <strong>${esc(o.name)} <span class="badge ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span></strong>
        <span class="meta">${esc(o.orderId)} · ${formatDate(o.createdAt)}</span>
      </div>
      <div><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · ${esc(o.address)} (${o.area === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'})</div>
      <ul class="items">${(o.items || []).map((i) => `<li>${esc(i.name)} × ${num(i.qty)}</li>`).join('')}</ul>
      ${o.note ? `<div class="meta">নোট: ${esc(o.note)}</div>` : ''}
      <div class="row-foot">
        <strong>মোট ${money(o.total)} <span class="meta">(ডেলিভারি ${money(o.delivery)})</span></strong>
        <select data-status="${esc(o.orderId)}" aria-label="অর্ডারের অবস্থা">
          ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
    </li>`
    )
    .join('');
}

$('#orderList').addEventListener('change', async (e) => {
  const id = e.target.dataset.status;
  if (!id) return;
  try {
    await db.updateOrderStatus(id, e.target.value);
    const o = orders.find((x) => x.orderId === id);
    if (o) o.status = e.target.value;
    renderStats();
    renderOrders();
    toast('অবস্থা বদলানো হয়েছে');
  } catch (err) {
    console.error(err);
    toast('বদলানো যায়নি। আবার চেষ্টা করুন।');
  }
});

/* ---------- পণ্য ---------- */
function renderProducts() {
  $('#pCount').textContent = `${num(products.length)}টি পণ্য`;
  $('#catList').innerHTML = [...new Set(products.map((p) => p.category).filter(Boolean))]
    .map((c) => `<option value="${esc(c)}">`)
    .join('');
  if (!products.length) {
    $('#productList').innerHTML = '<li class="empty">এখনো পণ্য নেই। "নতুন পণ্য যোগ করুন" চাপুন।</li>';
    return;
  }
  $('#productList').innerHTML = products
    .map(
      (p) => `
    <li class="row prow">
      <img src="${esc(p.image)}" alt="">
      <div>
        <strong>${esc(p.name)}</strong>
        <div class="meta">${money(p.price)} · স্টক ${num(p.stock)} · ${esc(p.category || 'ক্যাটাগরি নেই')}${p.active === false ? ' · লুকানো' : ''}</div>
      </div>
      <div class="acts">
        <button class="btn ghost small" type="button" data-edit="${esc(p.id)}">সম্পাদনা</button>
        <button class="btn danger small" type="button" data-del="${esc(p.id)}">মুছুন</button>
      </div>
    </li>`
    )
    .join('');
}

$('#productList').addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.edit) openForm(products.find((p) => p.id === t.dataset.edit));
  if (t.dataset.del) {
    const p = products.find((x) => x.id === t.dataset.del);
    if (!confirm(`"${p.name}" মুছে ফেলবেন? ফেরত আনা যাবে না।`)) return;
    try {
      await db.deleteProduct(p.id);
      products = products.filter((x) => x.id !== p.id);
      renderProducts();
      toast('মুছে ফেলা হয়েছে');
    } catch (err) {
      console.error(err);
      toast('মোছা যায়নি।');
    }
  }
});

$('#newProduct').addEventListener('click', () => openForm(null));

$('#seedBtn').addEventListener('click', async () => {
  if (!confirm('১৪টি নমুনা পণ্য যোগ হবে (হেডফোন, ঘড়ি, পোশাক ইত্যাদি)। পরে মুছে ফেলা যাবে। যোগ করবেন?')) return;
  const btn = $('#seedBtn');
  btn.disabled = true;
  btn.textContent = 'যোগ হচ্ছে…';
  try {
    await db.seedProducts();
    await loadAll();
    toast('নমুনা পণ্য যোগ হয়েছে');
  } catch (err) {
    console.error(err);
    toast('যোগ করা যায়নি। অ্যাডমিন লগইন আর নিয়ম দেখুন।');
  } finally {
    btn.disabled = false;
    btn.textContent = 'নমুনা পণ্য যোগ করুন';
  }
});
$$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

function setPreview(src) {
  const img = $('#pPreview');
  img.hidden = !src;
  if (src) img.src = src;
}

function openForm(p) {
  imageData = '';
  $('#pErr').classList.add('hide');
  $('#pdTitle').textContent = p ? 'পণ্য সম্পাদনা' : 'নতুন পণ্য';
  $('#pId').value = p?.id || '';
  $('#pName').value = p?.name || '';
  $('#pPriceIn').value = p?.price ?? '';
  $('#pOldIn').value = p?.oldPrice || '';
  $('#pCat').value = p?.category || '';
  $('#pStock').value = p?.stock ?? 10;
  $('#pBadge').value = p?.badge || '';
  $('#pDescIn').value = p?.description || '';
  $('#pActive').checked = p ? p.active !== false : true;
  $('#pFile').value = '';
  const isData = p?.image?.startsWith('data:');
  $('#pUrl').value = p && !isData ? p.image || '' : '';
  setPreview(p?.image || '');
  $('#pDialog').showModal();
}

// ছবি ছোট করে (সর্বোচ্চ ৭০০px, JPEG) রাখি, যাতে ডাটাবেসে হালকা থাকে
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 700;
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('ছবিটি খোলা যায়নি।'));
    };
    img.src = url;
  });
}

$('#pFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    imageData = await shrink(f);
    setPreview(imageData);
  } catch (err) {
    toast(err.message);
  }
});
$('#pUrl').addEventListener('input', (e) => {
  if (!imageData) setPreview(e.target.value.trim());
});

$('#pForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#pErr');
  const name = $('#pName').value.trim();
  const price = Number($('#pPriceIn').value);
  const image = imageData || $('#pUrl').value.trim() || (products.find((p) => p.id === $('#pId').value)?.image ?? '');
  if (!name || !(price >= 0) || $('#pPriceIn').value === '') {
    err.textContent = 'নাম আর দাম দিন।';
    err.classList.remove('hide');
    return;
  }
  if (!image) {
    err.textContent = 'একটা ছবি দিন বা ছবির লিংক বসান।';
    err.classList.remove('hide');
    return;
  }
  const btn = $('#pSave');
  btn.disabled = true;
  try {
    await db.saveProduct({
      id: $('#pId').value || undefined,
      name,
      price,
      oldPrice: Number($('#pOldIn').value) || 0,
      category: $('#pCat').value.trim(),
      stock: Number($('#pStock').value) || 0,
      badge: $('#pBadge').value,
      description: $('#pDescIn').value.trim(),
      image,
      active: $('#pActive').checked
    });
    $('#pDialog').close();
    toast('সেভ হয়েছে');
    await loadAll();
  } catch (ex) {
    console.error(ex);
    err.textContent = 'সেভ হয়নি। ইন্টারনেট আর অ্যাডমিন লগইন দেখে আবার চেষ্টা করুন।';
    err.classList.remove('hide');
  } finally {
    btn.disabled = false;
  }
});

document.title = 'অ্যাডমিন · ' + CONFIG.siteName;
