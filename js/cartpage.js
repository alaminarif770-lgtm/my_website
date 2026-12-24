import { CONFIG } from './config.js?v=20261224190025';
import * as db from './db.js?v=20261224190025';
import { $, $$, esc, num, bn, money, normalizePhone, isValidPhone, toast } from './util.js?v=20261224190025';
import { loadCart, splitKey, saveCart, getCouponCode, setCouponCode, evalCoupon } from './cart.js?v=20261224190025';
import { mountChrome, hydrate, hideBoot, state, catalog, refreshCatalog, whenUser } from './common.js?v=20261224190025';
import { productUrl } from './ui.js?v=20261224190025';
import { icon } from './icons.js?v=20261224190025';
import { upazilaField, getUpazila, setUpazila } from './upazilas.js?v=20261224190025';
import { DISTRICTS, areaOf, districtOptions } from './bd.js?v=20261224190025';

mountChrome({ page: 'cart' });
document.body.classList.add('checkout-page');
document.title = 'Checkout | ' + CONFIG.siteName;

let cart = loadCart();
let coupons = [];
let coupon = null;
let placing = false;

const lines = () =>
  Object.entries(cart)
    .map(([id, qty]) => { const [pid, v] = splitKey(id); return { p: catalog.byId(pid), id, v, qty }; })
    .filter((l) => l.p);
const subtotal = () => lines().reduce((s, l) => s + l.qty * Number(l.p.price), 0);
const discountFor = (sub) => {
  const r = evalCoupon(coupons, getCouponCode(), sub);
  coupon = r.coupon && !r.bad ? r.coupon : null;
  return r.discount;
};
const district = () => $('#fDistrict')?.value || '';
const deliveryCharge = () => (district() ? CONFIG.delivery[areaOf(district())] ?? 0 : null);

function setQty(id, q) {
  if (q <= 0) delete cart[id];
  else cart[id] = q;
  saveCart(cart);
  paintLines();
}

/* ---------- back from the payment page ---------- */
const PAY_NOTE = {
  success: 'Payment received. Thank you!',
  failed: 'The payment did not go through. Your order is saved and we will call you.',
  cancelled: 'You cancelled the payment. Your order is saved and we will call you.',
  check: 'We are checking your payment. We will call you.'
};
const back = new URLSearchParams(location.search);
const payResult = PAY_NOTE[back.get('pay')] ? back.get('pay') : '';

/* ---------- অর্ডার হয়ে গেলে ---------- */
const DONE = 'kk_done';
const getDone = () => {
  try {
    return JSON.parse(sessionStorage.getItem(DONE) || 'null');
  } catch {
    return null;
  }
};

function doneHtml(d) {
  const wa = CONFIG.whatsapp
    ? `<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(CONFIG.whatsapp)}?text=${encodeURIComponent(`অর্ডার ${d.orderId}\nমোট ${money(d.total)}`)}">${icon('chat', 19)} WhatsApp-এ জানান</a>`
    : '';
  return `
    <section class="done" aria-live="polite">
      <div class="done-ic">${icon('check', 44)}</div>
      <h1>অর্ডার পেয়েছি, ধন্যবাদ!</h1>
      <p>Order number <strong>${esc(d.orderId)}</strong>.${d.total ? ` Total <strong>${money(d.total)}</strong>${!d.pay || d.pay === 'cod' ? ' (Cash on Delivery)' : ''}.` : ''}<br>${payResult ? esc(PAY_NOTE[payResult]) : 'We confirm by phone, then ship.'}</p>
      <div class="done-actions">
        ${d.loggedIn ? `<a class="btn" href="account.html#orders">${icon('package', 19)} আমার অর্ডার দেখুন</a>` : `<a class="btn" href="account.html">${icon('user', 19)} অ্যাকাউন্ট খুলে অর্ডার ট্র্যাক করুন</a>`}
        ${wa}
        <a class="btn ghost" href="index.html" id="moreShop">আরও কেনাকাটা</a>
      </div>
    </section>`;
}

