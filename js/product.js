import { CONFIG } from './config.js';
import { $, $$, esc, num, money, toast } from './util.js';
import { mountChrome, hydrate, hideBoot, catalog, refreshCatalog, isWished, addProduct, refreshMarks } from './common.js';
import { cardHtml, hasOffer, inStock, discountPct, productUrl } from './ui.js';
import { icon } from './icons.js';

mountChrome({ page: 'product' });

const id = new URLSearchParams(location.search).get('id');
let qty = 1;
let current = null;

function pushRecent(pid) {
  try {
    const cur = JSON.parse(localStorage.getItem('kk_recent') || '[]');
    localStorage.setItem('kk_recent', JSON.stringify([pid, ...cur.filter((x) => x !== pid)].slice(0, 8)));
  } catch {
    /* ignore */
  }
}

const stockInfo = (p) =>
  !inStock(p) ? ['out', 'স্টক শেষ'] : Number(p.stock) <= 5 ? ['low', `মাত্র ${num(p.stock)}টি বাকি`] : ['ok', 'স্টকে আছে'];

function notFound() {
  document.title = 'পণ্য পাওয়া যায়নি | ' + CONFIG.siteName;
  $('#pd').innerHTML = `<div class="empty-state"><div class="empty-ico">${icon('search', 38)}</div><p><strong>এই পণ্যটি পাওয়া যায়নি</strong></p><p class="meta">হয়তো সরানো হয়েছে। অন্য পণ্য দেখুন।</p><a class="btn" href="index.html#shop">সব পণ্য দেখুন</a></div>`;
  $('#pdBar').innerHTML = '';
}

