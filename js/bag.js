// Floating bag (item count + running total) and the slide-in "Shopping Cart" panel.
import * as db from './db.js?v=20261224213325';
import { $, $$, esc, num, money, toast } from './util.js?v=20261224213325';
import { loadCart, splitKey, cartCount, setQty, getCouponCode, setCouponCode, evalCoupon, addToCart } from './cart.js?v=20261224213325';
import { icon } from './icons.js?v=20261224213325';
import { productUrl, inStock } from './ui.js?v=20261224213325';

let catalog = null;
let coupons = [];
let couponsLoaded = false;

const lines = () =>
  Object.entries(loadCart())
    .map(([id, qty]) => { const [pid, v] = splitKey(id); return { id, v, qty, p: catalog.byId(pid) }; })
    .filter((l) => l.p);
const subtotal = () => lines().reduce((s, l) => s + l.qty * Number(l.p.price), 0);

export function bagHtml() {
  return `
    <button class="bag-fab" id="bagFab" type="button" data-bag-open aria-label="Open shopping cart">
      <span class="bf-top">${icon('bag', 22)}<b id="bfCount">0 Items</b></span>
      <span class="bf-total" id="bfTotal">Tk 0</span>
    </button>
    <div class="cs-back" data-cs-close hidden id="csBack"></div>
    <aside class="cart-sheet" id="cartSheet" hidden role="dialog" aria-modal="true" aria-labelledby="csTitle" tabindex="-1">
      <header class="cs-head">
        <span class="cs-ic">${icon('bag', 22)}</span>
        <div><h2 id="csTitle">Shopping Cart</h2><p id="csCount">0 items</p></div>
        <button class="cs-close" type="button" data-cs-close>Close ${icon('right', 16)}</button>
      </header>
      <div class="cs-body" id="csBody"></div>
      <footer class="cs-foot" id="csFoot"></footer>
    </aside>`;
}

function paintFab() {
  if (!catalog) return;
  const q = cartCount(loadCart());
  $('#bfCount').textContent = `${num(q)} ${q === 1 ? 'Item' : 'Items'}`;
  $('#bfTotal').textContent = money(subtotal());
}

function suggestions(ls) {
  const inCart = new Set(ls.map((l) => l.p.id));
  const cats = new Set(ls.map((l) => l.p.category));
  const pool = catalog.list.filter((p) => !inCart.has(p.id) && inStock(p));
  return [...pool.filter((p) => cats.has(p.category)), ...pool.filter((p) => !cats.has(p.category))].slice(0, 8);
}