/* ---------- পাতা ---------- */
function shell() {
  let d = getDone();
  // the payment app may bring the customer back in a new tab
  if (!d && payResult && back.get('order')) d = { orderId: back.get('order').slice(0, 20), pay: 'gateway' };
  if (d && (payResult || !lines().length)) {
    $('#cartMain').innerHTML = doneHtml(d);
    hydrate();
    return;
  }
  $('#cartMain').innerHTML = `
    <div class="cp-head">
      <h1>Checkout <span class="cp-count" id="cpCount"></span></h1>
      <button class="btn ghost small hide" id="clearCart" type="button">${icon('trash', 17)} সব মুছুন</button>
    </div>
    <div id="cpEmpty" class="empty-state hide">
      <div class="empty-ico">${icon('cart', 38)}</div><p><strong>কার্ট ফাঁকা</strong></p><p class="meta">পছন্দের জিনিস কার্টে রাখুন। উপরের সার্চ বক্স দিয়ে যেকোনো পণ্য খুঁজে নিন।</p>
      <a class="btn" href="index.html#shop">কেনাকাটা শুরু করুন</a>
    </div>
    <div class="cp-grid" id="cpGrid">
      <section aria-label="কার্টের পণ্য"><ul class="lines" id="lines"></ul><a class="link-more" href="index.html#shop">${icon('plus', 16)} আরও পণ্য যোগ করুন</a></section>
      <aside>
        <form class="form co" id="checkout" novalidate>
          <h2>ডেলিভারির তথ্য</h2>
          <p class="loginhint hide" id="loginHint"><a href="account.html">লগইন করুন</a>, তাহলে ঠিকানা সেভ থাকবে আর অর্ডারের অবস্থা দেখতে পারবেন।</p>
          <div class="field hide" id="savedAddrWrap"><label for="savedAddr">সেভ করা ঠিকানা</label><select id="savedAddr"></select></div>
          <div class="two">
            <div class="field"><label for="fName">আপনার নাম</label><input id="fName" name="name" autocomplete="name" required></div>
            <div class="field"><label for="fPhone">মোবাইল নম্বর</label><div class="phone-in"><span>+88</span><input id="fPhone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01XXXXXXXXX" required></div><span class="err hide" id="phoneErr">নম্বরটি ১১ অঙ্কের হতে হবে, যেমন 01712345678।</span></div>
          </div>
          <div class="field"><label for="fEmail">ইমেইল (ইচ্ছা হলে)</label><input id="fEmail" name="email" type="email" autocomplete="email"></div>
          <div class="two">
            <div class="field"><label for="fDistrict">জেলা</label><select id="fDistrict" name="district" required>${districtOptions()}</select></div>
            <div class="field"><label for="fUpazila">Upazila / Thana</label>${upazilaField('fUpazila', 'fDistrict', '', '', 'upazila')}</div>
          </div>
          <div class="field"><label for="fPost">পোস্ট অফিস (ডাকঘর)</label><input id="fPost" name="postOffice"></div>
          <div class="field"><label for="fAddr">বাড়ি, রাস্তা, এলাকা</label><textarea id="fAddr" name="address" autocomplete="street-address" placeholder="বাড়ি নম্বর, রাস্তা, গ্রাম বা মহল্লা" required></textarea></div>
          <div class="field"><label for="fMark">Nearby landmark (optional)</label><input id="fMark" name="landmark" maxlength="100" placeholder="Beside the brick field, in front of a shop…"></div>
          <div class="field"><label for="fNote">নোট (ইচ্ছা হলে)</label><input id="fNote" name="note" placeholder="সাইজ, রং বা অন্য কিছু"></div>
          <label class="chk hide" id="saveAddrWrap"><input type="checkbox" id="saveAddr" checked> এই ঠিকানা আমার অ্যাকাউন্টে সেভ করুন</label>

          <fieldset class="pay-methods"><legend>Payment method</legend>
            <label class="pm on"><input type="radio" name="pay" value="cod" checked>${icon('cash', 20)}<span><strong>Cash on Delivery</strong><em>Pay when you receive the item</em></span></label>
            ${CONFIG.payment?.online ? `<label class="pm"><input type="radio" name="pay" value="online">${icon('shield', 20)}<span><strong>Online payment</strong><em>bKash, Nagad or Rocket</em></span></label>` : ''}
            ${gwOn() ? `<label class="pm"><input type="radio" name="pay" value="gateway">${icon('shield', 20)}<span><strong>${esc(CONFIG.payment.gateway.label || 'Card or mobile banking')}</strong><em>Pay securely on the payment page</em></span></label>` : ''}
          </fieldset>
          <div class="online-box hide" id="onlineBox">
            <div class="om-tabs" id="omTabs">${(CONFIG.payment?.methods || []).map((m, i) => `<button type="button" data-om="${m.id}" aria-pressed="${i === 0}" style="--mc:${esc(m.color)}">${methodFace(m)}</button>`).join('')}</div>
            <div class="om-help" id="omHelp"></div>
            <div class="two">
              <div class="field"><label for="fSender">Your mobile number</label><input id="fSender" inputmode="numeric" placeholder="01XXXXXXXXX"></div>
              <div class="field"><label for="fTrx">Transaction ID (TrxID)</label><input id="fTrx" placeholder="e.g. 9H7A5B2C" autocapitalize="characters"></div>
            </div>
            <p class="hint" translate="no" lang="bn">পেমেন্ট যাচাই করার পর আমরা পণ্য পাঠাই।</p>
          </div>

          <div class="field coupon">
            <label for="fCoupon">Coupon code</label>
            <div class="coupon-row" id="couponRow"></div>
            <span class="hint" id="couponMsg"></span>
          </div>

          <dl class="sums">
            <div><dt>পণ্যের দাম</dt><dd id="sSub"></dd></div>
            <div class="hide" id="sDiscRow"><dt>কুপন ছাড়</dt><dd id="sDisc"></dd></div>
            <div><dt id="sDelLabel">ডেলিভারি চার্জ</dt><dd id="sDel"></dd></div>
            <div class="total"><dt>মোট</dt><dd id="sTot"></dd></div>
          </dl>
          <p class="cod">${icon('cash', 18)} ক্যাশ অন ডেলিভারি: জিনিস হাতে পেয়ে টাকা দেবেন।</p>
          <label class="chk terms"><input type="checkbox" id="fTerms" checked required> I have read and agree to the delivery and return terms.</label>
          <button class="btn lg" id="placeBtn" type="submit">Confirm Order</button>
        </form>
      </aside>
    </div>`;
  hydrate();
  paintLines();
  prefill();
}

