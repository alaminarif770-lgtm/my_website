// কার্ট ব্রাউজারে থাকে (সব পাতায় একই)। বদলালে 'kk:cart' ইভেন্ট যায়, তাই হেডারের সংখ্যা নিজে থেকে মিলে যায়।
const KEY = 'kk_cart';

export function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveCart(cart) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cart));
  } catch {
    /* স্টোরেজ বন্ধ থাকলে এড়িয়ে যাই */
  }
  window.dispatchEvent(new CustomEvent('kk:cart'));
}

export const cartCount = (cart) => Object.values(cart).reduce((s, q) => s + q, 0);

export function addToCart(product) {
  const cart = loadCart();
  cart[product.id] = (cart[product.id] || 0) + 1;
  saveCart(cart);
}

export function setQty(id, qty, max = Infinity) {
  const cart = loadCart();
  if (qty <= 0) delete cart[id];
  else cart[id] = qty;
  saveCart(cart);
}
export const qtyOf = (id) => Number(loadCart()[id] || 0);
export const clearCart = () => saveCart({});

/* Coupon chosen by the customer (kept between the cart drawer and checkout). The price is always re-checked at checkout. */
const CK = 'kk_coupon';
export const getCouponCode = () => {
  try {
    return localStorage.getItem(CK) || '';
  } catch {
    return '';
  }
};
export function setCouponCode(code) {
  try {
    if (code) localStorage.setItem(CK, code);
    else localStorage.removeItem(CK);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent('kk:coupon'));
}

// returns { coupon, discount, msg } for a code and a subtotal
export function evalCoupon(coupons, code, subtotal) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { coupon: null, discount: 0, msg: '' };
  const found = (coupons || []).find((x) => String(x.code).toUpperCase() === c);
  if (!found) return { coupon: null, discount: 0, msg: 'This coupon code is not valid.', bad: true };
  if (found.expires && Date.now() > new Date(found.expires + 'T23:59:59').getTime()) return { coupon: null, discount: 0, msg: 'This coupon has expired.', bad: true };
  if (subtotal < (found.min || 0)) return { coupon: found, discount: 0, msg: `This coupon needs a minimum order of Tk ${(found.min || 0).toLocaleString('en-US')}.`, bad: true };
  const d = found.type === 'percent' ? Math.round((subtotal * found.value) / 100) : Number(found.value);
  const capped = found.maxDiscount ? Math.min(d, Number(found.maxDiscount)) : d;
  return { coupon: found, discount: Math.min(capped, subtotal), msg: found.note ? `Coupon applied: ${found.note}` : 'Coupon applied.' };
}