function paintSheet() {
  const ls = lines();
  const q = ls.reduce((s, l) => s + l.qty, 0);
  $('#csCount').textContent = `${num(q)} ${q === 1 ? 'item' : 'items'}`;
  if (!ls.length) {
    $('#csBody').innerHTML = `<div class="cs-empty">${icon('cart', 40)}<strong>Your cart is empty</strong><span>Add items you like and they will show up here.</span><button class="btn" type="button" data-cs-close>Start shopping</button></div>`;
    $('#csFoot').innerHTML = '';
    return;
  }
  $('#csBody').innerHTML = `<ul class="cs-lines">${ls
    .map(
      ({ p, qty, id, v }) => `
      <li class="cs-line">
        <a class="cs-img" href="${productUrl(p.id)}"><img src="${esc(p.image)}" alt="" width="64" height="64"></a>
        <div class="cs-info">
          <a class="cs-name" href="${productUrl(p.id)}">${esc(p.name)}</a>${v ? `<small class="meta">${esc(v)}</small>` : ''}
          <div class="cs-row">
            <div class="mini-step" role="group" aria-label="Quantity">
              <button type="button" data-dec="${esc(id)}" aria-label="Decrease">${icon('minus', 14)}</button>
              <span>${num(qty)}</span>
              <button type="button" data-inc="${esc(id)}" aria-label="Increase" >${icon('plus', 14)}</button>
            </div>
            <span class="cs-calc"><i>×</i> ${money(p.price)} <i>=</i> <b>${money(p.price * qty)}</b></span>
          </div>
        </div>
        <button class="cs-rm" type="button" data-rm="${esc(id)}" aria-label="Remove">${icon('x', 18)}</button>
      </li>`
    )
    .join('')}</ul>`;

  const sub = subtotal();
  const code = getCouponCode();
  const r = evalCoupon(coupons, code, sub);
  const like = suggestions(ls);
  $('#csFoot').innerHTML = `
    ${
      like.length
        ? `<section class="cs-like" aria-label="You may also like"><div class="cs-like-head"><h3>You May Also Like</h3>
        <span><button type="button" data-like-prev aria-label="Previous">${icon('left', 18)}</button><button type="button" data-like-next aria-label="Next">${icon('right', 18)}</button></span></div>
        <div class="cs-like-row" id="csLikeRow">${like
          .map(
            (p) => `<div class="cs-like-card"><a href="${productUrl(p.id)}"><img src="${esc(p.image)}" alt="" width="64" height="64" loading="lazy"></a>
              <div><a href="${productUrl(p.id)}">${esc(p.name)}</a><div class="cs-lp"><strong>${money(p.price)}</strong>${Number(p.oldPrice) > Number(p.price) ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
              <button class="btn small" type="button" data-add="${esc(p.id)}">${icon('plus', 15)} Add</button></div></div>`
          )
          .join('')}</div></section>`
        : ''
    }
    <details class="cs-coupon" ${code ? 'open' : ''}>
      <summary>${icon('tag', 20)}<span>Have a coupon code?</span>${icon('down', 18)}</summary>
      ${
        r.coupon && !r.bad
          ? `<div class="cs-applied"><span>${icon('check', 16)} <b>${esc(code.toUpperCase())}</b> applied</span><button type="button" data-coupon-remove>Remove</button></div>`
          : `<form class="cs-cform" id="csCoupon"><input id="csCode" value="${esc(code)}" placeholder="e.g. WELCOME10" autocomplete="off" aria-label="Coupon code"><button class="btn small" type="submit">Apply</button></form>`
      }
      ${r.msg ? `<p class="cs-cmsg ${r.bad ? 'bad' : ''}">${esc(r.msg)}</p>` : ''}
    </details>
    ${r.discount ? `<div class="cs-line-sum"><span>Subtotal</span><span>${money(sub)}</span></div><div class="cs-line-sum good"><span>Coupon discount</span><span>−${money(r.discount)}</span></div>` : ''}
    <div class="cs-total"><span>Total</span><strong>${money(sub - r.discount)}</strong></div>
    <p class="cs-note">Delivery charge is added at checkout.</p>
    <a class="btn lg cs-go" href="cart.html">Proceed to Checkout ${icon('right', 18)}</a>`;
}

let lastFocus = null;
// The cart sheet gets its own history entry, so the phone's Back button closes the sheet and stays on the page.
let pushed = false;
let pendingNav = null;
export function openSheet() {
  if (!catalog) return;
  if (!pushed) { history.pushState({ cs: 1 }, ''); pushed = true; }
  lastFocus = document.activeElement;
  paintSheet();
  $('#cartSheet').hidden = false;
  $('#csBack').hidden = false;
  requestAnimationFrame(() => document.body.classList.add('sheet-open'));
  $('#cartSheet').focus();
  if (!couponsLoaded) {
    couponsLoaded = true;
    db.getCoupons().then((c) => {
      coupons = c;
      if (!$('#cartSheet').hidden) paintSheet();
    });
  }
}
export function closeSheet() {
  if (pushed) { history.back(); return; }
  hideSheet();
}
function hideSheet() {
  document.body.classList.remove('sheet-open');
  setTimeout(() => {
    if (!document.body.classList.contains('sheet-open')) {
      $('#cartSheet').hidden = true;
      $('#csBack').hidden = true;
    }
  }, 250);
  lastFocus?.focus?.();
}
const isOpen = () => document.body.classList.contains('sheet-open');

