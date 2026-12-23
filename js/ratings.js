// Star ratings on product cards and the product page, from approved reviews.
import * as db from './db.js?v=20261223062141';
let map = null;
let raf = 0;
const html = (r) => `<span class="stars" title="${r.avg.toFixed(1)} out of 5"><i style="--p:${Math.round((r.avg / 5) * 100)}%" aria-hidden="true">★★★★★</i><b>${r.avg.toFixed(1)}</b><small>(${r.n})</small></span>`;
function paint() {
  raf = 0;
  if (!map) return;
  document.querySelectorAll('.card').forEach((c) => {
    if (c.querySelector('.stars')) return;
    const id = c.querySelector('.card-act') && c.querySelector('.card-act').dataset.act;
    const h = c.querySelector('h3');
    if (id && map[id] && h) h.insertAdjacentHTML('afterend', html(map[id]));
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
  document.querySelectorAll('.stars').forEach((e) => e.remove());
  queue();
}
try { map = JSON.parse(sessionStorage.getItem('kk_ratings') || 'null'); } catch { map = null; }
new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
refreshRatings();
