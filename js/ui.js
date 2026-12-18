// দোকান আর অ্যাকাউন্ট পাতা দুই জায়গায় একই পণ্যের কার্ড
import { esc, num, money, BADGES } from './util.js';

export const ICONS = { 'গ্যাজেট': '🎧', 'পোশাক': '👕', 'ঘর ও রান্না': '🍳', 'সৌন্দর্য': '💄' };

export const CART_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21 7H6"/></svg>';

export const HEART_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 5.6a5.2 5.2 0 0 0-7.4 0L12 7l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21.8l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z"/></svg>';

export const inStock = (p) => Number(p.stock) > 0;
export const hasOffer = (p) => Number(p.oldPrice) > Number(p.price);
export const discountPct = (p) => (hasOffer(p) ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0);

// href দিলে ছবির ক্লিকে অন্য পাতায় যায় (অ্যাকাউন্ট পাতায়), না দিলে বিবরণের ডায়ালগ খোলে
export function cardHtml(p, wished = false, href = '') {
  const ok = inStock(p);
  const media = `
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
        ${BADGES[p.badge] ? `<span class="tagb ${esc(p.badge)}">${BADGES[p.badge]}</span>` : ''}
        ${hasOffer(p) && ok ? `<span class="off">−${num(discountPct(p))}%</span>` : ''}
        ${ok ? '' : '<span class="soldmark">স্টক শেষ</span>'}`;
  return `
    <article class="card ${ok ? '' : 'soldout'}">
      <div class="media-box">
        ${
          href
            ? `<a class="media" href="${esc(href)}" aria-label="${esc(p.name)} দেখুন">${media}</a>`
            : `<button class="media" type="button" data-open="${esc(p.id)}" aria-label="${esc(p.name)} বিস্তারিত দেখুন">${media}</button>`
        }
        <button class="heart" type="button" data-wish="${esc(p.id)}" aria-pressed="${wished}" aria-label="${wished ? 'উইশলিস্ট থেকে সরান' : 'উইশলিস্টে রাখুন'}">${HEART_SVG}</button>
      </div>
      <div class="card-body">
        <h3>${esc(p.name)}</h3>
        ${ok && Number(p.stock) <= 5 ? `<span class="low">মাত্র ${num(p.stock)}টি বাকি</span>` : ''}
        <div class="price"><strong>${money(p.price)}</strong>${hasOffer(p) ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
        <button class="fab" type="button" data-add="${esc(p.id)}" aria-label="${esc(p.name)} কার্টে রাখুন" ${ok ? '' : 'disabled'}>${CART_SVG}</button>
      </div>
    </article>`;
}
