import * as db from './db.js?v=20261224190025';
import { CONFIG } from './config.js?v=20261224190025';
import { $, $$, esc, num, money, toast } from './util.js?v=20261224190025';
import { mountChrome, hydrate, hideBoot, catalog, refreshCatalog, isWished, addProduct, refreshMarks, flyToBag } from './common.js?v=20261224190025';
import { cardHtml, hasOffer, inStock, discountPct, wcHtml } from './ui.js?v=20261224190025';
import * as reco from './reco.js?v=20261224190025';
import { icon } from './icons.js?v=20261224190025';

mountChrome({ page: 'product' });

const REVIEW_RULE = 'Only customers who have received this product can write a review.';
const savedReviews = (pid) => { try { return JSON.parse(sessionStorage.getItem('kk_rv_' + pid) || 'null'); } catch { return null; } };
function reviewsBody(p, list) {
  if (!list) return '<div class="sec-head"><h2>Customer reviews</h2></div><p class="meta">Loading reviews…</p>';
  const avg = list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0;
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const one = list[0];
  const imgs = (r) => (r.images || []).length ? `<div class="rv-imgs">${r.images.map((s) => `<img src="${esc(s)}" alt="Photo from ${esc(r.name || 'a customer')}" loading="lazy">`).join('')}</div>` : '';
  return `<div class="sec-head"><h2>Customer reviews${list.length ? ` <span class="meta">${avg.toFixed(1)} ★ · ${num(list.length)}</span>` : ''}</h2></div>
    ${one ? `<article class="rv"><div class="rv-top"><b>${esc(one.name || 'Customer')}</b><span class="rv-stars" aria-label="${one.rating} out of 5">${stars(one.rating)}</span></div><p>${esc(one.text)}</p>${imgs(one)}${one.reply ? `<p class="rv-reply"><b>Shop reply:</b> ${esc(one.reply)}</p>` : ''}</article>` : '<p class="meta">No reviews yet. Be the first to share how you like it.</p>'}
    ${list.length > 1 ? `<a class="btn ghost small" href="reviews.html?id=${encodeURIComponent(p.id)}">See all ${num(list.length)} reviews</a>` : ''}
    `;
}
async function loadReviews(p) {
  const sec = $('#reviews');
  if (!sec) return;
  const paint = (list) => { sec.innerHTML = reviewsBody(p, list) + `<div id="rvGate" class="rv-form"><p class="meta">${REVIEW_RULE}</p></div>`; };
  const saved = savedReviews(p.id);
  paint(saved);
  const list = await db.getReviews(p.id);
  if (!sec.isConnected) return; // the product was drawn again meanwhile
  try { sessionStorage.setItem('kk_rv_' + p.id, JSON.stringify(list.slice(0, 1).concat(list.slice(1).map((r) => ({ rating: r.rating }))))); } catch { /* full */ }
  if (JSON.stringify(list[0]) !== JSON.stringify(saved?.[0]) || list.length !== saved?.length) paint(list);
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const gate = $('#rvGate');
  const say = (t) => { gate.innerHTML = `<p class="meta">${t}</p>`; };
  db.onUser(async (u) => {
    if (!u) return;
    let mine = [];
    try { mine = await db.getMyOrders(u.uid); } catch { /* ignore */ }
    const o = mine.find((x) => x.status === 'delivered' && (x.items || []).some((i) => i.id === p.id));
    if (!o) return;
    gate.innerHTML = `<details><summary class="btn ghost small">Write a review</summary><form id="rvForm"><label class="field"><span>Your name</span><input name="name" maxlength="60" required value="${esc(u.name || (o.name || ''))}"></label>
      <label class="field"><span>Rating</span><select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${stars(n)}</option>`).join('')}</select></label>
      <label class="field"><span>Your review</span><textarea name="text" maxlength="800" required rows="3"></textarea></label>
      <label class="field"><span>Photos (optional, up to 2)</span><input type="file" name="photos" accept="image/*" multiple></label>
      <p class="meta">Reviews appear after the shop checks them.</p><button class="btn" type="submit">Send review</button></form></details>`;
    $('#rvForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try {
        const files = [...e.target.photos.files].slice(0, 2);
        const { shrinkImage } = await import('./util.js?v=20261224190025');
        const images = [];
        for (const file of files) images.push(await shrinkToSize(file));
        delete f.photos;
        await db.addReview({ productId: p.id, uid: u.uid, orderId: o.orderId, ...f, images }); say('Thank you! Your review will show after the shop checks it.'); }
      catch { say('You have already reviewed this product, or the review could not be sent.'); }
    });
  });
}

const id = new URLSearchParams(location.search).get('id');
let qty = 1;
let current = null;
let gallery = [];
let gi = 0;

function pushRecent(pid) {
  reco.track('view', catalog.byId(pid));
  db.bumpStat(pid, 'v');
  try {
    const cur = JSON.parse(localStorage.getItem('kk_recent') || '[]');
    localStorage.setItem('kk_recent', JSON.stringify([pid, ...cur.filter((x) => x !== pid)].slice(0, 8)));
  } catch {
    /* ignore */
  }
}


function notFound() {
  document.title = 'Product not found | ' + CONFIG.siteName;
  $('#pd').innerHTML = `<div class="empty-state"><div class="empty-ico">${icon('search', 38)}</div><p><strong>This product was not found</strong></p><p class="meta">It may have been removed. Browse other products.</p><a class="btn" href="index.html#shop">View all products</a></div>`;
  const bar = $('#pdBar');
  if (bar) bar.innerHTML = '';
}

function specsHtml(p) {
  const rows = Object.entries(p.specs || {});
  const base = [['Category', p.category || '—'], ['Product code', String(p.id).toUpperCase()]];
  return `<table class="specs"><tbody>${[...rows, ...base].map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
}

function render(p) {
  current = p;
  const ok = inStock(p);
  gallery = Array.isArray(p.images) && p.images.length ? p.images : [p.image];
  gi = 0;
  document.title = p.seoTitle || `${p.name} | ${CONFIG.siteName}`;
  const video = /^https:\/\/\S+\.(mp4|webm)$/i.test(p.video || '') ? p.video : '';
  const rel = reco.similar(p, catalog.list, 4);
  const save = hasOffer(p) ? p.oldPrice - p.price : 0;

  $('#pd').innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a>${icon('right', 14)}${p.category ? `<a href="index.html?cat=${encodeURIComponent(p.category)}#shop">${esc(p.category)}</a>${icon('right', 14)}` : ''}<span aria-current="page">${esc(p.name)}</span></nav>
    <div class="pd-top">
      <div class="pd-gallery">
        <div class="pd-rail">
          <button class="pd-up" type="button" data-slide="-1" aria-label="Previous picture">${icon('down', 16)}</button>
          <div class="pd-thumbs">${gallery.map((g, i) => `<button type="button" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="Image ${num(i + 1)}"><img src="${esc(g)}" alt="" width="72" height="72" loading="lazy"></button>`).join('')}${video ? `<button type="button" class="pd-vbtn" data-video aria-pressed="false" aria-label="Play video"><i aria-hidden="true">▶</i>Video</button>` : ''}</div>
          <button class="pd-down" type="button" data-slide="1" aria-label="Next picture">${icon('down', 16)}</button>
        </div>
        <div class="pd-main media-box" id="pdMain">
          <div class="pd-track" id="pdTrack" tabindex="0" aria-label="Product pictures, swipe left or right">${gallery.map((g, i) => `<button class="pd-slide" type="button" data-zoom="${i}" aria-label="Open picture ${num(i + 1)} full screen"><img src="${esc(g)}" alt="${esc(p.name)}" decoding="async" draggable="false" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></button>`).join('')}</div>
          ${gallery.length > 1 ? `<button class="pd-arrow prev" type="button" data-slide="-1" aria-label="Previous picture">${icon('left', 20)}</button><button class="pd-arrow next" type="button" data-slide="1" aria-label="Next picture">${icon('right', 20)}</button>` : ''}
          ${video ? `<video class="pd-video" id="pdVideo" data-src="${esc(video)}" controls playsinline hidden></video>` : ''}
          ${hasOffer(p) && ok ? `<span class="off">−${num(discountPct(p))}%</span>` : ''}
          ${ok ? '' : '<span class="soldmark">Out of stock</span>'}
          <span class="zoom-hint">${icon('search', 15)} Click to zoom</span>
          ${gallery.length > 1 ? `<span class="gdots" id="gdots">${gallery.map((_, i) => `<i ${i === 0 ? 'class="on"' : ''}></i>`).join('')}</span>` : ''}
        </div>
      </div>

      <div class="pd-info">
        <h1>${esc(p.name)}</h1>
        <div class="pd-price"><strong>${money(p.price)}</strong>${hasOffer(p) ? `<s>${money(p.oldPrice)}</s><span class="save">${num(discountPct(p))} % Saved</span>` : ''}</div>
        ${save ? `<p class="pd-saving">You save ${money(save)} on this item</p>` : ''}
        <div class="pd-meta">${wcHtml(p.id, true)}<span class="meta">Product code: ${esc(String(p.id).toUpperCase())}</span></div>
        ${p.description ? `<p class="pd-short">${esc(p.description)}</p>` : ''}

        ${optHtml('Color', p.colors)}${optHtml('Size', p.sizes)}
        <div class="pd-buy">
          <div class="qty lg" role="group" aria-label="Quantity">
            <button type="button" id="qDec" aria-label="Decrease" ${ok ? '' : 'disabled'}>${icon('minus', 18)}</button>
            <output id="qVal" aria-live="polite">${num(qty)}</output>
            <button type="button" id="qInc" aria-label="Increase" ${ok ? '' : 'disabled'}>${icon('plus', 18)}</button>
          </div>
          <button class="btn" id="pAdd" type="button" ${ok ? '' : 'disabled'}>${icon('cart', 20)} ${ok ? 'Add to Cart' : 'Out of stock'}</button>
        </div>
        <button class="btn buy order-now" id="pBuy" type="button" ${ok ? '' : 'disabled'}>Order Now</button>
        <div class="pd-tools">
          <button class="tool" type="button" data-wish="${esc(p.id)}" aria-pressed="${isWished(p.id)}"><span class="wl-ico">${icon('heart', 19)}</span><span class="wl-off">Add to wishlist</span><span class="wl-on">Saved to wishlist</span></button>
          <button class="tool" type="button" id="shareBtn">${icon('share', 19)}<span>Share</span></button>
        </div>
      </div>
    </div>

    <section class="pd-acc" aria-label="Details">
      <details open>
        <summary>${icon('package', 20)}<span>Product details</span>${icon('down', 20)}</summary>
        <div class="pd-panel"><p>${esc(p.description || 'More details will be added soon.')}</p>${specsHtml(p)}</div>
      </details>
      <details>
        <summary>${icon('truck', 20)}<span>Delivery &amp; return</span>${icon('down', 20)}</summary>
        <div class="pd-panel">
          <ul class="plain-list">
            ${(db.cachedSettings().deliveryInfo || '').trim() ? db.cachedSettings().deliveryInfo.split('\n').filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join('') : `<li>After confirmation, orders usually arrive in 1–2 days inside Dhaka and 3–5 days outside Dhaka.</li>
            <li>Delivery charge: inside Dhaka ${money(CONFIG.delivery.dhaka)}, outside Dhaka ${money(CONFIG.delivery.outside)}.</li>
            <li>Payment: Cash on Delivery. Pay after you receive and check the item.</li>
            <li>If the size or model does not fit, tell us within 7 days of delivery and we will exchange it.</li>`}
          </ul>
        </div>
      </details>
    </section>

    <section class="sec reviews" id="reviews"></section>

    ${rel.length ? `<section class="sec" aria-labelledby="relT"><div class="sec-head"><h2 id="relT">You may also like</h2></div><div class="grid">${rel.map((x) => cardHtml(x, isWished(x.id))).join('')}</div></section>` : ''}

    <div class="viewer" id="viewer" hidden role="dialog" aria-modal="true" aria-label="Image viewer">
      <div class="vw-top">
        <span class="vw-count" id="vwCount">1 / 1</span>
        <span class="vw-tools">
          <button type="button" data-vw="out" aria-label="Zoom out">${icon('minus', 22)}</button>
          <button type="button" data-vw="in" aria-label="Zoom in">${icon('plus', 22)}</button>
          <button type="button" data-vw="close" aria-label="Close">${icon('x', 22)}</button>
        </span>
      </div>
      <div class="vw-stage" id="vwStage"><img id="vwImg" alt="${esc(p.name)}" draggable="false"></div>
      <button class="vw-nav prev" type="button" data-vw="prev" aria-label="Previous image">${icon('left', 26)}</button>
      <button class="vw-nav next" type="button" data-vw="next" aria-label="Next image">${icon('right', 26)}</button>
      <div class="vw-thumbs">${gallery.length > 1 ? gallery.map((g, i) => `<button type="button" data-vw="pick" data-i="${i}" aria-label="Image ${num(i + 1)}"><img src="${esc(g)}" alt="" loading="lazy"></button>`).join('') : ''}</div>
    </div>`;

  const bar = $('#pdBar');
  if (bar) bar.innerHTML = '';
  loadReviews(p);

  let ld = $('#ld');
  if (!ld) {
    ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.id = 'ld';
    document.head.appendChild(ld);
  }
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    image: gallery,
    description: p.description || p.name,
    category: p.category,
    offers: { '@type': 'Offer', priceCurrency: 'BDT', price: p.price, availability: ok ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' }
  });
  hydrate();
  refreshMarks();
  bindSwipe();
}

function showVideo(on) {
  const v = $('#pdVideo');
  if (!v) return;
  if (on) {
    if (!v.src) v.src = v.dataset.src;
    v.play().catch(() => {});
    $$('[data-thumb]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  } else v.pause();
  v.hidden = !on;
  $('[data-video]')?.setAttribute('aria-pressed', String(on));
}

function show(i) {
  showVideo(false);
  gi = (i + gallery.length) % gallery.length;
  const tr = $('#pdTrack');
  if (tr) tr.scrollTo({ left: tr.clientWidth * gi, behavior: 'smooth' });
  $$('[data-thumb]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.thumb) === gi));
  $$('#gdots i').forEach((d, k) => d.classList.toggle('on', k === gi));
}

/* ---- native swipe: the track scrolls, we only follow it ---- */
function bindSwipe() {
  const tr = $('#pdTrack');
  if (!tr || gallery.length < 2) return;
  let tm;
  tr.addEventListener('scroll', () => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      const i = Math.round(tr.scrollLeft / tr.clientWidth);
      if (i === gi) return;
      gi = i;
      $$('[data-thumb]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.thumb) === gi));
      $$('#gdots i').forEach((d, k) => d.classList.toggle('on', k === gi));
    }, 60);
  });
  tr.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') show(gi + 1);
    if (e.key === 'ArrowLeft') show(gi - 1);
  });
}

/* ---- full screen viewer: zoom, drag, swipe left/right to change, swipe up/down to close ---- */
const vw = { scale: 1, x: 0, y: 0 };
function vwApply() {
  $('#vwImg').style.transform = `translate(${vw.x}px, ${vw.y}px) scale(${vw.scale})`;
  $('#viewer').classList.toggle('zoomed', vw.scale > 1);
}
function vwShow(i) {
  gi = (i + gallery.length) % gallery.length;
  $('#vwImg').src = gallery[gi];
  $('#vwCount').textContent = `${num(gi + 1)} / ${num(gallery.length)}`;
  $('#viewer').classList.toggle('single', gallery.length < 2);
  $$('.vw-thumbs button').forEach((b) => b.setAttribute('aria-current', String(Number(b.dataset.i) === gi)));
  vw.scale = 1;
  vw.x = vw.y = 0;
  vwApply();
}
function vwOpen() {
  history.pushState({ vw: 1 }, '');
  $('#viewer').hidden = false;
  document.body.classList.add('vw-open');
  vwShow(gi);
}
// the phone's Back button closes the full screen picture first, it does not leave the product
function vwClose() {
  if (history.state && history.state.vw) history.back();
  else vwHide();
}
function vwHide() {
  $('#viewer').hidden = true;
  document.body.classList.remove('vw-open');
  show(gi);
}
window.addEventListener('popstate', () => {
  if (!$('#viewer').hidden) vwHide();
});
function vwZoom(d) {
  vw.scale = Math.min(4, Math.max(1, +(vw.scale + d).toFixed(2)));
  if (vw.scale === 1) vw.x = vw.y = 0;
  vwApply();
}
let drag = null;
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#vwStage')) return;
  drag = { x: e.clientX, y: e.clientY, ox: vw.x, oy: vw.y, t: Date.now() };
});
document.addEventListener('pointermove', (e) => {
  if (!drag || vw.scale === 1) return;
  vw.x = drag.ox + (e.clientX - drag.x);
  vw.y = drag.oy + (e.clientY - drag.y);
  vwApply();
});
document.addEventListener('pointerup', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  const fast = Date.now() - drag.t < 600;
  drag = null;
  if (vw.scale > 1) return;
  if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) && fast) vwClose();
  else if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) vwShow(gi + (dx < 0 ? 1 : -1));
});
document.addEventListener('dblclick', (e) => {
  if (e.target.closest('#vwStage')) {
    vw.scale = vw.scale > 1 ? 1 : 2.2;
    if (vw.scale === 1) vw.x = vw.y = 0;
    vwApply();
  }
});
document.addEventListener('wheel', (e) => {
  if (e.target.closest('#vwStage')) {
    e.preventDefault();
    vwZoom(e.deltaY < 0 ? 0.3 : -0.3);
  }
}, { passive: false });
document.addEventListener('keydown', (e) => {
  if ($('#viewer')?.hidden !== false) return;
  if (e.key === 'Escape') vwClose();
  else if (e.key === 'ArrowRight') vwShow(gi + 1);
  else if (e.key === 'ArrowLeft') vwShow(gi - 1);
  else if (e.key === '+') vwZoom(0.4);
  else if (e.key === '-') vwZoom(-0.4);
});

// The chosen colour and size as one label. null means the customer has not picked yet.
function chosen() {
  const picks = [];
  for (const g of $$('.pd-opt')) {
    const on = g.querySelector('[aria-pressed="true"]');
    if (!on) { toast(`Please choose a ${g.dataset.kind.toLowerCase()}`); g.scrollIntoView({ block: 'center' }); return null; }
    picks.push(on.dataset.opt);
  }
  return picks.join(' / ');
}
const optHtml = (kind, list) => ((list || []).length ? `<div class="pd-opt" data-kind="${kind}"><b>${kind}</b>${list.map((o) => `<button type="button" data-opt="${esc(o)}" aria-pressed="${list.length === 1}">${esc(o)}</button>`).join('')}</div>` : '');

const addQty = () => {
  const v = chosen();
  if (v !== null && addProduct(current.id, qty, v)) flyToBag($('#pdTrack img'));
};

document.addEventListener('click', async (e) => {
  if (!current) return;
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.vw) {
    const a = t.dataset.vw;
    if (a === 'close') vwClose();
    else if (a === 'pick') vwShow(Number(t.dataset.i));
    else if (a === 'in') vwZoom(0.5);
    else if (a === 'out') vwZoom(-0.5);
    else if (a === 'next') vwShow(gi + 1);
    else if (a === 'prev') vwShow(gi - 1);
  } else if (t.id === 'qInc') {
    qty = Math.min(qty + 1, Math.max(1, Number(current.stock) || 1));
    $('#qVal').textContent = num(qty);
  } else if (t.id === 'qDec') {
    qty = Math.max(1, qty - 1);
    $('#qVal').textContent = num(qty);
  } else if (t.dataset.opt !== undefined) {
    t.parentElement.querySelectorAll('[data-opt]').forEach((b) => b.setAttribute('aria-pressed', b === t));
  } else if (t.id === 'pAdd') {
    addQty();
  } else if (t.id === 'pBuy') {
    const v = chosen();
    if (v !== null && addProduct(current.id, qty, v)) location.href = 'cart.html';
  } else if (t.id === 'shareBtn') {
    const data = { title: current.name, text: current.name + ' - ' + money(current.price), url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(location.href);
        toast('Link copied');
      }
    } catch {
      /* cancelled */
    }
  } else if (t.hasAttribute('data-video')) {
    showVideo(true);
  } else if (t.dataset.thumb !== undefined && t.hasAttribute('data-thumb')) {
    show(Number(t.dataset.thumb));
  } else if (t.dataset.slide) {
    show(gi + Number(t.dataset.slide));
  } else if (t.dataset.zoom !== undefined) {
    gi = Number(t.dataset.zoom);
    vwOpen();
  }
});

async function init() {
  const p = catalog.byId(id);
  if (p) {
    render(p);
    pushRecent(p.id);
  }
  hideBoot();
  try {
    const fresh = await refreshCatalog();
    const np = fresh.find((x) => x.id === id);
    if (!np) return notFound();
    if (!p || JSON.stringify([p.price, p.stock, p.name, p.image, p.description]) !== JSON.stringify([np.price, np.stock, np.name, np.image, np.description])) {
      render(np);
      if (!p) pushRecent(np.id);
    }
  } catch (err) {
    console.error(err);
    if (!p) notFound();
  }
}
init();
