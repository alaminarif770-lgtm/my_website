import { tr } from './i18n.js?v=20261224130932';
import { CONFIG } from './config.js?v=20261224130932';
import { getLang } from './lang.js?v=20261224130932';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const num = (n) => Number(n || 0).toLocaleString('en-US');
export const bn = (s) => (getLang() === 'bn' ? String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(s));

// পণ্যের ট্যাগ: অ্যাডমিন থেকে বাছা হয়
export const BADGES = { new: 'নতুন', best: 'বেস্টসেলার', trend: 'ট্রেন্ডিং' };
export const money = (n) => CONFIG.currency + num(n);

export const formatDate = (ts) => {
  if (ts && typeof ts === 'object') ts = ts.toMillis ? ts.toMillis() : (ts.seconds || 0) * 1000;
  const d = new Date(Number(ts) || ts);
  if (!ts || isNaN(d)) return '';
  return d.toLocaleString(getLang() === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
};

export const STATUS = {
  new: 'নতুন',
  confirmed: 'কনফার্মড',
  shipped: 'পাঠানো হয়েছে',
  delivered: 'ডেলিভারড',
  cancelled: 'বাতিল'
};

// বাংলাদেশি মোবাইল নম্বর: 01XXXXXXXXX (০১৩–০১৯)। বাংলা অঙ্ক দিলেও ইংরেজিতে বদলে নেয়।
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const normalizePhone = (v) =>
  String(v || '')
    .replace(/[০-৯]/g, (d) => BN_DIGITS.indexOf(d))
    .replace(/[\s-]/g, '')
    .replace(/^\+?88/, '');
export const isValidPhone = (v) => /^01[3-9]\d{8}$/.test(normalizePhone(v));

export const initials = (name) => (String(name || '').trim()[0] || 'K').toUpperCase();

export const debounce = (fn, ms = 150) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

// ছবি ছোট করে JPEG ডেটা-লিংক বানায় (ডাটাবেসে হালকা থাকে)
export function shrinkImage(file, max = 700, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('ছবিটি খোলা যায়নি।'));
    };
    img.src = url;
  });
}

const ERR_RE = /যায়নি|হয়নি|পারেননি|ভুল|দিন।$|failed|could not|can't|cannot|error|invalid|please/i;
export function toast(msg, type) {
  type = type || (ERR_RE.test(String(msg)) ? 'err' : 'ok');
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
    // swipe sideways (or up) to dismiss
    let x0 = 0;
    let y0 = 0;
    let dx = 0;
    el.addEventListener('pointerdown', (e) => {
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      el.classList.add('drag');
      clearTimeout(toast._t);
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!el.classList.contains('drag')) return;
      dx = e.clientX - x0;
      const dy = Math.min(0, e.clientY - y0);
      el.style.transform = `translate(calc(-50% + ${dx}px), ${dy}px)`;
      el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 220));
    });
    const end = (e) => {
      if (!el.classList.contains('drag')) return;
      el.classList.remove('drag');
      const dy = e.clientY - y0;
      if (Math.abs(dx) > 70 || dy < -40) {
        el.style.transform = `translate(calc(-50% + ${dx > 0 ? 400 : -400}px), ${dy < -40 ? -80 : 0}px)`;
        el.style.opacity = '0';
        el.classList.remove('show');
      } else {
        el.style.transform = '';
        el.style.opacity = '';
        toast._t = setTimeout(() => el.classList.remove('show'), 1800);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  const ico = type === 'err'
    ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.7 2.7L16 9.6"/></svg>';
  el.className = `${type} show`;
  el.style.transform = '';
  el.style.opacity = '';
  el.innerHTML = `<span class="t-ico">${ico}</span><span class="t-msg"></span>`;
  el.querySelector('.t-msg').textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

// Words people type in English letters, or in Bangla, for the same thing. Admin can add more.
const WORDS = `watch,ghori,ঘড়ি,ওয়াচ|clock,alarm,ঘড়ি|headphone,headset,হেডফোন|earphone,earbuds,airpods,ইয়ারফোন,ইয়ারবাড|charger,চার্জার|cable,তার,কেবল|powerbank,power,পাওয়ার|speaker,স্পিকার|mouse,মাউস|keyboard,কিবোর্ড|fan,pakha,ফ্যান,পাখা|light,lamp,bati,লাইট,বাতি,ল্যাম্প|camera,ক্যামেরা|phone,mobile,মোবাইল,ফোন|smart,স্মার্ট|projector,প্রজেক্টর|trimmer,ট্রিমার|blender,ব্লেন্ডার|bag,ব্যাগ|shirt,শার্ট|hoodie,হুডি|shoe,juta,জুতা|bottle,বোতল|holder,stand,স্ট্যান্ড|gadget,গ্যাজেট|bluetooth,ব্লুটুথ|wireless,ওয়্যারলেস|mini,মিনি|portable,পোর্টেবল`;
function synonymsOf(word) {
  let extra = '';
  try { extra = JSON.parse(localStorage.getItem('kk_settings') || '{}').synonyms || ''; } catch { /* ignore */ }
  const groups = [...WORDS.split('|'), ...String(extra).split('\n')].map((l) => l.toLowerCase().split(/[,=]/).map((x) => x.trim()).filter(Boolean));
  return [word, ...groups.filter((g) => g.includes(word)).flat()];
}
// true when the two words differ by one letter (added, missing or changed)
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/* Search: matches the stored name and its displayed (translated) name, every typed word must appear */
export function matchesQuery(p, query) {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [p.name, tr(p.name || ''), p.category, tr(p.category || ''), p.brand, p.description ? tr(String(p.description).slice(0, 200)) : '']
    .join(' ')
    .toLowerCase();
  const parts = hay.split(/[\s,()\-–]+/).filter(Boolean);
  return words.every((w) => synonymsOf(w).some((s) => hay.includes(s)) || (w.length >= 4 && parts.some((x) => near(w, x))));
}

// Shrinks a photo until it is small enough to store (about 110 KB), lowering size and quality step by step.
export async function shrinkToSize(file, maxBytes = 110000) {
  let max = 900;
  let q = 0.78;
  let out = await shrinkImage(file, max, q);
  for (let i = 0; i < 6 && out.length * 0.75 > maxBytes; i++) {
    max = Math.round(max * 0.82);
    q = Math.max(0.45, q - 0.07);
    out = await shrinkImage(file, max, q);
  }
  return out;
}