function paintLines() {
  cart = loadCart();
  const ls = lines();
  const total = ls.reduce((s, l) => s + l.qty, 0);
  if (!$('#lines')) return;
  $('#cpCount').textContent = ls.length ? `(${num(total)}টি পণ্য)` : '';
  $('#clearCart').classList.toggle('hide', !ls.length);
  $('#cpEmpty').classList.toggle('hide', ls.length > 0);
  $('#cpGrid').classList.toggle('hide', !ls.length);
  $('#lines').innerHTML = ls
    .map(
      ({ p, qty, id, v }) => `
      <li class="line">
        <a href="${productUrl(p.id)}" class="line-img"><img src="${esc(p.image)}" alt="" width="84" height="84"></a>
        <div class="line-main">
          <a class="line-name" href="${productUrl(p.id)}">${esc(p.name)}</a>
          ${v ? `<div class="meta">${esc(v)}</div>` : ''}
          <div class="line-price">${money(p.price)}</div>
          <div class="qty" role="group" aria-label="${esc(p.name)} পরিমাণ">
            <button type="button" data-dec="${esc(id)}" aria-label="কমান">${icon('minus', 16)}</button>
            <span>${num(qty)}</span>
            <button type="button" data-inc="${esc(id)}" aria-label="বাড়ান" >${icon('plus', 16)}</button>
          </div>
        </div>
        <div class="line-side">
          <strong>${money(p.price * qty)}</strong>
          <button class="rm" type="button" data-rm="${esc(id)}" aria-label="${esc(p.name)} কার্ট থেকে সরান">${icon('trash', 18)}<span>সরান</span></button>
        </div>
      </li>`
    )
    .join('');
  paintSums();
}

function paintSums() {
  const ls = lines();
  const sub = subtotal();
  const disc = ls.length ? discountFor(sub) : 0;
  const del = deliveryCharge();
  $('#sSub').textContent = money(sub);
  $('#sDiscRow').classList.toggle('hide', !disc);
  $('#sDisc').textContent = '−' + money(disc);
  $('#sDelLabel').textContent = district() ? `ডেলিভারি চার্জ (${areaOf(district()) === 'dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে'})` : 'ডেলিভারি চার্জ';
  $('#sDel').textContent = del === null ? 'জেলা বাছুন' : money(del);
  $('#sTot').textContent = money(sub - disc + (del || 0));
  window.dispatchEvent(new Event('kk:totals'));
  paintCoupon();
}

