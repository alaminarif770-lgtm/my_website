// সব পাতায় একই: হেডার, ফুটার, নিচের মোবাইল মেনু, লগইন অবস্থা, উইশলিস্ট, কার্টে রাখা
import { CONFIG } from './config.js';
import * as db from './db.js';
import { $, $$, esc, num, bn, toast, initials } from './util.js';
import { loadCart, cartCount, addToCart } from './cart.js';
import { inStock, HEART_SVG } from './ui.js';
import { fallbackArt } from './catalog.js';

export const state = { user: null, profile: {}, resolved: false };

// আগের বার কে লগইন ছিল সেটা মনে রাখি, যাতে রিফ্রেশে "লগআউট" ঝলক না দেখায়। আসল অবস্থা Firebase জানালে বদলে যায়।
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
    if (u) localStorage.setItem(HINT, JSON.stringify({ user: u, profile: { name: profile.name || '', photo: profile.photo || '' } }));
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
export const catalog = { list: [], byId: (id) => catalog.list.find((p) => p.id === id) };

const ic = (d) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  bag: ic('<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  cart: ic('<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21 7H6"/>'),
  user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'),
  home: ic('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  grid: ic('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  heart: HEART_SVG.replace('width="20" height="20"', 'width="22" height="22"')
};

export const LOGO_MARK = `<svg class="logo-mark" viewBox="0 0 48 48" width="42" height="42" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a64ef"/><stop offset="1" stop-color="#0f36a8"/></linearGradient></defs><rect width="48" height="48" rx="13" fill="url(#lg)"/><path d="M14 19h20l-1.7 19.2a2 2 0 0 1-2 1.8H17.7a2 2 0 0 1-2-1.8L14 19Z" fill="#fff"/><path d="M19 19v-2.5a5 5 0 0 1 10 0V19" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M19.5 28.5c1.8 3.4 7.2 3.4 9 0" fill="none" stroke="#ffb400" stroke-width="3" stroke-linecap="round"/></svg>`;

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
  if (state.user) db.saveProfile(state.user.uid, { wishlist: next }).catch(() => {});
  return on;
}

/* ---------- কার্টে রাখা ---------- */
export function addProduct(id) {
  const p = catalog.byId(id);
  if (!p || !inStock(p)) return false;
  addToCart(p);
  toast('কার্টে রাখা হয়েছে');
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
    // নামটা সঙ্গে সঙ্গে দেখাই, প্রোফাইল পরে আসে
    state.user = u;
    paintAccount();
    try {
      state.profile = await db.getProfile(u.uid);
    } catch {
      state.profile = state.profile || {};
    }
    saveHint(u, state.profile);
    // এই ডিভাইসের উইশলিস্ট আর অ্যাকাউন্টের উইশলিস্ট মিলিয়ে নিই
    const remote = Array.isArray(state.profile.wishlist) ? state.profile.wishlist : [];
    const merged = [...new Set([...remote, ...getWish()])];
    setWish(merged);
    if (merged.length !== remote.length) db.saveProfile(u.uid, { wishlist: merged }).catch(() => {});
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
}

/* ---------- হেডারের অংশ ---------- */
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

function paintAccount() {
  const btn = $('#acctBtn');
  const bAcct = $('#bAcct');
  if (!btn) return;
  const u = state.user;
  const name = (state.profile.name || u?.name || '').trim();
  const photo = state.profile.photo || u?.photo || '';
  if (u) {
    const av = photo ? `<img class="avatar" src="${esc(photo)}" alt="">` : `<span class="avatar">${esc(initials(name || u.email))}</span>`;
    btn.innerHTML = `${av}<span class="lbl">${esc(name.split(' ')[0] || 'অ্যাকাউন্ট')}</span>`;
    btn.setAttribute('aria-label', 'আমার অ্যাকাউন্ট');
  } else {
    btn.innerHTML = `${ICON.user}<span class="lbl">লগইন</span>`;
    btn.setAttribute('aria-label', 'লগইন বা নতুন অ্যাকাউন্ট');
  }
  if (bAcct) bAcct.lastChild.textContent = u ? 'আমার' : 'লগইন';
}

