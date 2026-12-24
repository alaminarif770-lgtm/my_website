// সব পাতায় একই: হেডার, মেনু-ড্রয়ার, ফুটার, নিচের মোবাইল মেনু, সহায়তা বোতাম, লগইন অবস্থা, উইশলিস্ট
import { initInstall } from './install.js?v=20261224213038';
import './i18n.js?v=20261224213038';
import './track.js?v=20261224213038';
import './ratings.js?v=20261224213038';
import { CONFIG } from './config.js?v=20261224213038';
import * as db from './db.js?v=20261224213038';
import { $, $$, esc, num, bn, toast, initials, money } from './util.js?v=20261224213038';
import { loadCart, saveCart, cartCount, addToCart, setQty, qtyOf } from './cart.js?v=20261224213038';
import { mountBag } from './bag.js?v=20261224213038';
import { getLang, setLang } from './lang.js?v=20261224213038';
import { inStock, hasOptions, productUrl, actHtml, wcShown, wcOf } from './ui.js?v=20261224213038';
import { searchProducts } from './search.js?v=20261224213038';
import * as reco from './reco.js?v=20261224213038';
import { fallbackArt, photoUrl } from './catalog.js?v=20261224213038';
import { icon, catIcon } from './icons.js?v=20261224213038';

export const state = { user: null, profile: {}, resolved: false };
export const catalog = { list: db.cachedProducts().filter((p) => p.active !== false), byId: (id) => catalog.list.find((p) => p.id === id) };

/* ---------- নতুন তালিকা আনা (সব পাতা একই ফাংশন ডাকে) ---------- */
export async function refreshCatalog() {
  const fresh = (await db.getProducts()).filter((p) => p.active !== false);
  catalog.list = fresh;
  window.dispatchEvent(new CustomEvent('kk:catalog'));
  return fresh;
}

/* ---------- রিফ্রেশে লগইন মনে রাখা ---------- */
const HINT = 'kk_user_hint';
(function loadHint() {
  if (db.isDemo) return;
  try {
    const h = JSON.parse(localStorage.getItem(HINT) || 'null');
    if (h && h.user && h.user.uid) {
      state.user = h.user;
      state.profile = h.profile || {};
    }
  } catch {
    /* ignore */
  }
})();
const saveHint = (u, profile) => {
  if (db.isDemo) return;
  try {
    if (u) localStorage.setItem(HINT, JSON.stringify({ user: u, profile: Object.fromEntries(['name', 'photo', 'supportId', 'phone', 'address', 'upazila', 'district', 'addresses'].filter((k) => profile[k]).map((k) => [k, profile[k]])) }));
    else localStorage.removeItem(HINT);
  } catch {
    /* ignore */
  }
};

// ছবির লিংক ভাঙলে আঁকা বদলি ছবি
document.addEventListener(
  'error',
  (e) => {
    const t = e.target;
    if (!t || t.tagName !== 'IMG' || t.dataset.fb) return;
    const alt = fallbackArt(t.getAttribute('src'));
    if (alt) {
      t.dataset.fb = '1';
      t.src = alt;
    }
  },
  true
);

export const LOGO_MARK = `<img class="logo-mark" src="${CONFIG.mark}" alt="" width="42" height="42">`;

/* ---------- আইকন আর ব্যানারের ছবি বসানো ---------- */
export function hydrate(root = document) {
  $$('[data-ic]', root).forEach((el) => {
    if (!el.dataset.done) {
      el.insertAdjacentHTML('afterbegin', icon(el.dataset.ic, Number(el.dataset.size) || (el.classList.contains('big-ic') ? 120 : 22)));
      el.dataset.done = '1';
    }
  });
  $$('img[data-kind]', root).forEach((img) => {
    if (!img.getAttribute('src')) img.src = photoUrl(img.dataset.kind);
  });
}

/* ---------- auto update: if a newer version was published, reload once so nobody needs to clear the cache ---------- */
(async () => {
  try {
    const mine = new URL(import.meta.url).searchParams.get('v');
    if (!mine) return;
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const { v } = await r.json();
    if (v && v !== mine && sessionStorage.getItem('kk_reload') !== v) {
      sessionStorage.setItem('kk_reload', v);
      location.reload();
    }
  } catch {
    /* offline or file missing: ignore */
  }
})();