function paintCoupon() {
  const row = $('#couponRow');
  if (!row) return;
  const code = getCouponCode();
  const r = evalCoupon(coupons, code, subtotal());
  if (r.coupon && !r.bad) {
    row.innerHTML = `<div class="cs-applied"><span>${icon('check', 16)} <b>${esc(code.toUpperCase())}</b> applied</span><button type="button" id="removeCoupon">Remove</button></div>`;
  } else if (!$('#fCoupon')) {
    row.innerHTML = `<input id="fCoupon" autocomplete="off" placeholder="e.g. WELCOME10" value="${esc(code)}"><button class="btn ghost small" id="applyCoupon" type="button">Apply</button>`;
  }
  $('#couponMsg').textContent = r.msg || '';
  $('#couponMsg').classList.toggle('bad', !!r.bad);
}

function applyCoupon() {
  const code = $('#fCoupon').value.trim().toUpperCase();
  const r = evalCoupon(coupons, code, subtotal());
  setCouponCode(r.coupon ? code : '');
  if (!code) $('#couponMsg').textContent = '';
  else if (r.bad) {
    $('#couponMsg').textContent = r.msg;
    $('#couponMsg').classList.add('bad');
    return;
  }
  const row = $('#couponRow');
  if (row) row.innerHTML = '';
  paintSums();
}

/* ---------- অ্যাকাউন্টের তথ্য ভরে দেওয়া ---------- */
function fillAddr(a) {
  const set = (id, v) => v !== undefined && ($(id).value = v);
  set('#fName', a.name);
  set('#fPhone', a.phone);
  trimCode($('#fPhone'));
  set('#fDistrict', a.district || (a.area === 'dhaka' ? 'ঢাকা' : ''));
  setUpazila('fUpazila', $('#fDistrict').value, a.upazila || '');
  set('#fMark', a.landmark || '');
  set('#fPost', a.postOffice || '');
  set('#fAddr', a.address || '');
  paintSums();
}

function prefill() {
  const f = $('#checkout');
  if (!f) return;
  const u = state.user;
  $('#loginHint').classList.toggle('hide', !!u);
  $('#saveAddrWrap').classList.toggle('hide', !u);
  const addrs = Array.isArray(state.profile.addresses) ? state.profile.addresses : [];
  $('#savedAddrWrap').classList.toggle('hide', !addrs.length);
  $('#savedAddr').innerHTML = '<option value="">নতুন ঠিকানা লিখব</option>' + addrs.map((a) => `<option value="${esc(a.id)}">${esc(a.label || 'ঠিকানা')}: ${esc(a.address)}</option>`).join('');
  if (u) {
    if (!$('#fName').value) $('#fName').value = state.profile.name || u.name || '';
    if (!$('#fPhone').value) $('#fPhone').value = state.profile.phone || '';
    trimCode($('#fPhone'));
    if (!$('#fEmail').value) $('#fEmail').value = u.email || '';
    const p = state.profile;
    if (!$('#fDistrict').value && p.district) $('#fDistrict').value = p.district;
    if (!$('#fUpazila').value && p.upazila) setUpazila('fUpazila', $('#fDistrict').value, p.upazila);
    if (!$('#fMark').value && p.landmark) $('#fMark').value = p.landmark;
    if (!$('#fPost').value && p.postOffice) $('#fPost').value = p.postOffice;
    if (!$('#fAddr').value && p.address) $('#fAddr').value = p.address;
    paintSums();
  }
}

