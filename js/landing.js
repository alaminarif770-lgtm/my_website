// A page made for one ad: either one product with its order form, or a set of products. Set up in Admin > Landing pages.
import { CONFIG } from './config.js?v=20261224201622';
import * as db from './db.js?v=20261224201622';
import { $, $$, esc, money, normalizePhone, isValidPhone } from './util.js?v=20261224201622';
import { cardHtml, productUrl, inStock } from './ui.js?v=20261224201622';
import { addToCart } from './cart.js?v=20261224201622';
import { upazilaField, getUpazila } from './upazilas.js?v=20261224201622';
import { DISTRICTS, areaOf, districtOptions } from './bd.js?v=20261224201622';

const box = $('#lp');
const brand = () => {
  const st = db.cachedSettings();
  return `<a class="lp-brand" href="index.html"><img src="${esc(db.safeImage(st.logo) || CONFIG.mark)}" alt=""><b>${esc(st.siteName || CONFIG.siteName)}</b></a>`;
};
box.insertAdjacentHTML('beforebegin', brand());
const slug = new URLSearchParams(location.search).get('p');
const lines = (s) => String(s || '').split('\n').map((l) => l.trim()).filter(Boolean);
const media = (url) => {
  const yt = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/);
  if (yt) return `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="ভিডিও" allowfullscreen></iframe>`;
  return /^https:\/\/\S+\.(mp4|webm)$/i.test(url || '') ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : '';
};
const missing = () => { box.innerHTML = '<h1>এই পাতাটি পাওয়া যায়নি</h1><p><a href="index.html">দোকানে যান</a></p>'; };

