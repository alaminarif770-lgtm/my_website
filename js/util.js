import { CONFIG } from './config.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const num = (n) => Number(n || 0).toLocaleString('bn-BD');
export const bn = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

// পণ্যের ট্যাগ: অ্যাডমিন থেকে বাছা হয়
export const BADGES = { new: 'নতুন', best: 'বেস্টসেলার', trend: 'ট্রেন্ডিং' };
export const money = (n) => CONFIG.currency + num(n);

export const formatDate = (ts) =>
  new Date(ts).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' });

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
