import { CONFIG } from './config.js?v=20261224174306';
import * as db from './db.js?v=20261224174306';
import { $, $$, esc, num, bn, money, debounce } from './util.js?v=20261224174306';
import { mountChrome, hydrate, hideBoot, catalog, refreshCatalog, isWished, refreshMarks } from './common.js?v=20261224174306';
import { cardHtml, hasOffer, inStock, discountPct, productUrl } from './ui.js?v=20261224174306';
import { searchProducts, matchesQuery } from './search.js?v=20261224174306';
import * as reco from './reco.js?v=20261224174306';
import { icon, catIcon } from './icons.js?v=20261224174306';

mountChrome({ page: 'home' });
hydrate();

const PAGE = 12;
let products = catalog.list;
let category = 'সব';
let query = '';
// with some history the shop opens with "For you", a first visit opens with the newest
const DEFAULT_SORT = reco.hasTaste() ? 'rec' : 'new';
let sort = DEFAULT_SORT;
let minP = null;
let maxP = null;
let onlyStock = false;
let onlyOffer = false;
let visible = PAGE;

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Order and pictures come from Admin > Categories.
const categories = () => {
  const order = db.cachedSettings().categories || [];
  const rank = (c) => (order.includes(c) ? order.indexOf(c) : order.length);
  return [...new Set(products.map((p) => p.category).filter(Boolean))].sort((a, b) => rank(a) - rank(b));
};

/* ---------- ঠিকানার সাথে ফিল্টার মেলানো (রিফ্রেশ দিলেও একই জায়গায় থাকে) ---------- */
function syncUrl() {
  const q = new URLSearchParams();
  if (category !== 'সব') q.set('cat', category);
  if (query) q.set('q', query);
  if (sort !== DEFAULT_SORT) q.set('sort', sort);
  if (minP !== null) q.set('min', minP);
  if (maxP !== null) q.set('max', maxP);
  if (onlyStock) q.set('stock', '1');
  if (onlyOffer) q.set('offer', '1');
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
}
function readUrl() {
  const q = new URLSearchParams(location.search);
  category = q.get('cat') || 'সব';
  query = q.get('q') || '';
  sort = ['rec', 'new', 'low', 'high', 'off'].includes(q.get('sort')) ? q.get('sort') : DEFAULT_SORT;
  minP = q.get('min') !== null && q.get('min') !== '' ? Number(q.get('min')) : null;
  maxP = q.get('max') !== null && q.get('max') !== '' ? Number(q.get('max')) : null;
  onlyStock = q.get('stock') === '1';
  onlyOffer = q.get('offer') === '1';
  $('#search').value = query;
  $('#sort option[value=rec]').hidden = !reco.hasTaste() && sort !== 'rec';
  $('#sort').value = sort;
  $('#minP').value = minP ?? '';
  $('#maxP').value = maxP ?? '';
  $('#onlyStock').checked = onlyStock;
  $('#onlyOffer').checked = onlyOffer;
}

/* ---------- ক্যাটাগরি ---------- */
const catPhoto = (c) => (db.cachedSettings().catImages || {})[c] || products.find((x) => x.category === c && x.image)?.image;

function renderCats() {
  const cats = categories();
  if (category !== 'সব' && !cats.includes(category) && products.length) category = 'সব';
  $('#catRow').innerHTML = cats
    .map((c) => {
      const img = catPhoto(c);
      return `<button class="cat-item" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">
        <span class="cat-ico">${img ? `<img src="${esc(img)}" alt="" loading="lazy" width="96" height="96">` : catIcon(c, 34)}</span>
        <span class="cat-name">${esc(c)}</span><span class="cat-n">${num(products.filter((p) => p.category === c).length)}টি পণ্য</span></button>`;
    })
    .join('');
  $('#catSection').classList.toggle('hide', cats.length === 0);
  $('#chips').innerHTML = ['সব', ...cats]
    .map((c) => `<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${esc(c)}</button>`)
    .join('');
}

function setCategory(c, scroll = true) {
  category = c;
  if (c !== 'সব') reco.trackCategory(c);
  visible = PAGE;
  syncUrl();
  renderCats();
  renderGrid();
  if (scroll) $('#shop').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
}

