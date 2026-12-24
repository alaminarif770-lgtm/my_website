// A page made for one ad: either one product with its order form, or a set of products. Set up in Admin > Landing pages.
import { CONFIG } from './config.js?v=20261224213038';
import * as db from './db.js?v=20261224213038';
import { $, $$, esc, money, normalizePhone, isValidPhone } from './util.js?v=20261224213038';
import { cardHtml, productUrl, inStock } from './ui.js?v=20261224213038';
import { addToCart } from './cart.js?v=20261224213038';
import { upazilaField, getUpazila } from './upazilas.js?v=20261224213038';
import { DISTRICTS, areaOf, districtOptions } from './bd.js?v=20261224213038';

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
const off = (p) => (Number(p.oldPrice) > Number(p.price) ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// only what the shop itself already promises on its front page
const trust = () => `<ul class="lp-trust">${[['Cash on Delivery', 'Pay when you receive'], ['Nationwide delivery', `Tk ${CONFIG.delivery.dhaka} inside Dhaka, Tk ${CONFIG.delivery.outside} outside`], ['Easy exchange', 'If size or model does not fit'], ['Phone confirmation', 'We call before we send']].map(([t, d]) => `<li><i>${tick}</i><b>${t}</b><span>${esc(d)}</span></li>`).join('')}</ul>`;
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
  import('./track.js?v=20261224213038').catch(() => {});

  if (page.type === 'collection') {
    const list = (page.ids || []).map((id) => products.find((x) => x.id === id)).filter(Boolean);
    box.classList.add('wide');
    const top = Math.max(0, ...list.map(off));
    box.innerHTML = `<header class="lp-hero lp-center">${top ? `<span class="lp-badge">Save up to ${top}%</span>` : ''}<h1>${esc(page.title)}</h1><p>Order online and pay when it arrives.</p><a class="lp-cta" href="#items">Shop now</a></header>
      ${trust()}
      <h2 id="items" class="lp-h">Choose your products</h2><div class="grid">${list.map((p) => cardHtml(p)).join('')}</div>
      <div class="lp-end"><a class="lp-cta" href="cart.html">View cart and order</a><a class="btn ghost" href="index.html">All products</a></div>`;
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
  const benefits = lines(page.benefits), qa = faq.length ? faq : [
    ['How much is delivery?', `Tk ${CONFIG.delivery.dhaka} inside Dhaka and Tk ${CONFIG.delivery.outside} outside Dhaka.`],
    ['When do I pay?', 'You pay the delivery person when you receive the parcel.'],
    ['How do I order?', 'Fill in the form below. We will call you to confirm.']];
  const price = `<div class="lp-price"><strong>${money(p.price)}</strong>${off(p) ? `<s>${money(p.oldPrice)}</s><em>Save ${money(p.oldPrice - p.price)}</em>` : ''}</div>`;
  box.classList.add('one');
  box.innerHTML = `<header class="lp-hero"><div>${off(p) ? `<span class="lp-badge">${off(p)}% OFF</span>` : ''}<h1>${esc(page.title)}</h1>${page.sub ? `<p>${esc(page.sub)}</p>` : ''}${price}<a class="lp-cta" href="#order">Order now</a><small>Cash on Delivery. No advance needed.</small></div>
      <figure><img src="${esc(page.image || p.image)}" alt="${esc(p.name)}"></figure></header>
    ${trust()}
    ${benefits.length ? `<h2 class="lp-h">Why you will like it</h2><ul class="lp-benefits">${benefits.map((l) => `<li><i>${tick}</i>${esc(l)}</li>`).join('')}</ul>` : ''}
    ${media(page.video || p.video) ? `<h2 class="lp-h">See it in action</h2>${media(page.video || p.video)}` : ''}
    ${p.description ? `<section class="lp-box"><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p></section>` : ''}
    <h2 class="lp-h">How to order</h2><ol class="lp-steps"><li><b>Fill in the form</b><span>Name, mobile number and address</span></li><li><b>We call you</b><span>To confirm your order</span></li><li><b>Receive and pay</b><span>Pay when the parcel arrives</span></li></ol>
    ${shown.length ? `<h2 class="lp-h">What buyers say</h2>${shown.map((r) => `<blockquote class="lp-box"><span class="lp-stars">${'★'.repeat(Math.min(5, Math.max(1, Number(r.rating) || 5)))}</span><p>${esc(r.text)}</p><b>${esc(r.name)}</b></blockquote>`).join('')}` : ''}
    <h2 class="lp-h">Questions and answers</h2>${qa.map(([q, a]) => `<details class="lp-box"><summary>${esc(q)}</summary><p>${esc(a || '')}</p></details>`).join('')}
    <section class="lp-order" id="order"><h2>Place your order</h2>${price}
    ${inStock(p) ? `<form id="lpOrder" novalidate>
      <input name="name" placeholder="আপনার নাম" autocomplete="name" maxlength="100" required>
      <input name="phone" placeholder="মোবাইল নম্বর" inputmode="tel" autocomplete="tel" maxlength="15" required>
      <select name="district" id="lpDistrict" required>${districtOptions()}</select>
      ${upazilaField('lpUpazila', 'lpDistrict', '', '', 'upazila')}
      <textarea name="address" placeholder="বাড়ি নম্বর, রাস্তা, গ্রাম বা মহল্লা" maxlength="300" required></textarea>
      <input name="landmark" placeholder="Nearby landmark (optional)" maxlength="100">
      ${select('color', 'রং', p.colors)}${select('size', 'সাইজ', p.sizes)}
      <select name="qty" aria-label="পরিমাণ">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">Qty: ${n}</option>`).join('')}</select>
      <p id="lpSum"></p><p id="lpMsg" role="alert" style="color:#c62828"></p>
      <button class="lp-cta" type="submit">Confirm order (Cash on Delivery)</button></form>` : '<p>এখন স্টকে নেই।</p>'}</section>
    ${inStock(p) ? `<div class="lp-bar" id="lpBar"><div><b>${money(p.price)}</b>${off(p) ? `<s>${money(p.oldPrice)}</s>` : ''}</div><a class="lp-cta" href="#order">Order now</a></div>` : ''}`;
  const bar = $('#lpBar');
  // the bar steps aside while the form itself (or the button at the top) is on screen
  if (bar) {
    const seen = new Set();
    const io = new IntersectionObserver((list) => {
      list.forEach((x) => (x.isIntersecting ? seen.add(x.target) : seen.delete(x.target)));
      bar.classList.toggle('gone', seen.size > 0);
    });
    io.observe($('#order'));
    io.observe($('.lp-hero .lp-cta'));
  }
  const form = $('#lpOrder');
  if (!form) return;
  const sum = () => {
    const sub = Number(p.price) * Number(form.qty.value);
    const del = form.district.value ? CONFIG.delivery[areaOf(form.district.value)] ?? 0 : null;
    $('#lpSum').innerHTML = `Item ${money(sub)}${del === null ? '' : ` + Delivery ${money(del)} = <b>${money(sub + del)}</b>`}`;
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