/* ---------- রং: শুধু বেগুনি ব্র্যান্ড রং ---------- */
document.documentElement.dataset.theme = 'violet';
try {
  localStorage.removeItem('kk_theme');
} catch {
  /* ignore */
}

/* ---------- উইশলিস্ট ---------- */
const WK = 'kk_wish';
export const getWish = () => {
  try {
    const v = JSON.parse(localStorage.getItem(WK) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const setWish = (arr) => {
  try {
    localStorage.setItem(WK, JSON.stringify(arr));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent('kk:wish'));
};
export const isWished = (id) => getWish().includes(id);

export function toggleWish(id) {
  const cur = getWish();
  const on = !cur.includes(id);
  const next = on ? [...cur, id] : cur.filter((x) => x !== id);
  setWish(next);
  if (on) reco.track('wish', catalog.byId(id));
  db.bumpWish(id, on ? 1 : -1).then(paintWc).catch(() => {});
  paintWc();
  if (state.user) db.saveProfile(state.user.uid, { wishlist: next }).catch(() => {});
  return on;
}

export function flyToBag(src) {
  const fab = document.getElementById('bagFab') || document.getElementById('openCart');
  if (!src || !fab || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = src.getBoundingClientRect();
  const t = fab.getBoundingClientRect();
  const size = Math.min(r.width, r.height, 90);
  const el = document.createElement('div');
  el.className = 'fly';
  if (src.tagName === 'IMG') el.style.backgroundImage = `url("${src.currentSrc || src.src}")`;
  el.style.cssText += `;left:${r.left + r.width / 2 - size / 2}px;top:${r.top + r.height / 2 - size / 2}px;width:${size}px;height:${size}px`;
  document.body.appendChild(el);
  const dx = t.left + t.width / 2 - (r.left + r.width / 2);
  const dy = t.top + t.height / 2 - (r.top + r.height / 2);
  const an = el.animate(
    [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.55}px,${dy * 0.35 - 60}px) scale(.7)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.1)`, opacity: 0.4 }],
    { duration: 650, easing: 'cubic-bezier(.5,.1,.3,1)' }
  );
  an.onfinish = () => {
    el.remove();
    fab.classList.add('bump');
    setTimeout(() => fab.classList.remove('bump'), 400);
  };
}

export function addProduct(id, qty = 1, variant = '') {
  const p = catalog.byId(id);
  if (!p || !inStock(p)) return false;
  if (hasOptions(p) && !variant) { location.href = productUrl(id); return false; }
  for (let i = 0; i < qty; i++) addToCart(p, variant);
  reco.track('cart', p);
  db.bumpStat(p.id, 'c');
  toast('Added to cart');
  return true;
}

/* ---------- লগইন অবস্থা ---------- */
const userWaiters = [];
export function whenUser(cb) {
  if (state.resolved) cb(state.user);
  userWaiters.push(cb);
}

async function handleUser(u) {
  if (u) {
    state.user = u;
    paintAccount();
    try {
      state.profile = await db.getProfile(u.uid);
      if (!state.profile.supportId) state.profile.supportId = await db.ensureSupportId(u.uid).catch(() => undefined);
    } catch {
      state.profile = state.profile || {};
    }
    saveHint(u, state.profile);
    reco.mergeTaste(state.profile.taste);
    // first login on this device: bring the guest cart/wishlist in once. After that the account is the source of truth.
    const fresh = localStorage.getItem('kk_synced') !== u.uid;
    const remoteW = Array.isArray(state.profile.wishlist) ? state.profile.wishlist : [];
    const remoteC = cartFrom(state.profile);
    if (fresh) {
      const mw = [...new Set([...remoteW, ...getWish()])];
      const mc = { ...remoteC };
      Object.entries(loadCart()).forEach(([id, q]) => (mc[id] = Math.max(Number(mc[id]) || 0, q)));
      setWish(mw);
      saveCart(mc);
      try {
        localStorage.setItem('kk_synced', u.uid);
      } catch {
        /* ignore */
      }
      cartReady = true;
      pushCart();
      db.saveProfile(u.uid, { wishlist: mw }).catch(() => {});
    } else {
      setWish(remoteW);
      if (cartDirty()) {
        // a change made just before leaving the last page never reached the server (e.g. "Buy now"): keep it
        cartReady = true;
        pushCart();
      } else {
        saveCart(remoteC);
        cartReady = true;
      }
    }
    stopWatch();
    stopWatch = db.watchProfile(u.uid, (data) => {
      if (cartTimer || cartDirty()) return; // we still have a local change on its way
      const rw = Array.isArray(data.wishlist) ? data.wishlist : [];
      if (JSON.stringify(rw) !== JSON.stringify(getWish())) setWish(rw);
      const rc = cartFrom(data);
      if (JSON.stringify(rc) !== JSON.stringify(loadCart())) saveCart(rc);
    });
  } else {
    state.user = null;
    state.profile = {};
    saveHint(null, {});
  }
  state.resolved = true;
  paintAccount();
  userWaiters.forEach((cb) => cb(u));
}

export async function signOut() {
  await db.logoutUser();
  try {
    localStorage.removeItem(WK);
  } catch {
    /* ignore */
  }
  setWish([]);
  cartReady = false;
  stopWatch();
  setDirty(false);
  try {
    localStorage.removeItem('kk_synced');
  } catch {
    /* ignore */
  }
  saveCart({});
}

let cartReady = false;
let cartTimer = 0;
let stopWatch = () => {};
// the cart is stored as a list so that removing an item really removes it (map fields would be merged)
const cartFrom = (p) => Object.fromEntries((Array.isArray(p.cartItems) ? p.cartItems : []).filter((x) => x && x.id && x.q > 0).map((x) => [x.id, Number(x.q)]));
const DIRTY = 'kk_cart_dirty';
const cartDirty = () => {
  try {
    return localStorage.getItem(DIRTY) === '1';
  } catch {
    return false;
  }
};
const setDirty = (on) => {
  try {
    if (on) localStorage.setItem(DIRTY, '1');
    else localStorage.removeItem(DIRTY);
  } catch {
    /* ignore */
  }
};
function pushCart() {
  if (!state.user || !cartReady) return;
  clearTimeout(cartTimer);
  setDirty(true); // stays set until the server has the cart, so leaving the page quickly cannot lose it
  cartTimer = setTimeout(() => {
    cartTimer = 0;
    db.saveProfile(state.user.uid, { cartItems: Object.entries(loadCart()).map(([id, q]) => ({ id, q })) }).then(() => setDirty(false)).catch(() => {});
  }, 150);
}
window.addEventListener('kk:cart', pushCart);

/* ---------- হেডারের সংখ্যা ও অ্যাকাউন্ট বোতাম ---------- */
function bump() {
  const f = document.getElementById('bagFab');
  if (!f) return;
  f.classList.remove('bump');
  void f.offsetWidth;
  f.classList.add('bump');
}
function paintCounts() {
  const c = cartCount(loadCart());
  const w = getWish().length;
  [['#cartCount', c], ['#bCartCount', c], ['#wishCount', w], ['#bWishCount', w]].forEach(([sel, n]) => {
    const el = $(sel);
    if (!el) return;
    el.textContent = num(n);
    el.classList.toggle('hide', n === 0);
  });
  $$('[data-wish]').forEach((b) => {
    const on = isWished(b.dataset.wish);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'উইশলিস্ট থেকে সরান' : 'উইশলিস্টে রাখুন');
  });
}

// public "N saved" counters (shown only when the admin setting allows it)
export function paintWc() {
  const show = wcShown();
  $$('[data-wc]').forEach((el) => {
    const n = wcOf(el.dataset.wc);
    const long = el.dataset.long === '1';
    el.hidden = !(show && n > 0);
    el.querySelector('b').textContent = long ? `${n} ${n === 1 ? 'person has' : 'people have'} saved this to their wishlist` : `${n} saved`;
  });
}

/* contact details and social links: settings saved from the admin panel win over config.js */
export function siteInfo() {
  const st = db.cachedSettings();
  const pick = (k) => String(st[k] ?? CONFIG[k] ?? '').trim();
  return {
    address: pick('address'), hotline: pick('hotline'), email: pick('email'), whatsapp: pick('whatsapp'),
    social: Object.fromEntries(['facebook', 'instagram', 'youtube', 'tiktok'].map((k) => [k, String(st[k] ?? CONFIG.social?.[k] ?? '').trim()]))
  };
}
function paintFooterInfo() {
  const c = document.getElementById('footContact'), so = document.getElementById('footSocial');
  if (!c || !so) return;
  const i = siteInfo();
  c.innerHTML = `${i.address ? `<li>${icon('pin', 18)}<span>${esc(i.address)}</span></li>` : ''}
    ${i.hotline ? `<li>${icon('phone', 18)}<a href="tel:${esc(i.hotline)}">${esc(i.hotline)}</a></li>` : ''}
    ${i.email ? `<li>${icon('mail', 18)}<a href="mailto:${esc(i.email)}">${esc(i.email)}</a></li>` : ''}
    ${i.whatsapp ? `<li>${icon('chat', 18)}<a href="https://wa.me/${esc(i.whatsapp.replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a></li>` : ''}`;
  so.innerHTML = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['tiktok', 'TikTok']].filter(([k]) => i.social[k]).map(([k, n]) => `<a href="${esc(i.social[k])}" target="_blank" rel="noopener" aria-label="${n}">${icon(k, 20)}</a>`).join('');
}
async function refreshMeta() {
  try {
    await Promise.all([db.getSettings(), db.getWishCounts()]);
    paintWc();
    paintFooterInfo();
  } catch {
    /* offline: keep cached values */
  }
}

// Keep every product card's "Add to Cart" / − 1 + area in step with the cart
function syncCards() {
  $$('[data-act]').forEach((el) => {
    const p = catalog.byId(el.dataset.act);
    if (!p) return;
    const q = qtyOf(p.id);
    if (el.dataset.q === String(q)) return;
    el.dataset.q = String(q);
    el.innerHTML = actHtml(p, q);
  });
}

function paintAccount() {
  const btn = $('#acctBtn');
  const bAcct = $('#bAcct');
  if (!btn) return;
  const u = state.user;
  const name = (state.profile.name || u?.name || '').trim();
  const photo = state.profile.photo || u?.photo || '';
  if (u) {
    const av = photo ? `<img class="avatar" src="${esc(photo)}" alt="">` : `<span class="avatar">${esc(initials(name || 'Customer'))}</span>`;
    btn.innerHTML = `${av}<span class="lbl">${esc(name.split(' ')[0] || 'Account')}</span>`;
    btn.setAttribute('aria-label', 'My account');
  } else {
    btn.innerHTML = `${icon('user')}<span class="lbl">Login</span>`;
    btn.setAttribute('aria-label', 'Log in or create account');
  }
  if (bAcct) bAcct.lastChild.textContent = u ? 'Me' : 'Login';
}

/* ---------- লোডিং পর্দা বন্ধ ---------- */
let booted = false;
export function hideBoot() {
  if (booted) return;
  booted = true;
  // The loading screen is for the first page only. Moving between pages afterwards shows the page at once.
  const seen = document.documentElement.classList.contains('seen');
  try { sessionStorage.setItem('kk_seen', '1'); } catch { /* ignore */ }
  if (seen) { document.getElementById('boot')?.remove(); document.body.classList.remove('booting'); return; }
  const done = () => {
    const el = document.getElementById('boot');
    if (!el) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), 350);
    document.body.classList.remove('booting');
  };
  const fonts = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve();
  fonts.then(() => requestAnimationFrame(done));
}
setTimeout(hideBoot, 4000);

/* ---------- পাতার কাঠামো ---------- */
const cats = () => [...new Set(catalog.list.map((p) => p.category).filter(Boolean))];
const catUrl = (c) => `index.html?cat=${encodeURIComponent(c)}#shop`;

function drawerHtml() {
  const list = cats();
  return `
    <div class="drawer-bg" data-drawer-close></div>
    <aside class="drawer" id="drawer" aria-label="মেনু" tabindex="-1">
      <div class="drawer-head">
        <a class="logo" href="index.html">${LOGO_MARK}<span class="logo-text">${esc(CONFIG.siteName)}</span></a>
        <button class="iconbtn plain" type="button" data-drawer-close aria-label="মেনু বন্ধ করুন">${icon('x')}</button>
      </div>
      <nav class="drawer-body">
        <h2 class="drawer-h">ক্যাটাগরি</h2>
        <ul class="drawer-cats">
          <li><a href="index.html#shop" data-cat="সব"><span class="di">${icon('grid', 22)}</span><span>সব পণ্য</span><span class="dc">${num(catalog.list.length)}</span>${icon('right', 18)}</a></li>
          ${list
            .map((c) => `<li><a href="${catUrl(c)}" data-cat="${esc(c)}"><span class="di">${catIcon(c, 22)}</span><span>${esc(c)}</span><span class="dc">${num(catalog.list.filter((p) => p.category === c).length)}</span>${icon('right', 18)}</a></li>`)
            .join('')}
        </ul>
        <h2 class="drawer-h">My account</h2>
        <ul class="drawer-links">
          <li><a href="account.html#orders">${icon('package', 20)} আমার অর্ডার</a></li>
          <li><a href="order-status.html">${icon('package', 20)} Track order</a></li>
          <li><a href="wishlist.html">${icon('heart', 20)} উইশলিস্ট</a></li>
          <li><a href="cart.html">${icon('cart', 20)} Checkout</a></li>
          <li><a href="help.html">${icon('headset', 20)} সহায়তা ও যোগাযোগ</a></li>
        </ul>
      </nav>
    </aside>`;
}

function helpPopHtml() {
  const rows = [];
  const wa = String(siteInfo().whatsapp || '').replace(/\D/g, '');
  rows.push(
    wa
      ? `<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener" class="hp-wa">${icon('chat', 20)}<span><strong>WhatsApp</strong><em>Chat with us directly</em></span></a>`
      : `<div class="hp-soon hp-wa" aria-disabled="true">${icon('chat', 20)}<span><strong>WhatsApp</strong><em>Number will be added soon</em></span><b>Soon</b></div>`
  );
  rows.push(`<div class="hp-soon" aria-disabled="true">${icon('sparkles', 20)}<span><strong>AI agent</strong><em>Voice and chat help is coming soon</em></span><b>Soon</b></div>`);
  rows.push(`<a href="help.html#faq">${icon('help', 20)}<span><strong>FAQ</strong><em>Delivery, exchange, payment</em></span></a>`);
  return `<div class="help-pop hide" id="helpPop" role="dialog" aria-label="Help"><div class="help-pop-head"><strong>How can we help?</strong><button class="iconbtn plain" type="button" data-help-close aria-label="Close">${icon('x', 18)}</button></div>${rows.join('')}</div>
    <button class="help-fab" id="helpFab" type="button" aria-expanded="false" aria-controls="helpPop" aria-label="Help and contact">${icon('headset', 24)}<i class="online" aria-hidden="true"></i></button>`;
}

function renderNav(page) {
  const list = cats();
  const fc = $('#footCats');
  if (fc) fc.innerHTML = list.slice(0, 7).map((c) => `<li><a href="${catUrl(c)}">${esc(c)}</a></li>`).join('');
  const el = $('#navCats');
  if (!el) return;
  el.innerHTML =
    `<button class="nav-all" type="button" data-drawer-open>${icon('menu', 20)} সব ক্যাটাগরি</button>` +
    list.map((c) => `<a href="${catUrl(c)}" data-cat="${esc(c)}">${esc(c)}</a>`).join('') +
    `<a href="index.html#deals" data-goto-deals>${icon('flame', 17)} আজকের ডিল</a><a href="help.html" ${page === 'help' ? 'aria-current="page"' : ''}>সহায়তা</a>`;
}

export function mountChrome({ page = '' } = {}) {
  initInstall();
  // The header is built by code, so a page would open without it for a moment. Each page leaves a copy behind
  // and the next one shows that copy at once (the small script under #chromeTop in the HTML).
  addEventListener('pagehide', () => {
    const copy = $('#chromeTop').cloneNode(true);
    copy.querySelector('#suggest')?.classList.add('hide');
    try { sessionStorage.setItem('kk_top', copy.innerHTML); } catch { /* storage off: the header just appears a moment later */ }
  });
  $('#chromeTop').innerHTML = `
    ${db.isDemo ? '<p class="demo-flag">ডেমো মোড: পণ্য, অ্যাকাউন্ট আর অর্ডার শুধু আপনার এই ব্রাউজারে থাকছে।</p>' : ''}
    <header class="hdr">
      <div class="wrap hdr-row">
        <button class="iconbtn plain menu-btn" type="button" data-drawer-open aria-label="মেনু খুলুন" aria-controls="drawer">${icon('menu', 24)}</button>
        <a class="logo" href="index.html" aria-label="${esc(CONFIG.siteName)} হোম">${LOGO_MARK}<span class="logo-text">${esc(CONFIG.siteName)}</span></a>
        <div class="searchwrap">
          <div class="sw-head"><strong>Search products</strong><button type="button" data-search-close aria-label="Close search">${icon('x', 20)}</button></div>
          <form class="searchbar" id="searchForm" role="search">
            <label class="sr" for="search">পণ্য খুঁজুন</label>
            <input id="search" type="search" placeholder="Search products…" autocomplete="off" aria-controls="suggest">
            <button type="submit" aria-label="খুঁজুন">${icon('search', 20)}<span>খুঁজুন</span></button>
          </form>
          <div class="suggest hide" id="suggest" role="listbox" aria-label="সার্চ সাজেশন"></div>
        </div>
        <div class="hdr-actions">
          <a class="iconbtn" href="wishlist.html" aria-label="Wishlist">${icon('heart', 22)}<span class="count hide" id="wishCount">0</span></a>
          <button class="iconbtn cartbtn" id="openCart" type="button" data-bag-open aria-label="Open shopping cart">${icon('bag', 22)}<span class="lbl">Cart</span><span class="count hide" id="cartCount">0</span></button>
          <a class="iconbtn acct" id="acctBtn" href="account.html"></a>
        </div>
      </div>
      <nav class="navbar" aria-label="ক্যাটাগরি"><div class="wrap" id="navCats"></div></nav>
    </header>`;

  $('#chromeFoot').innerHTML = `
    <footer class="foot">
      <div class="wrap foot-grid">
        <div class="foot-brand">
          <a class="logo light" href="index.html">${LOGO_MARK}<span>${esc(CONFIG.siteName)}</span></a>
          <p>${esc(db.cachedSettings().footText || 'Quality products, delivered to your door. Order online and pay when it arrives.')}</p>
          <ul class="foot-contact" id="footContact"></ul>
          <div class="foot-social" id="footSocial"></div>
        </div>
        <div>
          <h3>Company</h3>
          <ul><li><a href="help.html">Contact us</a></li><li><a href="policy.html?p=terms">Terms and Conditions</a></li><li><a href="policy.html?p=privacy">Privacy Policy</a></li><li><a href="policy.html?p=shipping">Shipping Policy</a></li><li><a href="policy.html?p=return">Return &amp; Refund Policy</a></li></ul>
        </div>
        <div>
          <h3>My account</h3>
          <ul><li><a href="account.html#orders">My orders</a></li><li><a href="order-status.html">Track order</a></li><li><a href="wishlist.html">Wishlist</a></li><li><a href="cart.html">Cart</a></li><li><a href="help.html#faq">FAQ</a></li></ul>
        </div>
        <div>
          <h3>Shop by</h3>
          <ul id="footCats"></ul>
        </div>
      </div>
      <div class="wrap foot-pay"><span>We accept</span><b>Cash on Delivery</b>${(CONFIG.payment?.online ? CONFIG.payment.methods : []).map((m) => `<b style="--mc:${m.color}">${esc(m.name)}</b>`).join('')}</div>
      <div class="wrap foot-bottom"><span>© ${new Date().getFullYear()} ${esc(CONFIG.siteName)}. All rights reserved.</span><a href="admin/">Admin</a></div>
    </footer>
    <button class="to-top" id="toTop" type="button" aria-label="উপরে যান">${icon('up', 22)}</button>
    ${helpPopHtml()}
    <div id="drawerMount">${drawerHtml()}</div>`;
  paintBrand();

  const cur = (k) => (page === k ? ' aria-current="page"' : '');
  $('#chromeBnav').innerHTML = `
    <nav class="bnav" aria-label="Main menu">
      <a href="index.html"${cur('home')}>${icon('home')}<span>Home</span></a>
      <button type="button" data-drawer-open>${icon('grid')}<span>Menu</span></button>
      <a class="bn-cart" href="cart.html"${cur('cart')} aria-label="Cart">
        <i>${icon('cart', 24)}<span class="count hide" id="bCartCount">0</span></i><span>Cart</span>
      </a>
      <button type="button" data-search-open aria-label="Search">${icon('search')}<span>Search</span></button>
      <a href="account.html" id="bAcct"${cur('account')}>${icon('user')}<span>Login</span></a>
    </nav>`;  mountBag({ catalog });
  renderNav(page);
  hydrate();
  setupSearch();
  setupOverlays();

  // হার্ট আর কার্টের বোতাম সব পাতায় একই কাজ করে
  document.addEventListener('click', (e) => {
    const w = e.target.closest('[data-wish]');
    if (w) {
      const on = toggleWish(w.dataset.wish);
      toast(on ? 'উইশলিস্টে রাখা হয়েছে' : 'উইশলিস্ট থেকে সরানো হয়েছে');
      return;
    }
    const st = e.target.closest('.qty-step button');
    if (st) {
      const id = st.dataset.inc || st.dataset.dec;
      const cur = qtyOf(id);
      setQty(id, st.dataset.inc ? cur + 1 : cur - 1);
      return;
    }
    if (e.target.closest('[data-lang-toggle]')) return setLang(getLang() === 'bn' ? 'en' : 'bn');
    const lg = e.target.closest('[data-lang-pick]');
    if (lg) return setLang(lg.dataset.langPick);
    const a = e.target.closest('[data-add]');
    if (a) {
      if (addProduct(a.dataset.add)) flyToBag(a.closest('.card, article, li')?.querySelector('img') || a);
    }
  });

  window.addEventListener('kk:cart', paintCounts);
  window.addEventListener('kk:cart', syncCards);
  window.addEventListener('kk:cart', bump);
  window.addEventListener('kk:catalog', syncCards);
  window.addEventListener('kk:catalog', paintWc);
  paintFooterInfo();
  refreshMeta();
  window.addEventListener('kk:wish', paintCounts);
  window.addEventListener('storage', paintCounts);
  window.addEventListener('kk:catalog', () => {
    renderNav(page);
    $('#drawerMount').innerHTML = drawerHtml();
  });
  paintCounts();
  paintAccount();
  db.onUser(handleUser);
}

/* ---------- keep the customer's interest in their account too ---------- */
let tasteTimer = null;
addEventListener('kk:taste', () => {
  clearTimeout(tasteTimer);
  tasteTimer = setTimeout(() => {
    if (state.user) db.saveProfile(state.user.uid, { taste: reco.tasteData() }).catch(() => {});
  }, 5000);
});

/* ---------- সার্চ সাজেশন (সব পাতায়) ---------- */
function setupSearch() {
  const input = $('#search');
  const box = $('#suggest');
  const render = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) return box.classList.add('hide');
    const list = searchProducts(catalog.list, q).slice(0, 6);
    box.innerHTML = list.length
      ? list.map((p) => `<a role="option" href="${productUrl(p.id)}"><img src="${esc(p.image)}" alt="" width="44" height="44"><span>${esc(p.name)}</span><b>${money(p.price)}</b></a>`).join('')
      : '<p class="sg-empty">এই নামে কিছু পাওয়া যায়নি</p>';
    box.classList.remove('hide');
  };
  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(render, 100);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      box.classList.add('hide');
      document.body.classList.remove('search-open');
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.searchwrap')) box.classList.add('hide');
  });
  $('#searchForm').addEventListener('submit', (e) => {
    const q = input.value.trim();
    box.classList.add('hide');
    document.body.classList.remove('search-open');
    if (q) reco.trackSearch(searchProducts(catalog.list, q));
    if (document.body.dataset.page === 'home') return; // হোমে shop.js নিজে সামলায়
    e.preventDefault();
    location.href = 'index.html' + (q ? '?q=' + encodeURIComponent(q) : '') + '#shop';
  });
}

