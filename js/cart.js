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
  const max = Math.max(1, Number(product.stock) || 1);
  cart[product.id] = Math.min((cart[product.id] || 0) + 1, max);
  saveCart(cart);
}