const methodFace = (m) => (/^(data:image\/|https:\/\/)/.test(m.logo || '') ? `<img src="${esc(m.logo)}" alt="${esc(m.name)}">` : esc(m.name));
// our own server handles SSLCommerz; "custom" is a payment server at another address
const gwUrl = () => {
  const g = CONFIG.payment?.gateway || {}, server = db.cachedSettings().serverUrl;
  if (g.provider === 'custom') return g.url || '';
  return server ? server.replace(/\/+$/, '') + '/pay/start' : '';
};
const gwOn = () => !!(CONFIG.payment?.gateway?.enabled && gwUrl());
/* ---------- online payment (test mode: manual TrxID check) ---------- */
let payId = (CONFIG.payment?.methods || [])[0]?.id;
const payMode = () => document.querySelector('input[name="pay"]:checked')?.value || 'cod';
const curMethod = () => (CONFIG.payment?.methods || []).find((m) => m.id === payId) || {};
function paintPay() {
  const on = payMode() === 'online';
  $('#onlineBox')?.classList.toggle('hide', !on);
  document.querySelectorAll('.pm').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked));
  document.querySelector('.cod')?.classList.toggle('hide', on);
  const m = curMethod();
  if (!on || !m.id) return;
  document.querySelectorAll('[data-om]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.om === payId));
  const amount = money(Number(($('#sTot')?.textContent || '').replace(/[^\d]/g, '')));
  const help = m.number
    ? `<ol class="om-steps" translate="no" lang="bn">
         <li><span>নিচের ${esc(m.name)} নম্বরে <strong>${amount}</strong> <b>Send Money</b> করুন</span>
           <div class="om-num"><strong>${esc(m.number)}</strong><button type="button" data-copy="${esc(m.number)}">${icon('copy', 16)} Copy</button></div></li>
         <li><span>ফিরতি মেসেজ থেকে <b>TrxID</b> কপি করুন</span></li>
         <li><span>নিচে আপনার ${esc(m.name)} নম্বর ও TrxID লিখে অর্ডার কনফার্ম করুন</span></li>
       </ol>`
    : `<p>${esc(m.name)} number is not set yet.</p>`;
  if ($('#omHelp').dataset.key !== payId + amount + m.number) { $('#omHelp').dataset.key = payId + amount + m.number; $('#omHelp').innerHTML = help; }
  $('#fSender').previousElementSibling.textContent = `Your ${m.name} number`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  try {
    await navigator.clipboard.writeText(b.dataset.copy);
    // the button itself says it worked
    b.classList.add('copied');
    b.innerHTML = `${icon('check', 16)} Copied`;
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.classList.remove('copied'); b.innerHTML = `${icon('copy', 16)} Copy`; }, 2000);
  }
  catch { toast('Could not copy. Press and hold the number to copy it.', 'err'); }
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'pay') paintPay();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-om]');
  if (b) {
    payId = b.dataset.om;
    paintPay();
  }
});
window.addEventListener('kk:totals', paintPay);

/* ---------- order errors: shown on the box itself, not only at the top ---------- */
function clearError(el) {
  const box = el?.closest('.field, .chk');
  box?.classList.remove('invalid');
  box?.querySelector('.fld-err')?.remove();
}
function fail(el, msg) {
  const box = el.closest('.field, .chk') || el.parentElement;
  clearError(el);
  box.classList.add('invalid');
  box.insertAdjacentHTML('beforeend', `<span class="err fld-err" role="alert">${esc(msg)}</span>`);
  box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.focus({ preventScroll: true });
  toast(msg, 'err');
}
['input', 'change'].forEach((t) => document.addEventListener(t, (e) => { if (e.target.closest?.('#checkout')) clearError(e.target); }));
// autofill often puts +88 inside the box, which already shows +88
const trimCode = (el) => { if (el) el.value = el.value.replace(/^\s*\+?88[\s-]*(?=0)/, ''); };
['input', 'change'].forEach((t) => document.addEventListener(t, (e) => { if (e.target.id === 'fPhone' || e.target.id === 'fSender') trimCode(e.target); }));

/* ---------- অর্ডার পাঠানো ---------- */
let leadTimer;
function saveLead() {
  clearTimeout(leadTimer);
  leadTimer = setTimeout(() => {
    try {
      const f = $('#checkout');
      if (!f || !isValidPhone(f.phone.value)) return;
      const ls = lines();
      if (!ls.length) return;
      const phone = normalizePhone(f.phone.value);
      db.colSave('abandoned', phone, { phone, name: f.name.value.trim().slice(0, 100), items: ls.map((l) => ({ id: l.p.id, name: l.v ? `${l.p.name} (${l.v})` : l.p.name, price: Number(l.p.price), qty: l.qty })), total: subtotal(), updatedAt: Date.now() }).catch(() => {});
    } catch { /* never block checkout */ }
  }, 800);
}
document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('#checkout') && ['phone', 'name'].includes(e.target.name)) saveLead(); });