/* ---------- পাতার কাঠামো বসানো ---------- */
export function mountChrome({ shop = false, page = '' } = {}) {
  $('#chromeTop').innerHTML = `
    ${db.isDemo ? '<p class="demo-flag">ডেমো মোড: পণ্য, অ্যাকাউন্ট আর অর্ডার শুধু আপনার এই ব্রাউজারে থাকছে।</p>' : ''}
    <header class="hdr">
      <div class="wrap hdr-row">
        <a class="logo" href="index.html">${LOGO_MARK}<span class="logo-text">${esc(CONFIG.siteName)}</span></a>
        <div class="searchwrap">
          <form class="searchbar" id="searchForm" role="search">
            <label class="sr" for="search">পণ্য খুঁজুন</label>
            <input id="search" type="search" placeholder="গ্যাজেট, পোশাক, যা খুঁজছেন লিখুন…" autocomplete="off" aria-controls="suggest">
            <button type="submit">খুঁজুন</button>
          </form>
          <div class="suggest hide" id="suggest" role="listbox" aria-label="সার্চ সাজেশন"></div>
        </div>
        <div class="hdr-actions">
          <a class="iconbtn" href="account.html#wishlist" aria-label="উইশলিস্ট">${ICON.heart}<span class="count hide" id="wishCount">০</span></a>
          <a class="iconbtn acct" id="acctBtn" href="account.html"></a>
          <button class="cartbtn" id="openCart" type="button" aria-label="কার্ট খুলুন">${ICON.cart}<span class="lbl">কার্ট</span><span class="count hide" id="cartCount">০</span></button>
        </div>
      </div>
      ${shop ? '<nav class="navbar" aria-label="ক্যাটাগরি"><div class="wrap" id="navCats"></div></nav>' : ''}
    </header>`;

  $('#chromeFoot').innerHTML = `
    <footer class="foot">
      <div class="wrap foot-grid">
        <div>
          <h3>${esc(CONFIG.siteName)}</h3>
          <p>পছন্দের জিনিস অর্ডার করুন, ঘরে বসে হাতে পেয়ে টাকা দিন।</p>
        </div>
        <div>
          <h3>অর্ডার করবেন যেভাবে</h3>
          <ul><li>পণ্য বেছে কার্টে রাখুন</li><li>নাম, নম্বর আর ঠিকানা দিন</li><li>আমরা ফোনে কনফার্ম করে পাঠাব</li></ul>
        </div>
        <div>
          <h3>সহায়তা</h3>
          ${CONFIG.hotline ? `<p>হটলাইন: <a href="tel:${esc(CONFIG.hotline)}">${esc(bn(CONFIG.hotline))}</a></p>` : ''}
          <p>সাইজ বা মডেল না মিললে বদলে দেওয়া হবে।</p>
          <p><a href="account.html#orders">আমার অর্ডার</a></p>
        </div>
      </div>
      <div class="wrap foot-bottom">${esc(CONFIG.siteName)} · <a href="admin.html">অ্যাডমিন</a></div>
    </footer>`;

  const cur = (k) => (page === k ? ' aria-current="page"' : '');
  $('#chromeBnav').innerHTML = `
    <nav class="bnav" aria-label="মেনু">
      <a href="index.html" data-nav="home"${cur('home')}>${ICON.home}হোম</a>
      <a href="index.html#catSection" data-nav="cats">${ICON.grid}ক্যাটাগরি</a>
      <a href="account.html#wishlist"${cur('wishlist')}>${ICON.heart}উইশলিস্ট<span class="count hide" id="bWishCount">০</span></a>
      <a href="index.html#cart" data-nav="cart">${ICON.cart}কার্ট<span class="count hide" id="bCartCount">০</span></a>
      <a href="account.html" id="bAcct"${cur('account')}>${ICON.user}<span>লগইন</span></a>
    </nav>`;

  if (!shop) {
    // দোকানের বাইরের পাতা: খোঁজা আর কার্ট দোকানের পাতায় নিয়ে যায়
    $('#searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('#search').value.trim();
      location.href = 'index.html' + (q ? '?q=' + encodeURIComponent(q) : '');
    });
    $('#openCart').addEventListener('click', () => (location.href = 'index.html#cart'));
  }

  // হার্ট আর কার্টের বোতাম সব পাতায় একই কাজ করে
  document.addEventListener('click', (e) => {
    const w = e.target.closest('[data-wish]');
    if (w) {
      const on = toggleWish(w.dataset.wish);
      toast(on ? 'উইশলিস্টে রাখা হয়েছে' : 'উইশলিস্ট থেকে সরানো হয়েছে');
      return;
    }
    const a = e.target.closest('[data-add]');
    if (a) addProduct(a.dataset.add);
  });

  window.addEventListener('kk:cart', paintCounts);
  window.addEventListener('kk:wish', paintCounts);
  window.addEventListener('storage', paintCounts);
  paintCounts();
  paintAccount();
  db.onUser(handleUser);
}

export const refreshMarks = paintCounts;
export const refreshAccount = paintAccount;