/* ---------- তালিকা ---------- */
const SORTS = {
  new: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  off: (a, b) => discountPct(b) - discountPct(a)
};

function filtered() {
  const q = query.trim().toLowerCase();
  const list = products
    .filter(
      (p) =>
        (category === 'সব' || p.category === category) &&
        matchesQuery(p, q) &&
        (minP === null || p.price >= minP) &&
        (maxP === null || p.price <= maxP) &&
        (!onlyStock || inStock(p)) &&
        (!onlyOffer || hasOffer(p))
    );
  if (SORTS[sort] && !(q && sort === DEFAULT_SORT)) return list.sort(SORTS[sort]);
  // default order: best match while searching, otherwise what this customer likes
  if (q) return searchProducts(list, q);
  const at = (p) => (order.has(p.id) ? order.get(p.id) : -1);
  return list.sort((a, b) => at(a) - at(b));
}
// worked out once per visit, so the list does not jump around while someone is shopping
let order = new Map();
const rankAll = () => (order = new Map(reco.rank(products).map((p, i) => [p.id, i])));

function renderForYou() {
  const list = reco.hasTaste() ? reco.rank(products.filter(inStock)).slice(0, 4) : [];
  $('#forYou').classList.toggle('hide', list.length < 2);
  $('#forYouGrid').innerHTML = list.map((p) => cardHtml(p, isWished(p.id))).join('');
}

const skeleton = (n = 8) =>
  Array.from({ length: n }, () => '<div class="card skel" aria-hidden="true"><div class="sk-img"></div><div class="sk-line"></div><div class="sk-line short"></div></div>').join('');

const activeFilters = () => category !== 'সব' || query || minP !== null || maxP !== null || onlyStock || onlyOffer;