async function submitOrder(e) {
  e.preventDefault();
  if (placing) return;
  const form = e.target;
  const ls = lines();
  if (!ls.length) return;

  trimCode(form.phone);
  const phoneOk = isValidPhone(form.phone.value);
  const need = [['name', 'Please write your name'], ['phone', 'Enter an 11 digit mobile number, like 01712345678'], ['district', 'Please select your district'], ['upazila', 'Please select your upazila or thana'], ['address', 'Please write your house, road or village']];
  for (const [k, msg] of need) {
    const value = k === 'upazila' ? getUpazila('fUpazila') : form[k].value.trim();
    if (!value || (k === 'phone' && !phoneOk)) {
      fail(k === 'upazila' && form.upazila.value ? $('#fUpazilaOther') : form[k], msg);
      return;
    }
  }
  if (!$('#fTerms').checked) return fail($('#fTerms'), 'Please tick this box to continue');

  const sub = subtotal();
  const discount = discountFor(sub);
  const area = areaOf(form.district.value);
  const delivery = CONFIG.delivery[area] ?? 0;
  const upazila = getUpazila('fUpazila'), landmark = form.landmark.value.trim();
  const full = `${form.address.value.trim()}${landmark ? ', চিহ্ন: ' + landmark : ''}${form.postOffice.value.trim() ? ', ডাকঘর: ' + form.postOffice.value.trim() : ''}, উপজেলা/থানা: ${upazila}, জেলা: ${form.district.value}`.slice(0, 400);
  const order = {
    orderId: 'KK' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10),
    name: form.name.value.trim(),
    phone: normalizePhone(form.phone.value),
    address: full,
    district: form.district.value,
    upazila,
    area,
    note: form.note.value.trim(),
    items: ls.map((l) => ({ id: l.p.id, name: l.v ? `${l.p.name} (${l.v})` : l.p.name, price: Number(l.p.price), qty: l.qty })),
    subtotal: sub,
    discount,
    delivery,
    total: sub - discount + delivery,
    payment: payMode(),
    status: 'new',
    createdAt: Date.now()
  };
  if (form.postOffice.value.trim()) order.postOffice = form.postOffice.value.trim();
  if (landmark) order.landmark = landmark;
  if (discount && coupon) order.coupon = coupon.code;
  if (state.user) {
    order.uid = state.user.uid;
    order.email = state.user.email;
  } else if (form.email.value.trim()) order.email = form.email.value.trim();

  if (payMode() === 'online') {
    const m = curMethod();
    const trx = $('#fTrx').value.trim().toUpperCase();
    const snd = $('#fSender').value;
    if (!/^[A-Z0-9]{6,14}$/.test(trx)) {
      return fail($('#fTrx'), 'Enter the TrxID from your payment message');
    }
    if (!isValidPhone(snd)) {
      return fail($('#fSender'), 'Enter the number you paid from');
    }
    order.payMethod = m.name;
    order.trxId = trx;
    order.payFrom = normalizePhone(snd);
    order.paymentStatus = 'pending';
  } else if (payMode() === 'gateway') {
    order.payMethod = CONFIG.payment.gateway.label || 'Online gateway';
    order.paymentStatus = 'awaiting';
  } else order.paymentStatus = 'cod';

  const btn = $('#placeBtn');
  const blocked = (db.cachedSettings().blocked || []).map(normalizePhone);
  if (blocked.includes(order.phone)) {
    toast('Sorry, we cannot take this order online. Please call us.');
    return;
  }
  const limit = Number(db.cachedSettings().orderLimit) || 0;
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem('kk_otimes') || '[]').filter((t) => Date.now() - t < 36e5); } catch { /* ignore */ }
  if (limit && recent.length >= limit) { toast('Too many orders in one hour. Please call us.'); return; }
  if (order.coupon) {
    // someone else may have taken the last use since this page opened
    const fresh = await db.getCoupons();
    const r = evalCoupon(fresh, order.coupon, order.subtotal);
    if (fresh.length && (!r.coupon || r.bad)) { coupons = fresh; setCouponCode(''); toast(r.msg || 'This coupon cannot be used.'); return; }
  }
  placing = true;
  btn.disabled = true;
  btn.textContent = 'অর্ডার হচ্ছে…';
  try {
    await db.placeOrder(order);
    try { const reco = await import('./reco.js?v=20261224190025'); (order.items || []).forEach((i) => reco.track('order', catalog.byId(i.id))); } catch { /* ignore */ }
    try { localStorage.setItem('kk_otimes', JSON.stringify([...recent, Date.now()])); } catch { /* ignore */ }
    try { (await import('./track.js?v=20261224190025')).trackPurchase(order); } catch { /* ignore */ }
  } catch (err) {
    console.error(err);
    toast('অর্ডার যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।');
    placing = false;
    btn.disabled = false;
    btn.textContent = 'Confirm Order';
    return;
  }

  if (state.user && $('#saveAddr').checked) {
    const addrs = Array.isArray(state.profile.addresses) ? [...state.profile.addresses] : [];
    if (!addrs.some((a) => a.address === form.address.value.trim() && a.district === order.district)) {
      addrs.push({ id: 'a' + Date.now().toString(36), label: 'ঠিকানা ' + bn(addrs.length + 1), name: order.name, phone: order.phone, district: order.district, upazila: order.upazila, landmark: order.landmark || '', postOffice: order.postOffice || '', address: form.address.value.trim(), area });
      state.profile.addresses = addrs;
      db.saveProfile(state.user.uid, { addresses: addrs, phone: state.profile.phone || order.phone }).catch(() => {});
    }
  }

  placing = false;
  try {
    sessionStorage.setItem(DONE, JSON.stringify({ orderId: order.orderId, total: order.total, pay: order.payment, loggedIn: !!state.user }));
  } catch {
    /* ignore */
  }
  cart = {};
  saveCart(cart);
  coupon = null;
  setCouponCode('');
  if (order.payment === 'gateway') {
    // the payment server (see docs/PAYMENT_GATEWAY.md) answers with the page where the customer pays
    try {
      const r = await fetch(gwUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.orderId, total: order.total, name: order.name, phone: order.phone, email: order.email || '', mode: CONFIG.payment.gateway.mode || 'sandbox', returnUrl: new URL('cart.html', location.href).href })
      });
      const j = await r.json();
      if (j && j.redirectUrl) {
        location.href = j.redirectUrl;
        return;
      }
    } catch {
      /* fall through to the order-received page */
    }
    toast('The payment page could not open. Your order is saved and we will contact you.');
  }
  shell();
  scrollTo({ top: 0 });
}