/* ---------- ড্রয়ার, সহায়তা, উপরে যান ---------- */
function setupOverlays() {
  const drawerOpen = (on) => {
    document.body.classList.toggle('drawer-open', on);
    if (on) $('#drawer').focus();
  };
  const help = (on) => {
    $('#helpPop').classList.toggle('hide', !on);
    $('#helpFab').setAttribute('aria-expanded', on);
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-search-close]')) {
      document.body.classList.remove('search-open');
      return;
    }
    if (e.target.closest('[data-search-open]')) {
      document.body.classList.add('search-open');
      setTimeout(() => $('#search').focus(), 30);
      return;
    }
    if (document.body.classList.contains('search-open') && !e.target.closest('.searchwrap') && !e.target.closest('[data-search-open]')) document.body.classList.remove('search-open');
    if (e.target.closest('#suggest a')) document.body.classList.remove('search-open');
    if (e.target.closest('[data-drawer-open]')) return drawerOpen(true);
    if (e.target.closest('[data-drawer-close]') || e.target.closest('#drawer a')) drawerOpen(false);
    if (e.target.closest('#helpFab')) return help($('#helpPop').classList.contains('hide'));
    if (e.target.closest('[data-help-close]') || (!e.target.closest('#helpPop') && !$('#helpPop').classList.contains('hide'))) help(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      drawerOpen(false);
      help(false);
    }
  });
  const top = $('#toTop');
  const onScroll = () => top.classList.toggle('show', scrollY > 700);
  addEventListener('scroll', onScroll, { passive: true });
  top.addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
}

