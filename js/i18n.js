import { PAIRS } from './i18n-data.js?v=20261224201622';
import { NEW } from './i18n-bn.js?v=20261224201622';
import { getLang } from './lang.js?v=20261224201622';

export const LANG = getLang();
document.documentElement.lang = LANG === 'bn' ? 'bn' : 'en';

const BN_D = '০১২৩৪৫৬৭৮৯';
const HAS_BN = /[\u0980-\u09FF]/;
const toLatin = (s) => s.replace(/[০-৯]/g, (d) => BN_D.indexOf(d));
const toBn = (s) => s.replace(/\d/g, (d) => BN_D[d]);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// pairs: [from, to]. In Bengali mode we use the hand-written list first, then the reverse of the English list.
const rev = PAIRS.map(([b, e]) => [e.trim(), b.trim()]);
const all = LANG === 'bn' ? [...NEW, ...rev] : PAIRS;
const seen = new Set();
const pairs = all.filter(([a]) => (seen.has(a.trim()) ? false : seen.add(a.trim())));
const holes = LANG === 'bn' ? pairs.filter(([a]) => a.includes('{n}')) : [];
const holeRx = holes.map(([a, b]) => [new RegExp('^' + esc(a.trim()).replace('\\{n\\}', '((?:৳|Tk )?\\d[\\d,]*)') + '$'), b.trim().replace('{n}', '$1')]);
const exact = new Map(pairs.filter(([a]) => !a.includes('{n}')).map(([a, b]) => [a.trim(), b.trim()]));
// single short words are only translated when they are a whole text; phrases are translated anywhere inside a text
const fragOk = (a) => (LANG === 'bn' ? a.trim().includes(' ') || a.trim().length >= 10 : a.trim().length >= 3);
const keys = pairs
  .map(([a]) => a)
  .filter((a) => !a.includes('{n}') && fragOk(a))
  .sort((a, b) => b.length - a.length);
const frag = new Map(pairs.map(([a, b]) => [a, b]));
const rx = keys.length
  ? new RegExp(
      keys
        .map((k) => (LANG === 'bn' && /^\w/.test(k) ? '\\b' : '') + esc(k) + (LANG === 'bn' && /\w$/.test(k) ? '\\b' : ''))
        .join('|'),
      'g'
    )
  : null;

const cache = new Map();
export function tr(text) {
  if (!text) return text;
  if (LANG === 'en' && !HAS_BN.test(text)) return text;
  if (LANG === 'bn' && !/[A-Za-z0-9]/.test(text)) return text;
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const lead = text.match(/^\s*/)[0];
  const tail = text.match(/\s*$/)[0];
  const core = text.trim();
  let out;
  const hole = holeRx.find(([r]) => r.test(core));
  if (exact.has(core)) out = exact.get(core);
  else if (hole) out = core.replace(hole[0], hole[1]);
  else out = rx ? core.replace(rx, (m) => frag.get(m) ?? m) : core;
  out = LANG === 'en' ? toLatin(out) : toBn(out);
  out = lead + out + tail;
  if (cache.size > 4000) cache.clear();
  cache.set(text, out);
  return out;
}

const ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'content', 'data-label'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);

function node(n) {
  // text marked translate="no" stays exactly as written
  if ((n.nodeType === 1 ? n : n.parentElement)?.closest('[translate="no"]')) return;
  if (n.nodeType === 3) {
    if (SKIP.has(n.parentNode?.nodeName)) return;
    const v = tr(n.nodeValue);
    if (v !== n.nodeValue) n.nodeValue = v;
  } else if (n.nodeType === 1) {
    const skipKids = SKIP.has(n.nodeName);
    if (n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE') return;
    if (n.nodeName === 'META' && !(n.getAttribute('name') || '').match(/description/)) return;
    for (const a of ATTRS) {
      const v = n.getAttribute?.(a);
      if (v) {
        const t = tr(v);
        if (t !== v) n.setAttribute(a, t);
      }
    }
    if (!skipKids) for (let c = n.firstChild; c; c = c.nextSibling) node(c);
  }
}

export function translate(root = document.documentElement) {
  node(root);
  if (document.title) {
    const t = tr(document.title);
    if (t !== document.title) document.title = t;
  }
}

translate();
new MutationObserver((list) => {
  for (const m of list) {
    if (m.type === 'childList') m.addedNodes.forEach((n) => node(n));
    else if (m.type === 'characterData') node(m.target);
    else if (m.type === 'attributes') node(m.target);
  }
  if (document.title) {
    const t = tr(document.title);
    if (t !== document.title) document.title = t;
  }
}).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

const _confirm = window.confirm.bind(window);
window.confirm = (m) => _confirm(tr(String(m)));
const _alert = window.alert.bind(window);
window.alert = (m) => _alert(tr(String(m)));
