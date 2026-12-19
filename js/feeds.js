// অন্য সাইটের পণ্য-API থেকে পণ্য টেনে আনা। CONFIG.feeds-এ API দিলেই সেগুলো দোকানে মিশে যায়।
// শর্ত: ওই সাইটের API-তে CORS খোলা থাকতে হবে (ব্রাউজার থেকে সরাসরি ডাকা হয়)।
import { CONFIG } from './config.js?v=20261219210223';

const PRESETS = {
  dummyjson: { list: 'products', id: 'id', name: 'title', price: 'price', image: 'thumbnail', category: 'category', description: 'description', stock: 'stock', oldPrice: null },
  fakestore: { list: '', id: 'id', name: 'title', price: 'price', image: 'image', category: 'category', description: 'description', stock: null, oldPrice: null },
  generic: { list: '', id: 'id', name: 'name', price: 'price', image: 'image', category: 'category', description: 'description', stock: 'stock', oldPrice: 'oldPrice' }
};

const pick = (o, path) => (path ? path.split('.').reduce((v, k) => (v == null ? v : v[k]), o) : undefined);

async function pull(feed) {
  const map = { ...(PRESETS[feed.preset] || PRESETS.generic), ...(feed.map || {}) };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
  try {
    const res = await fetch(feed.url, { signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    const arr = map.list ? pick(json, map.list) : json;
    const rate = Number(feed.rate) || 1;
    return (Array.isArray(arr) ? arr : [])
      .map((r) => {
        const price = Math.round(Number(pick(r, map.price)) * rate);
        const old = map.oldPrice ? Math.round(Number(pick(r, map.oldPrice)) * rate) : 0;
        const stockV = map.stock ? Number(pick(r, map.stock)) : 20;
        return {
          id: `x_${feed.name || 'feed'}_${pick(r, map.id)}`,
          name: String(pick(r, map.name) || '').trim(),
          price,
          oldPrice: old > price ? old : 0,
          image: pick(r, map.image) || '',
          category: String(pick(r, map.category) || feed.category || 'অন্যান্য'),
          description: String(pick(r, map.description) || ''),
          stock: Number.isFinite(stockV) ? stockV : 20,
          badge: '',
          active: true,
          source: feed.name || 'feed',
          createdAt: 0
        };
      })
      .filter((p) => p.name && p.price > 0);
  } finally {
    clearTimeout(timer);
  }
}

export async function loadFeeds() {
  const feeds = CONFIG.feeds || [];
  if (!feeds.length) return [];
  const res = await Promise.allSettled(feeds.map(pull));
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}