function renderGrid() {
  const list = filtered();
  $('#shopCount').textContent = products.length ? `${num(list.length)}টি পণ্য` : '';
  $('#shopTitle').textContent = category === 'সব' ? (query ? `"${query}" খুঁজে পাওয়া গেছে` : 'সব পণ্য') : category;
  $('#resetF').classList.toggle('hide', !activeFilters());
  $$('#presets button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.range === `${minP ?? ''}-${maxP ?? ''}`));
  if (!list.length) {
    if (query && products.length) {
      const asked = query;
      clearTimeout(window.__miss);
      window.__miss = setTimeout(() => { if (asked === query) import('./db.js?v=20261224174306').then((d) => d.logMiss(asked)); }, 2500);
    }
    $('#grid').innerHTML = products.length
      ? `<div class="empty-state"><div class="empty-ico">${icon('search', 38)}</div><p><strong>কিছু পাওয়া যায়নি</strong></p><p class="meta">ফিল্টার বদলে বা অন্য নাম লিখে খুঁজুন।</p><button class="btn ghost small" type="button" id="resetF2">সব ফিল্টার মুছুন</button></div>`
      : `<div class="empty-state"><div class="empty-ico">${icon('bag', 38)}</div><p><strong>এখনো কোনো পণ্য নেই</strong></p><p class="meta">অ্যাডমিন থেকে পণ্য যোগ করুন।</p></div>`;
    $('#moreBtn').classList.add('hide');
    return;
  }
  $('#grid').innerHTML = list.slice(0, visible).map((p) => cardHtml(p, isWished(p.id))).join('');
  const rest = list.length - visible;
  $('#moreBtn').classList.toggle('hide', rest <= 0);
  $('#moreBtn').textContent = `আরও দেখুন (আর ${num(Math.max(rest, 0))}টি)`;
}

/* ---------- আজকের ডিল ---------- */
const dealProducts = () =>
  products
    .filter((p) => inStock(p) && hasOffer(p))
    .sort((a, b) => discountPct(b) - discountPct(a))
    .slice(0, 3);

function renderDeals() {
  const list = dealProducts();
  $('#deals').classList.toggle('hide', !list.length);
  $('#dealList').innerHTML = list
    .map(
      (p) => `
      <article class="deal">
        <a class="deal-img" href="${productUrl(p.id)}" aria-label="${esc(p.name)} দেখুন">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" width="160" height="160">
          <span class="off">−${num(discountPct(p))}%</span>
        </a>
        <div>
          <h3><a href="${productUrl(p.id)}">${esc(p.name)}</a></h3>
          <div class="price"><strong>${money(p.price)}</strong><s>${money(p.oldPrice)}</s></div>
          <button class="btn small" type="button" data-add="${esc(p.id)}">${icon('cart', 17)} কার্টে রাখুন</button>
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

/* ---------- সম্প্রতি দেখা ---------- */
function renderRecent() {
  let ids = [];
  try {
    ids = JSON.parse(localStorage.getItem('kk_recent') || '[]');
  } catch {
    /* ignore */
  }
  const list = ids.map((id) => catalog.byId(id)).filter(Boolean).slice(0, 5);
  $('#recentSec').classList.toggle('hide', !list.length);
  $('#recentGrid').innerHTML = list.map((p) => cardHtml(p, isWished(p.id))).join('');
}

/* ---------- ব্যানার: নিজে নিজে ঘোরে ---------- */
// Banners saved in Admin > Site content replace the built-in slides.
let bannerKey = '';
function applyBanners() {
  const list = (db.cachedSettings().banners || []).filter((b) => b && (b.image || b.title));
  const key = JSON.stringify(list);
  if (!list.length || key === bannerKey) return false;
  bannerKey = key;
  const link = (u) => (/^(https?:\/\/|[\w-]+\.html)/i.test(u || '') ? u : 'index.html#shop');
  $('#track').innerHTML = list.map((b, i) => `<article class="slide s${(i % 4) + 1}${b.image && !b.title ? ' pic' : ''}">${b.title || b.text ? `<div class="slide-txt"><h2>${esc(b.title || '')}</h2><p>${esc(b.text || '')}</p><a class="btn light" href="${esc(link(b.link))}">${esc(b.button || 'দেখুন')}</a></div>` : ''}${b.image ? `<div class="slide-art"><a href="${esc(link(b.link))}"><img src="${esc(b.image)}" alt="${esc(b.title || 'অফার')}"></a></div>` : ''}</article>`).join('');
  return true;
}
function initSlider() {
  applyBanners();
  const box = $('#heroBox');
  const track = $('#track');
  const slides = () => $$('.slide', track);
  const dots = $('#dots');
  const paintDots = () => (dots.innerHTML = slides().map((_, i) => `<button type="button" aria-label="অফার ${num(i + 1)}"><i></i></button>`).join(''));
  paintDots();
  let idx = 0;
  let timer = null;
  const DELAY = 5000;
  const width = () => track.clientWidth;
  const mark = () => $$('button', dots).forEach((b, i) => b.setAttribute('aria-current', i === idx));
  const go = (i, smooth = true) => {
    idx = (i + slides().length) % slides().length;
    track.scrollTo({ left: idx * width(), behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
    mark();
    box.style.setProperty('--tick', '0');
    box.classList.remove('run');
    void box.offsetWidth;
    if (timer) box.classList.add('run');
  };
  const stop = () => {
    clearInterval(timer);
    timer = null;
    box.classList.remove('run');
  };
  const play = () => {
    if (reduceMotion() || timer) return;
    box.classList.add('run');
    timer = setInterval(() => go(idx + 1), DELAY);
  };
  track.addEventListener(
    'scroll',
    debounce(() => {
      const i = Math.round(track.scrollLeft / width());
      if (i !== idx) {
        idx = i;
        mark();
      }
    }, 80),
    { passive: true }
  );
  dots.addEventListener('click', (e) => {
    const i = $$('button', dots).indexOf(e.target.closest('button'));
    if (i >= 0) {
      stop();
      go(i);
      play();
    }
  });
  $('#prevSlide').addEventListener('click', () => { stop(); go(idx - 1); play(); });
  $('#nextSlide').addEventListener('click', () => { stop(); go(idx + 1); play(); });
  box.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && stop());
  box.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && play());
  box.addEventListener('touchstart', stop, { passive: true });
  box.addEventListener('touchend', () => setTimeout(play, 4000), { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  addEventListener('resize', debounce(() => go(idx, false), 150));
  mark();
  play();
  addEventListener('kk:settings', () => {
    if (!applyBanners()) return;
    idx = 0;
    paintDots();
    go(0, false);
    renderCats();
  });
}

/* ---------- নোটিশ: একটু পরপর বদলায় ---------- */
function initNotice() {
  const list = (CONFIG.notices || []).filter(Boolean);
  const el = $('#noticeText');
  if (!list.length) return el.closest('.notice').classList.add('hide');
  let i = 0;
  const show = () => {
    el.classList.remove('in');
    void el.offsetWidth;
    el.textContent = list[i % list.length];
    el.classList.add('in');
    i++;
  };
  show();
  if (list.length > 1 && !reduceMotion()) setInterval(show, 4500);
}

/* ---------- ইভেন্ট ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-cat]');
  if (t && !t.closest('#drawerMount .drawer a') ) {
    e.preventDefault();
    setCategory(t.dataset.cat);
    return;
  }
  if (t) {
    e.preventDefault();
    document.body.classList.remove('drawer-open');
    setCategory(t.dataset.cat);
    return;
  }
  if (e.target.closest('[data-goto-deals]')) {
    e.preventDefault();
    $('#deals').scrollIntoView({ behavior: 'smooth' });
  }
  if (e.target.id === 'resetF' || e.target.id === 'resetF2') resetFilters();
  const pr = e.target.closest('#presets button');
  if (pr) {
    const [a, b] = pr.dataset.range.split('-');
    const same = pr.getAttribute('aria-pressed') === 'true';
    minP = same || a === '' ? null : Number(a);
    maxP = same || b === '' ? null : Number(b);
    if (same) { minP = null; maxP = null; }
    $('#minP').value = minP ?? '';
    $('#maxP').value = maxP ?? '';
    visible = PAGE;
    syncUrl();
    renderGrid();
  }
});

function resetFilters() {
  category = 'সব';
  query = '';
  sort = DEFAULT_SORT;
  minP = maxP = null;
  onlyStock = onlyOffer = false;
  visible = PAGE;
  readUrl();
  syncUrl();
  renderCats();
  renderGrid();
}

$('#moreBtn').addEventListener('click', () => {
  visible += PAGE;
  renderGrid();
});
$('#search').addEventListener(
  'input',
  debounce((e) => {
    query = e.target.value;
    visible = PAGE;
    syncUrl();
    renderGrid();
  }, 150)
);
$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  query = $('#search').value;
  syncUrl();
  renderGrid();
  $('#suggest').classList.add('hide');
  $('#shop').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
});
$('#sort').addEventListener('change', (e) => { sort = e.target.value; visible = PAGE; syncUrl(); renderGrid(); });
const n0 = (v) => (v === '' || isNaN(Number(v)) ? null : Number(v));
$('#minP').addEventListener('input', debounce((e) => { minP = n0(e.target.value); visible = PAGE; syncUrl(); renderGrid(); }, 250));
$('#maxP').addEventListener('input', debounce((e) => { maxP = n0(e.target.value); visible = PAGE; syncUrl(); renderGrid(); }, 250));
$('#onlyStock').addEventListener('change', (e) => { onlyStock = e.target.checked; visible = PAGE; syncUrl(); renderGrid(); });
$('#onlyOffer').addEventListener('change', (e) => { onlyOffer = e.target.checked; visible = PAGE; syncUrl(); renderGrid(); });
$('#filterToggle').addEventListener('click', (e) => {
  const open = $('#filters').classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', open);
});

/* ---------- শুরু ---------- */
const sameList = (a, b) => JSON.stringify(a.map((p) => [p.id, p.price, p.stock, p.image, p.name])) === JSON.stringify(b.map((p) => [p.id, p.price, p.stock, p.image, p.name]));

function paintAll() {
  products = catalog.list;
  rankAll();
  renderForYou();
  renderCats();
  renderDeals();
  renderGrid();
  renderRecent();
  refreshMarks();
}

async function init() {
  document.title = CONFIG.siteName + ' | ' + CONFIG.tagline;
  initSlider();
  initNotice();
  tick();
  setInterval(tick, 1000);
  readUrl();
  paintAll();
  hideBoot();
  if (location.hash === '#shop') setTimeout(() => $('#shop').scrollIntoView(), 60);

  const first = catalog.list;
  try {
    const fresh = await refreshCatalog();
    if (!sameList(first, fresh)) paintAll();
  } catch (err) {
    console.error(err);
  }
}

init();