function specsHtml(p) {
  const rows = Object.entries(p.specs || {});
  const base = [['ক্যাটাগরি', p.category || '—'], ['পণ্যের কোড', String(p.id).toUpperCase()], ['স্টক', inStock(p) ? `${num(p.stock)}টি আছে` : 'শেষ']];
  return `<table class="specs"><tbody>${[...rows, ...base].map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
}

function render(p) {
  current = p;
  const [sc, st] = stockInfo(p);
  const ok = inStock(p);
  const gallery = Array.isArray(p.images) && p.images.length ? p.images : [p.image];
  document.title = `${p.name} | ${CONFIG.siteName}`;
  const rel = catalog.list.filter((x) => x.id !== p.id && x.category === p.category).slice(0, 4);
  const more = rel.length < 4 ? catalog.list.filter((x) => x.id !== p.id && x.category !== p.category).slice(0, 4 - rel.length) : [];
  const save = hasOffer(p) ? p.oldPrice - p.price : 0;

  $('#pd').innerHTML = `
    <nav class="crumbs" aria-label="পথ"><a href="index.html">হোম</a>${icon('right', 14)}${p.category ? `<a href="index.html?cat=${encodeURIComponent(p.category)}#shop">${esc(p.category)}</a>${icon('right', 14)}` : ''}<span aria-current="page">${esc(p.name)}</span></nav>
    <div class="pd-top">
      <div class="pd-gallery">
        <div class="pd-main media-box">
          <button class="pd-zoom" type="button" id="zoomBtn" aria-label="ছবি বড় করুন"><img id="mainImg" src="${esc(gallery[0])}" alt="${esc(p.name)}" width="720" height="720" decoding="async"></button>
          ${hasOffer(p) && ok ? `<span class="off">−${num(discountPct(p))}%</span>` : ''}
          ${ok ? '' : '<span class="soldmark">স্টক শেষ</span>'}
        </div>
        ${gallery.length > 1 ? `<div class="pd-thumbs">${gallery.map((g, i) => `<button type="button" data-thumb="${esc(g)}" aria-pressed="${i === 0}" aria-label="ছবি ${num(i + 1)}"><img src="${esc(g)}" alt="" width="72" height="72" loading="lazy"></button>`).join('')}</div>` : ''}
      </div>

      <div class="pd-info">
        <span class="card-cat">${esc(p.category || '')}</span>
        <h1>${esc(p.name)}</h1>
        <div class="pd-price"><strong>${money(p.price)}</strong>${hasOffer(p) ? `<s>${money(p.oldPrice)}</s><span class="save">${money(save)} সাশ্রয়</span>` : ''}</div>
        <div class="pd-meta"><span class="stockpill ${sc}">${st}</span><span class="meta">পণ্যের কোড: ${esc(String(p.id).toUpperCase())}</span></div>
        ${p.description ? `<p class="pd-short">${esc(p.description)}</p>` : ''}

        <div class="pd-buy">
          <div class="qty lg" role="group" aria-label="পরিমাণ">
            <button type="button" id="qDec" aria-label="কমান" ${ok ? '' : 'disabled'}>${icon('minus', 18)}</button>
            <output id="qVal" aria-live="polite">${num(qty)}</output>
            <button type="button" id="qInc" aria-label="বাড়ান" ${ok ? '' : 'disabled'}>${icon('plus', 18)}</button>
          </div>
          <button class="btn" id="pAdd" type="button" ${ok ? '' : 'disabled'}>${icon('cart', 20)} ${ok ? 'কার্টে রাখুন' : 'স্টক শেষ'}</button>
          <button class="btn buy" id="pBuy" type="button" ${ok ? '' : 'disabled'}>${icon('zap', 20)} এখনই কিনুন</button>
        </div>
        <div class="pd-tools">
          <button class="tool" type="button" data-wish="${esc(p.id)}" aria-pressed="${isWished(p.id)}">${icon('heart', 19)}<span>উইশলিস্ট</span></button>
          <button class="tool" type="button" id="shareBtn">${icon('share', 19)}<span>শেয়ার</span></button>
        </div>

        <ul class="pd-perks">
          <li>${icon('cash', 22)}<span><strong>ক্যাশ অন ডেলিভারি</strong>হাতে পেয়ে টাকা দিন</span></li>
          <li>${icon('truck', 22)}<span><strong>ডেলিভারি চার্জ</strong>ঢাকার ভেতরে ${money(CONFIG.delivery.dhaka)}, বাইরে ${money(CONFIG.delivery.outside)}</span></li>
          <li>${icon('repeat', 22)}<span><strong>বদলের সুযোগ</strong>সাইজ বা মডেল না মিললে বদলে দেব</span></li>
        </ul>
      </div>
    </div>

    <section class="pd-tabs" aria-label="বিস্তারিত">
      <div class="tabs2" role="tablist">
        <button type="button" role="tab" data-tab="desc" aria-selected="true">বিবরণ</button>
        <button type="button" role="tab" data-tab="spec" aria-selected="false">তথ্য</button>
        <button type="button" role="tab" data-tab="ship" aria-selected="false">ডেলিভারি ও বদল</button>
      </div>
      <div class="pd-panel" id="panel-desc"><p>${esc(p.description || 'এই পণ্যের বিস্তারিত শীঘ্রই যোগ হবে।')}</p></div>
      <div class="pd-panel hide" id="panel-spec">${specsHtml(p)}</div>
      <div class="pd-panel hide" id="panel-ship">
        <ul class="plain-list">
          <li>অর্ডার কনফার্ম হলে ঢাকার ভেতরে সাধারণত ১–২ দিনে, ঢাকার বাইরে ৩–৫ দিনে পৌঁছায়।</li>
          <li>ডেলিভারি চার্জ: ঢাকার ভেতরে ${money(CONFIG.delivery.dhaka)}, ঢাকার বাইরে ${money(CONFIG.delivery.outside)}।</li>
          <li>পেমেন্ট: ক্যাশ অন ডেলিভারি। জিনিস হাতে পেয়ে, দেখে টাকা দিন।</li>
          <li>সাইজ বা মডেল না মিললে ডেলিভারির পর ৭ দিনের মধ্যে জানালে বদলে দেওয়া হবে।</li>
        </ul>
      </div>
    </section>

    ${rel.length || more.length ? `<section class="sec" aria-labelledby="relT"><div class="sec-head"><h2 id="relT">এগুলোও দেখতে পারেন</h2></div><div class="grid">${[...rel, ...more].map((x) => cardHtml(x, isWished(x.id))).join('')}</div></section>` : ''}
    <dialog class="lightbox" id="lightbox" aria-label="ছবি"><button class="iconbtn plain lb-x" type="button" data-lb-close aria-label="বন্ধ করুন">${icon('x', 24)}</button><img id="lbImg" alt="${esc(p.name)}"></dialog>`;

  $('#pdBar').innerHTML = `<div class="pd-bar"><div><span class="meta">মূল্য</span><strong>${money(p.price)}</strong></div><button class="btn" id="barAdd" type="button" ${ok ? '' : 'disabled'}>${icon('cart', 20)} কার্টে রাখুন</button></div>`;

  // JSON-LD (সার্চ ইঞ্জিনের জন্য)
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
}

const addQty = () => addProduct(current.id, qty);

document.addEventListener('click', async (e) => {
  if (!current) return;
  const t = e.target.closest('button');
  if (!t) return;
  if (t.id === 'qInc') {
    qty = Math.min(qty + 1, Math.max(1, Number(current.stock) || 1));
    $('#qVal').textContent = num(qty);
  } else if (t.id === 'qDec') {
    qty = Math.max(1, qty - 1);
    $('#qVal').textContent = num(qty);
  } else if (t.id === 'pAdd' || t.id === 'barAdd') {
    addQty();
  } else if (t.id === 'pBuy') {
    if (addProduct(current.id, qty)) location.href = 'cart.html';
  } else if (t.id === 'shareBtn') {
    const data = { title: current.name, text: current.name + ' - ' + money(current.price), url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(location.href);
        toast('লিংক কপি হয়েছে');
      }
    } catch {
      /* বাতিল করলে কিছু নয় */
    }
  } else if (t.dataset.thumb) {
    $('#mainImg').src = t.dataset.thumb;
    $$('[data-thumb]').forEach((b) => b.setAttribute('aria-pressed', b === t));
  } else if (t.dataset.tab) {
    $$('.pd-tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', b === t));
    ['desc', 'spec', 'ship'].forEach((k) => $('#panel-' + k).classList.toggle('hide', k !== t.dataset.tab));
  } else if (t.id === 'zoomBtn') {
    $('#lbImg').src = $('#mainImg').src;
    $('#lightbox').showModal();
  } else if (t.hasAttribute('data-lb-close')) {
    $('#lightbox').close();
  }
});
document.addEventListener('click', (e) => {
  if (e.target.id === 'lightbox') e.target.close();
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
      pushRecent(np.id);
    }
  } catch (err) {
    console.error(err);
    if (!p) notFound();
  }
}
init();