function pixel(id) {
  if (!/^\d{5,20}$/.test(id || '')) return;
  if (!window.fbq) {
    const n = (window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    const t = document.createElement('script'); t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(t);
  }
  window.fbq('init', id); window.fbq('trackSingle', id, 'PageView');
}

async function start() {
  const settings = await db.getSettings().catch(() => db.cachedSettings());
  const page = (settings.landings || []).find((x) => x.slug === slug && x.active !== false);
  if (!page) return missing();
  const products = (await db.getProducts()).filter((x) => x.active !== false);
  document.title = `${page.title} | ${CONFIG.siteName}`;
  import('./track.js?v=20261224201622').catch(() => {});

  if (page.type === 'collection') {
    const list = (page.ids || []).map((id) => products.find((x) => x.id === id)).filter(Boolean);
    box.classList.add('wide');
    box.innerHTML = `<h1>${esc(page.title)}</h1><div class="grid">${list.map((p) => cardHtml(p)).join('')}</div><p><a class="btn" href="cart.html">কার্ট দেখুন</a> <a class="btn ghost" href="index.html">সব পণ্য</a></p>`;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-add]');
      if (!b) return;
      addToCart(list.find((x) => x.id === b.dataset.add));
      b.innerHTML = '<span>কার্টে রাখা হয়েছে ✓</span>';
    });
    return;
  }

  const p = products.find((x) => x.id === page.productId);
  if (!p) return missing();
  pixel(page.pixel);
  const reviews = page.showReviews ? await db.getReviews(p.id).catch(() => []) : [];
  const shown = reviews.filter((r) => !r.status || r.status === 'approved').slice(0, 8);
  const faq = lines(page.faq).map((l) => l.split('|'));
  const select = (name, label, list) => ((list || []).length ? `<select name="${name}" required><option value="">${label} বাছুন</option>${list.map((o) => `<option>${esc(o)}</option>`).join('')}</select>` : '');
  box.innerHTML = `<h1>${esc(page.title)}</h1>${page.sub ? `<p>${esc(page.sub)}</p>` : ''}
    <img class="big" src="${esc(page.image || p.image)}" alt="${esc(p.name)}">
    <p class="price"><strong>${money(p.price)}</strong>${Number(p.oldPrice) > Number(p.price) ? `<s>${money(p.oldPrice)}</s>` : ''}</p>
    <p><a class="btn lg" href="#order">এখনই অর্ডার করুন</a></p>
    ${lines(page.benefits).length ? `<h2>কেন নেবেন</h2><ul>${lines(page.benefits).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
    ${media(page.video || p.video)}
    ${p.description ? `<h2>${esc(p.name)}</h2><p>${esc(p.description)}</p>` : ''}
    ${shown.length ? `<h2>ক্রেতারা যা বলছেন</h2>${shown.map((r) => `<p><b>${esc(r.name)}</b> <span style="color:#f5a623">${'★'.repeat(Math.min(5, Math.max(1, Number(r.rating) || 5)))}</span><br>${esc(r.text)}</p>`).join('')}` : ''}
    ${faq.length ? `<h2>প্রশ্ন ও উত্তর</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a || '')}</p></details>`).join('')}` : ''}
    <h2 id="order">অর্ডার ফর্ম</h2>
    ${inStock(p) ? `<form id="lpOrder" novalidate>
      <input name="name" placeholder="আপনার নাম" autocomplete="name" maxlength="100" required>
      <input name="phone" placeholder="মোবাইল নম্বর" inputmode="tel" autocomplete="tel" maxlength="15" required>
      <select name="district" id="lpDistrict" required>${districtOptions()}</select>
      ${upazilaField('lpUpazila', 'lpDistrict', '', '', 'upazila')}
      <textarea name="address" placeholder="বাড়ি নম্বর, রাস্তা, গ্রাম বা মহল্লা" maxlength="300" required></textarea>
      <input name="landmark" placeholder="Nearby landmark (optional)" maxlength="100">
      ${select('color', 'রং', p.colors)}${select('size', 'সাইজ', p.sizes)}
      <select name="qty" aria-label="পরিমাণ">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">${n}টি</option>`).join('')}</select>
      <p id="lpSum"></p><p id="lpMsg" role="alert" style="color:#c62828"></p>
      <button class="btn lg" type="submit">অর্ডার কনফার্ম করুন (ক্যাশ অন ডেলিভারি)</button></form>` : '<p>এখন স্টকে নেই।</p>'}`;
  const form = $('#lpOrder');
  if (!form) return;
  const sum = () => {
    const sub = Number(p.price) * Number(form.qty.value);
    const del = form.district.value ? CONFIG.delivery[areaOf(form.district.value)] ?? 0 : null;
    $('#lpSum').innerHTML = `পণ্য ${money(sub)}${del === null ? '' : ` + ডেলিভারি ${money(del)} = <b>${money(sub + del)}</b>`}`;
    return { sub, del };
  };
  form.addEventListener('change', sum);
  sum();
  // a typed phone number without an order shows up under Lost carts
  form.phone.addEventListener('change', () => {
    if (!isValidPhone(form.phone.value)) return;
    const phone = normalizePhone(form.phone.value);
    db.colSave('abandoned', phone, { phone, name: form.name.value.trim().slice(0, 100), items: [{ id: p.id, name: p.name, price: Number(p.price), qty: Number(form.qty.value) }], total: sum().sub, updatedAt: Date.now() }).catch(() => {});
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const say = (t) => ($('#lpMsg').textContent = t);
    const name = form.name.value.trim(), address = form.address.value.trim();
    const upazila = getUpazila('lpUpazila'), landmark = form.landmark.value.trim();
    if (!name || !address || !form.district.value || !upazila) return say('Write your name, district, upazila and address.');
    if (!isValidPhone(form.phone.value)) return say('সঠিক মোবাইল নম্বর লিখুন।');
    const options = [form.color, form.size].filter(Boolean);
    if (options.some((o) => !o.value)) return say('রং বা সাইজ বাছুন।');
    const phone = normalizePhone(form.phone.value);
    if ((settings.blocked || []).map(normalizePhone).includes(phone)) return say('এই অর্ডারটি অনলাইনে নেওয়া যাচ্ছে না। আমাদের ফোন করুন।');
    const limit = Number(settings.orderLimit) || 0;
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem('kk_otimes') || '[]').filter((t) => Date.now() - t < 36e5); } catch { /* ignore */ }
    if (limit && recent.length >= limit) return say('এক ঘণ্টায় অনেক অর্ডার হয়েছে। আমাদের ফোন করুন।');
    const { sub, del } = sum();
    const variant = options.map((o) => o.value).join(' / ');
    const order = {
      orderId: 'KK' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10),
      name, phone, address: `${address}${landmark ? ', চিহ্ন: ' + landmark : ''}, উপজেলা/থানা: ${upazila}, জেলা: ${form.district.value}`.slice(0, 400), upazila, landmark, district: form.district.value, area: areaOf(form.district.value), note: 'Landing page: ' + page.slug,
      items: [{ id: p.id, name: variant ? `${p.name} (${variant})` : p.name, price: Number(p.price), qty: Number(form.qty.value) }],
      subtotal: sub, discount: 0, delivery: del, total: sub + del, payment: 'cod', paymentStatus: 'cod', status: 'new', createdAt: Date.now()
    };
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    say('');
    try {
      await db.placeOrder(order);
    } catch {
      btn.disabled = false;
      return say('অর্ডার যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।');
    }
    try { localStorage.setItem('kk_otimes', JSON.stringify([...recent, Date.now()])); } catch { /* ignore */ }
    if (window.fbq) window.fbq('track', 'Purchase', { value: order.total, currency: 'BDT' });
    form.outerHTML = `<p><b>ধন্যবাদ! আপনার অর্ডার পেয়েছি।</b><br>অর্ডার নম্বর: <b>${esc(order.orderId)}</b><br>কনফার্ম করতে আমরা ফোন করব।</p>`;
  });
}
start().catch((e) => { console.error(e); box.innerHTML = '<p>পাতা লোড হয়নি। আবার চেষ্টা করুন।</p>'; });
