import { CONFIG } from './config.js';
import { getLang } from './lang.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const num = (n) => Number(n || 0).toLocaleString('en-US');
export const bn = (s) => (getLang() === 'bn' ? String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(s));

// পণ্যের ট্যাগ: অ্যাডমিন থেকে বাছা হয়
export const BADGES = { new: 'নতুন', best: 'বেস্টসেলার', trend: 'ট্রেন্ডিং' };
export const money = (n) => CONFIG.currency + num(n);

export const formatDate = (ts) =>
  new Date(ts).toLocaleString(getLang() === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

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

export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}
