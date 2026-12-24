// Star ratings on product cards and the product page, from approved reviews.
import * as db from './db.js?v=20261224201622';
let map = null;
let raf = 0;
const html = (r) => `<span class="stars" title="${r.avg.toFixed(1)} out of 5"><i style="--p:${Math.round((r.avg / 5) * 100)}%" aria-hidden="true">★★★★★</i><b>${r.avg.toFixed(1)}</b><small>(${r.n})</small></span>`;
function paint() {
  raf = 0;
  if (!map) return;
  document.querySelectorAll('.card-body > .stars').forEach((e) => e.remove());
  document.querySelectorAll('.card-meta[data-r]').forEach((m) => {
    const x = map[m.dataset.r];
    if (x && !m.querySelector('.stars')) m.innerHTML = html(x);
  });
  const t = document.querySelector('.pd-info h1');
  if (t && !document.querySelector('.pd-info .stars')) {
    const id = new URLSearchParams(location.search).get('id');
    if (map[id]) t.insertAdjacentHTML('afterend', html(map[id]));
  }
}
const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
export async function refreshRatings() {
  try { map = await db.getRatings(); sessionStorage.setItem('kk_ratings', JSON.stringify(map)); } catch { /* ignore */ }
  queue();
}
try { map = JSON.parse(sessionStorage.getItem('kk_ratings') || 'null'); } catch { map = null; }
new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
refreshRatings();
