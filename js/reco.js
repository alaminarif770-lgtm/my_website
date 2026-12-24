// "For you": learns on this device what a customer looks at, likes and buys, and puts that kind of product first.
const KEY = 'kk_taste';
const HALF_LIFE = 14 * 864e5; // interest fades by half in two weeks
export const WEIGHTS = { view: 1, search: 0.6, cat: 1, wish: 3, cart: 4, order: 6 };

const words = (p) => [...new Set(String((p.name || '') + ' ' + (p.keywords || '') + ' ' + (p.brand || '')).toLowerCase().split(/[^a-z0-9\u0980-\u09ff]+/).filter((w) => w.length > 2))].slice(0, 12);

function load() {
  let t = {};
  try { t = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* ignore */ }
  const fade = 0.5 ** (Math.max(0, Date.now() - (Number(t.t) || Date.now())) / HALF_LIFE);
  const faded = (m) => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, v * fade]).filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]).slice(0, 40));
  return { c: faded(t.c), w: faded(t.w), p: faded(t.p), price: Number(t.price) || 0, t: Date.now() };
}
function save(t, quiet) {
  try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { return; }
  if (!quiet) dispatchEvent(new CustomEvent('kk:taste'));
}
const add = (m, k, v) => { if (k) m[k] = Math.min(60, (m[k] || 0) + v); };

export function track(kind, p) {
  if (!p) return;
  const v = WEIGHTS[kind] || 1;
  const t = load();
  add(t.c, p.category, v);
  words(p).forEach((w) => add(t.w, w, v * 0.5));
  add(t.p, p.id, v);
  const price = Number(p.price) || 0;
  if (price) t.price = t.price ? t.price + (price - t.price) * Math.min(0.5, v / 10) : price;
  save(t);
}
export function trackCategory(c) {
  const t = load();
  add(t.c, c, WEIGHTS.cat);
  save(t);
}
export function trackSearch(found) {
  const t = load();
  found.slice(0, 3).forEach((p) => {
    add(t.c, p.category, WEIGHTS.search);
    words(p).forEach((w) => add(t.w, w, WEIGHTS.search * 0.5));
  });
  save(t);
}
export const hasTaste = () => Object.keys(load().c).length > 0;
export const tasteData = () => load();
// Interest saved in the customer's account (from another phone) joins what this device knows.
export function mergeTaste(remote) {
  if (!remote || typeof remote !== 'object') return;
  const t = load();
  ['c', 'w', 'p'].forEach((k) => Object.entries(remote[k] || {}).forEach(([id, v]) => (t[k][id] = Math.max(t[k][id] || 0, Number(v) || 0))));
  t.price = t.price || Number(remote.price) || 0;
  save(t, true);
}

function scorer(list) {
  const t = load();
  const top = Math.max(1, ...Object.values(t.c));
  const topW = Math.max(1, ...Object.values(t.w));
  const times = list.map((p) => Number(p.createdAt) || 0);
  const lo = Math.min(...times), span = Math.max(1, Math.max(...times) - lo);
  return (p) => {
    const like = words(p).reduce((s, w) => s + (t.w[w] || 0), 0) / topW;
    const close = t.price ? Math.max(0, 1 - Math.abs(Math.log((Number(p.price) || 1) / t.price)) / 1.6) : 0;
    return 3 * ((t.c[p.category] || 0) / top) + 1.2 * Math.min(2, like) + 0.5 * close + 0.6 * (((Number(p.createdAt) || 0) - lo) / span)
      + (p.badge ? 0.25 : 0) + 0.4 * Math.min(1, (t.p[p.id] || 0) / 6) - (p.stock !== undefined && Number(p.stock) <= 0 ? 6 : 0);
  };
}

// The whole list, favourite kinds first. Every fifth place goes to something else, so new things are still seen.
export function rank(list) {
  if (!hasTaste()) return [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const score = scorer(list);
  const sorted = list.map((p) => [p, score(p)]).sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const t = load();
  const fav = new Set(Object.entries(t.c).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([c]) => c));
  const mine = sorted.filter((p) => fav.has(p.category));
  const other = sorted.filter((p) => !fav.has(p.category));
  const out = [];
  while (mine.length || other.length) out.push((out.length % 5 === 4 && other.length) || !mine.length ? other.shift() : mine.shift());
  return out;
}

// Products like this one, leaning towards what this customer likes.
export function similar(p, list, n = 4) {
  const score = scorer(list);
  const mine = new Set(words(p));
  return list.filter((x) => x.id !== p.id)
    .map((x) => [x, (x.category === p.category ? 6 : 0) + words(x).filter((w) => mine.has(w)).length + score(x) * 0.6 + Math.max(0, 1 - Math.abs((x.price || 0) - p.price) / (p.price || 1))])
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(([x]) => x);
}
