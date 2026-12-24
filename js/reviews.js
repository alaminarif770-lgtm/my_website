import { $, esc, num, money } from './util.js?v=20261224163623';
import { mountChrome, hideBoot, catalog, refreshCatalog } from './common.js?v=20261224163623';
import * as db from './db.js?v=20261224163623';

mountChrome({ page: 'product' });
const id = new URLSearchParams(location.search).get('id');
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

async function run() {
  await refreshCatalog();
  const p = (catalog.list || []).find((x) => x.id === id);
  const list = id ? await db.getReviews(id) : [];
  const avg = list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => [n, list.filter((r) => r.rating === n).length]);
  $('#rvPage').innerHTML = `<nav class="crumbs"><a href="index.html">Home</a> › ${p ? `<a href="product.html?id=${encodeURIComponent(p.id)}">${esc(p.name)}</a> › ` : ''}Reviews</nav>
    <section class="rv-sum"><div class="rv-big"><b>${list.length ? avg.toFixed(1) : '-'}</b><span class="rv-stars">${stars(Math.round(avg))}</span><small>${num(list.length)} review${list.length === 1 ? '' : 's'}</small></div>
    <div class="rv-dist">${dist.map(([n, c]) => `<div><span>${n} ★</span><i><u style="width:${list.length ? Math.round((c / list.length) * 100) : 0}%"></u></i><span>${c}</span></div>`).join('')}</div></section>
    ${p ? `<a class="rv-prod" href="product.html?id=${encodeURIComponent(p.id)}"><img src="${esc(p.image)}" alt="" width="56" height="56"><span>${esc(p.name)}<br><strong>${money(p.price)}</strong></span></a>` : ''}
    <section class="reviews">${list.length ? list.map((r) => `<article class="rv"><div class="rv-top"><b>${esc(r.name || 'Customer')}</b><span class="rv-stars">${stars(r.rating)}</span></div><p>${esc(r.text)}</p>${(r.images || []).length ? `<div class="rv-imgs">${r.images.map((s) => `<img src="${esc(s)}" alt="Customer photo" loading="lazy">`).join('')}</div>` : ''}${r.reply ? `<p class="rv-reply"><b>Shop reply:</b> ${esc(r.reply)}</p>` : ''}</article>`).join('') : '<p class="meta">No reviews yet.</p>'}</section>`;
  hideBoot();
}
run();
document.addEventListener('click', (e) => {
  const im = e.target.closest('.rv-imgs img');
  if (!im) return;
  const o = document.createElement('div');
  o.className = 'rv-zoom';
  o.innerHTML = `<img src="${esc(im.src)}" alt="">`;
  o.addEventListener('click', () => o.remove());
  document.body.appendChild(o);
});
