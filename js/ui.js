// দোকান, উইশলিস্ট, অ্যাকাউন্ট সব পাতায় একই পণ্যের কার্ড
import { esc, num, money, BADGES } from './util.js?v=20261224192249';
import { icon } from './icons.js?v=20261224192249';
import { qtyOf } from './cart.js?v=20261224192249';
import { CONFIG } from './config.js?v=20261224192249';

export const productUrl = (id) => 'product.html?id=' + encodeURIComponent(id);
// No stock tracking: every listed product can be ordered
// A product is sold out only when the admin turned on stock tracking for it and the count reached zero.
export const inStock = (p) => !(p && p.trackStock && Number(p.stock) <= 0);
export const hasOptions = (p) => Boolean(p && ((p.colors || []).length || (p.sizes || []).length));
export const hasOffer = (p) => Number(p.oldPrice) > Number(p.price);
export const discountPct = (p) => (hasOffer(p) ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0);

// The action area of a card: "Add to Cart", or a − 1 + stepper once the item is in the cart
export function actHtml(p, qty = 0) {
  const id = esc(p.id);
  if (!inStock(p)) return `<button class="btn card-add" type="button" disabled><span>Out of stock</span></button>`;
  if (hasOptions(p)) return `<a class="btn card-add" href="${productUrl(p.id)}">${icon('cart', 18)}<span>Choose options</span></a>`;
  if (qty > 0)
    return `<div class="qty-step" role="group" aria-label="Quantity"><button type="button" data-dec="${id}" aria-label="Decrease">${icon('minus', 18)}</button><span>${num(qty)}</span><button type="button" data-inc="${id}" aria-label="Increase" >${icon('plus', 18)}</button></div>`;
  return `<button class="btn card-add" type="button" data-add="${id}">${icon('cart', 18)}<span>Add to Cart</span></button>`;
}

export const wcShown = () => {
  try {
    return JSON.parse(localStorage.getItem('kk_settings') || '{}').showWishCount !== false;
  } catch {
    return true;
  }
};
export const wcOf = (id) => {
  try {
    return Number(JSON.parse(localStorage.getItem('kk_wc') || '{}')[id]) || 0;
  } catch {
    return 0;
  }
};
export const wcHtml = (id, long = false) => {
  const n = wcOf(id);
  const on = wcShown() && n > 0;
  const text = long ? `${n} ${n === 1 ? 'person has' : 'people have'} saved this to their wishlist` : `${n} saved`;
  return `<span class="wc ${long ? 'long' : ''}" data-wc="${esc(id)}" data-long="${long ? 1 : 0}" ${on ? '' : 'hidden'}>${icon('heart', long ? 15 : 12)}<b>${text}</b></span>`;
};

export function cardHtml(p, wished = false) {
  const ok = inStock(p);
  const href = productUrl(p.id);
  const heartBtn = `<button class="heart" type="button" data-wish="${esc(p.id)}" aria-pressed="${wished}" aria-label="${wished ? 'Remove from wishlist' : 'Add to wishlist'}">${icon('heart', 17)}</button>`;
  return `
    <article class="card ${ok ? '' : 'soldout'}">
      <div class="media-box">
        <a class="media" href="${href}" aria-label="${esc(p.name)}" tabindex="-1">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" decoding="async" width="320" height="320">
          ${BADGES[p.badge] ? `<span class="tagb ${esc(p.badge)}">${BADGES[p.badge]}</span>` : ''}
          ${hasOffer(p) && ok ? `<span class="off">−${num(discountPct(p))}%</span>` : ''}
          ${ok ? '' : '<span class="soldmark">Out of stock</span>'}
        </a>
        ${CONFIG.heartBelow ? '' : heartBtn}
      </div>
      <div class="card-body">
        <h3><a href="${href}">${esc(p.name)}</a></h3>
        <div class="card-meta" data-r="${esc(p.id)}">${ok && p.trackStock && Number(p.stock) <= (Number(p.lowStock) || 5) ? `<span class="meta-low">Only ${num(p.stock)} left</span>` : '<span class="meta-cod">Cash on delivery</span>'}</div>
        <div class="price"><strong>${money(p.price)}</strong>${hasOffer(p) ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
        ${CONFIG.heartBelow ? `<div class="card-row">${heartBtn}<div class="card-act" data-act="${esc(p.id)}" data-q="${qtyOf(p.id)}">${actHtml(p, qtyOf(p.id))}</div></div>` : `<div class="card-act" data-act="${esc(p.id)}" data-q="${qtyOf(p.id)}">${actHtml(p, qtyOf(p.id))}</div>`}
      </div>
    </article>`;
}