export function mountBag(ctx) {
  catalog = ctx.catalog;
  const wrap = document.createElement('div');
  wrap.id = 'bagMount';
  wrap.innerHTML = bagHtml();
  document.body.appendChild(wrap);
  paintFab();
  enableDrag($('#bagFab'));

  const refresh = () => {
    paintFab();
    if (isOpen()) paintSheet();
  };
  window.addEventListener('popstate', () => {
    if (!pushed) return;
    pushed = false;
    hideSheet();
    if (pendingNav) { const u = pendingNav; pendingNav = null; location.href = u; }
  });
  window.addEventListener('kk:cart', refresh);
  window.addEventListener('kk:catalog', refresh);
  window.addEventListener('kk:coupon', refresh);
  window.addEventListener('storage', refresh);

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-bag-open]')) return openSheet();
    if (e.target.closest('[data-cs-close]')) return closeSheet();
    if (!isOpen()) return;
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.matches('#cartSheet a[href]') && pushed && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && t.target !== '_blank') {
      e.preventDefault();
      pendingNav = t.href;
      history.back();
      return;
    }
    if (t.matches('#cartSheet a[href]')) closeSheet();
    const id = t.dataset.inc || t.dataset.dec || t.dataset.rm;
    if (t.dataset.inc) setQty(id, (loadCart()[id] || 0) + 1);
    else if (t.dataset.dec) setQty(id, (loadCart()[id] || 0) - 1);
    else if (t.dataset.rm) {
      const name = catalog.byId(splitKey(id)[0])?.name || 'Item';
      setQty(id, 0);
      toast(`${name} removed`);
    } else if (t.hasAttribute('data-coupon-remove')) setCouponCode('');
    else if (t.hasAttribute('data-like-next') || t.hasAttribute('data-like-prev')) {
      $('#csLikeRow').scrollBy({ left: (t.hasAttribute('data-like-next') ? 1 : -1) * 260, behavior: 'smooth' });
    }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'csCoupon') return;
    e.preventDefault();
    const code = $('#csCode').value.trim().toUpperCase();
    const r = evalCoupon(coupons, code, subtotal());
    if (r.coupon && !r.bad) setCouponCode(code);
    else {
      setCouponCode(r.coupon ? code : '');
      toast(r.msg || 'Enter a coupon code');
      if (!r.coupon) $('#csCode').focus();
      else paintSheet();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) closeSheet();
  });
}


/* Press and hold the floating bag for ~0.5 s, then drag it anywhere. Position is remembered as a share of the screen,
   so a tab left at the right edge stays there when the screen gets wider or turns (desktop mode, rotation). */
function enableDrag(fab) {
  const KEY = 'kk_bagpos2'; // the old key held pixels, which landed mid-screen on a wider screen
  const clamp = (x, y) => [Math.min(Math.max(4, x), innerWidth - fab.offsetWidth - 4), Math.min(Math.max(60, y), innerHeight - fab.offsetHeight - 70)];
  const place = (x, y) => {
    [x, y] = clamp(x, y);
    fab.style.cssText += `;left:${x}px;top:${y}px;right:auto;border-radius:16px`;
  };
  const room = () => [Math.max(1, innerWidth - fab.offsetWidth - 8), Math.max(1, innerHeight - fab.offsetHeight - 130)];
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    /* ignore */
  }
  const restore = () => {
    if (!saved) return;
    const [w, h] = room();
    place(4 + saved.x * w, 60 + saved.y * h);
  };
  restore();
  let timer;
  let on = false;
  let off = [0, 0];
  let moved = false;
  const blockScroll = (e) => on && e.cancelable && e.preventDefault();
  document.addEventListener('touchmove', blockScroll, { passive: false });
  fab.addEventListener('pointerdown', (e) => {
    moved = false;
    const r = fab.getBoundingClientRect();
    off = [e.clientX - r.left, e.clientY - r.top];
    clearTimeout(timer);
    timer = setTimeout(() => {
      on = true;
      fab.classList.add('dragging');
      navigator.vibrate?.(20);
    }, 500);
  });
  window.addEventListener('pointermove', (e) => {
    if (!on) return;
    moved = true;
    place(e.clientX - off[0], e.clientY - off[1]);
  });
  const end = () => {
    clearTimeout(timer);
    if (on) {
      on = false;
      fab.classList.remove('dragging');
      try {
        const [w, h] = room();
        const share = (v) => Math.min(1, Math.max(0, v));
        // the inline left/top, not the on-screen box, which is slightly enlarged while dragging
        saved = { x: share((parseFloat(fab.style.left) - 4) / w), y: share((parseFloat(fab.style.top) - 60) / h) };
        localStorage.setItem(KEY, JSON.stringify(saved));
      } catch {
        /* ignore */
      }
      setTimeout(() => (moved = false), 50);
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  fab.addEventListener('contextmenu', (e) => e.preventDefault());
  fab.addEventListener('click', (e) => {
    if (moved) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
  addEventListener('resize', restore);
}