/* ---------- ইভেন্ট ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.inc) setQty(t.dataset.inc, (cart[t.dataset.inc] || 0) + 1);
  else if (t.dataset.dec) setQty(t.dataset.dec, (cart[t.dataset.dec] || 0) - 1);
  else if (t.dataset.rm) {
    const name = catalog.byId(t.dataset.rm)?.name || 'পণ্যটি';
    setQty(t.dataset.rm, 0);
    toast(`${name} সরানো হয়েছে`);
  } else if (t.id === 'clearCart') {
    cart = {};
    saveCart(cart);
    paintLines();
  } else if (t.id === 'applyCoupon') applyCoupon();
  else if (t.id === 'removeCoupon') {
    setCouponCode('');
    $('#couponRow').innerHTML = '';
    paintSums();
  }
  else if (t.id === 'moreShop') {
    try {
      sessionStorage.removeItem(DONE);
    } catch {
      /* ignore */
    }
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'fDistrict') paintSums();
  if (e.target.id === 'savedAddr') {
    const a = (state.profile.addresses || []).find((x) => x.id === e.target.value);
    if (a) fillAddr(a);
  }
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'fCoupon' && e.key === 'Enter') {
    e.preventDefault();
    applyCoupon();
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'checkout') submitOrder(e);
});
window.addEventListener('kk:cart', () => $('#lines') && paintLines());

/* ---------- শুরু ---------- */
async function init() {
  shell();
  hideBoot();
  whenUser(() => prefill());
  db.getCoupons().then((c) => {
    coupons = c;
    if ($('#sSub')) paintSums();
  });
  try {
    await refreshCatalog();
    if ($('#lines')) paintLines();
    else if (getDone() === null) shell();
  } catch (err) {
    console.error(err);
  }
}
init();
