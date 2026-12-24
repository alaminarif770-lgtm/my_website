// Facebook Pixel and Google Analytics from the IDs saved in Admin > Integrations. Runs in the visitor's browser.
import * as db from './db.js?v=20261224135419';
let done = '';
function load() {
  const s = db.cachedSettings(), key = (s.fbPixel || '') + '|' + (s.gaId || '');
  if (key === done || key === '|') return;
  done = key;
  try {
    if (s.fbPixel && /^\d{5,20}$/.test(s.fbPixel) && !window.fbq) {
      const n = (window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
      if (!window._fbq) window._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      const t = document.createElement('script'); t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(t);
      window.fbq('init', s.fbPixel); window.fbq('track', 'PageView');
      const p = location.pathname;
      if (/product\.html/.test(p)) window.fbq('track', 'ViewContent', { content_ids: [new URLSearchParams(location.search).get('id')] });
      if (/cart\.html/.test(p)) window.fbq('track', 'InitiateCheckout');
    }
    if (s.gaId && /^G-[A-Z0-9]{4,}$/.test(s.gaId) && !window.gtag) {
      const t = document.createElement('script'); t.async = true; t.src = 'https://www.googletagmanager.com/gtag/js?id=' + s.gaId; document.head.appendChild(t);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', s.gaId);
    }
  } catch { /* tracking must never break the shop */ }
}
let last = -1;
addEventListener('kk:cart', () => {
  try {
    const n = Object.values(JSON.parse(localStorage.getItem('kk_cart') || '{}')).reduce((t, q) => t + (Number(q) || 0), 0);
    if (last >= 0 && n > last && window.fbq) window.fbq('track', 'AddToCart');
    last = n;
  } catch { /* ignore */ }
});
export function trackPurchase(order) {
  try {
    if (window.fbq) window.fbq('track', 'Purchase', { value: order.total, currency: 'BDT', content_ids: (order.items || []).map((i) => i.id) });
    if (window.gtag) window.gtag('event', 'purchase', { transaction_id: order.orderId, value: order.total, currency: 'BDT' });
  } catch { /* ignore */ }
}
load();
addEventListener('kk:settings', load);
