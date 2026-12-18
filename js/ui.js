// দোকান, উইশলিস্ট, অ্যাকাউন্ট সব পাতায় একই পণ্যের কার্ড
import { esc, num, money, BADGES } from './util.js';
import { icon } from './icons.js';

export const productUrl = (id) => 'product.html?id=' + encodeURIComponent(id);
export const inStock = (p) => Number(p.stock) > 0;
export const hasOffer = (p) => Number(p.oldPrice) > Number(p.price);
export const discountPct = (p) => (hasOffer(p) ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0);

export function cardHtml(p, wished = false) {
  const ok = inStock(p);
  const href = productUrl(p.id);
  return `
    <article class="card ${ok ? '' : 'soldout'}">
      <div class="media-box">
        <a class="media" href="${href}" aria-label="${esc(p.name)} দেখুন" tabindex="-1">
          <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" decoding="async" width="320" height="320">
          ${BADGES[p.badge] ? `<span class="tagb ${esc(p.badge)}">${BADGES[p.badge]}</span>` : ''}
          ${hasOffer(p) && ok ? `<span class="off">−${num(discountPct(p))}%</span>` : ''}
          ${ok ? '' : '<span class="soldmark">স্টক শেষ</span>'}
        </a>
        <button class="heart" type="button" data-wish="${esc(p.id)}" aria-pressed="${wished}" aria-label="${wished ? 'উইশলিস্ট থেকে সরান' : 'উইশলিস্টে রাখুন'}">${icon('heart', 19)}</button>
      </div>
      <div class="card-body">
        <span class="card-cat">${esc(p.category || '')}</span>
        <h3><a href="${href}">${esc(p.name)}</a></h3>
        <div class="price"><strong>${money(p.price)}</strong>${hasOffer(p) ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
        ${ok && Number(p.stock) <= 5 ? `<span class="low">মাত্র ${num(p.stock)}টি বাকি</span>` : ''}
        <button class="btn card-add" type="button" data-add="${esc(p.id)}" ${ok ? '' : 'disabled'}>${icon('cart', 18)}<span>${ok ? 'কার্টে রাখুন' : 'স্টক শেষ'}</span></button>
      </div>
    </article>`;
}
