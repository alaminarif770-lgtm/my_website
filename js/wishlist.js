import { CONFIG } from './config.js?v=20261224163623';
import { $, num } from './util.js?v=20261224163623';
import { mountChrome, hydrate, hideBoot, catalog, refreshCatalog, getWish, isWished, toggleWish } from './common.js?v=20261224163623';
import { cardHtml } from './ui.js?v=20261224163623';
import { icon } from './icons.js?v=20261224163623';

mountChrome({ page: 'wishlist' });
document.title = 'উইশলিস্ট | ' + CONFIG.siteName;

function render() {
  const list = getWish().map(catalog.byId).filter(Boolean);
  $('#wishMain').innerHTML = `
    <div class="cp-head">
      <h1>উইশলিস্ট ${list.length ? `<span class="cp-count">(${num(list.length)}টি পণ্য)</span>` : ''}</h1>
      ${list.length ? `<button class="btn ghost small" id="clearWish" type="button">${icon('trash', 17)} সব মুছুন</button>` : ''}
    </div>
    ${
      list.length
        ? `<div class="grid">${list.map((p) => cardHtml(p, isWished(p.id))).join('')}</div>`
        : `<div class="empty-state"><div class="empty-ico">${icon('heart', 38)}</div><p><strong>উইশলিস্ট ফাঁকা</strong></p><p class="meta">পণ্যের ছবির ওপরের হার্টে চাপলে এখানে জমা হবে।</p><a class="btn" href="index.html#shop">পণ্য দেখুন</a></div>`
    }`;
  hydrate();
}

document.addEventListener('click', (e) => {
  if (e.target.closest('#clearWish')) getWish().forEach((id) => toggleWish(id));
});
window.addEventListener('kk:wish', () => setTimeout(render, 0));
render();
hideBoot();
refreshCatalog().then(render).catch(() => {});