export const refreshMarks = paintCounts;
export const refreshAccount = paintAccount;

/* ---------- smooth feel: image fade-in and instant page opening ---------- */
(function smooth() {
  const mark = (img) => {
    if (!(img instanceof HTMLImageElement) || img.complete || img.dataset.ld) return;
    img.dataset.ld = '1';
    img.classList.add('ld');
    const done = () => img.classList.remove('ld');
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    setTimeout(done, 6000);
  };
  const scan = (root) => (root.querySelectorAll ? root.querySelectorAll('img') : []).forEach(mark);
  scan(document);
  new MutationObserver((list) => {
    for (const m of list) m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.tagName === 'IMG') mark(n); else scan(n); } });
  }).observe(document.documentElement, { childList: true, subtree: true });

  /* start loading the next page as soon as a finger or mouse is on the link */
  const seen = new Set();
  const warm = (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.origin !== location.origin || !/\.html(\?|$)|\/$/.test(a.pathname + a.search) || seen.has(a.href)) return;
    seen.add(a.href);
    const l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = a.href;
    document.head.appendChild(l);
  };
  document.addEventListener('touchstart', warm, { passive: true });
  document.addEventListener('mouseover', warm, { passive: true });
})();

// The logo and icon chosen in Admin > Site content, wherever the shop shows its mark.
function paintBrand() {
  const st = db.cachedSettings();
  const own = db.safeImage(st.logo), icon = db.safeImage(st.favicon);
  const drawn = !st.siteName || [CONFIG.logoName, 'কেনাকাটা'].includes(st.siteName);
  const logo = own || (drawn ? CONFIG.logo : '');
  document.querySelectorAll('a.logo').forEach((a) => {
    a.dataset.plain ??= a.innerHTML;
    const name = esc(CONFIG.siteName);
    if (logo) {
      // A square-ish logo gets the name beside it. A wide one usually has the name drawn in it already.
      if (!own) { a.innerHTML = `<img class="logo-img" decoding="sync" src="${logo}" alt="${name}">`; return; }
      a.innerHTML = `<img class="logo-img" decoding="sync" src="${logo}" alt=""><span class="logo-text">${name}</span>`;
      const img = a.firstChild;
      const fit = () => { if (img.naturalWidth > img.naturalHeight * 2) { img.alt = CONFIG.siteName; img.nextSibling?.remove(); } };
      if (img.complete && img.naturalWidth) fit(); else img.onload = fit;
    } else {
      a.innerHTML = a.dataset.plain;
      const text = a.querySelector('span');
      if (text) text.textContent = CONFIG.siteName;
      const mark = a.querySelector('.logo-mark');
      if (icon && mark) mark.outerHTML = `<img class="logo-mark" src="${icon}" alt="" width="42" height="42">`;
    }
  });
}
addEventListener('kk:settings', paintBrand);
