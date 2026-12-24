// Product search that understands Bangla, English, Bangla written in English letters ("ghori", "pakha") and small typos.
import { tr } from './i18n.js?v=20261224172639';

// Each line is one thing and all the ways people type it. Admin > Site content can add more.
const WORDS = `watch,smartwatch,ghori,ghory,gori,ঘড়ি,ঘড়ি,ওয়াচ,হাতঘড়ি
clock,alarm,ঘড়ি,অ্যালার্ম,দেয়াল ঘড়ি
headphone,headphones,headset,hedphone,হেডফোন,হেডসেট
earphone,earbuds,earbud,airpods,airpod,tws,kanfon,কানফোন,ইয়ারফোন,ইয়ারবাড,নেকব্যান্ড,neckband
charger,adapter,adaptor,চার্জার,অ্যাডাপ্টার
cable,wire,cord,tar,কেবল,ক্যাবল,তার
powerbank,power bank,পাওয়ার ব্যাংক,পাওয়ারব্যাংক,battery,ব্যাটারি
speaker,sound box,soundbox,sound,boombox,স্পিকার,সাউন্ড বক্স
mouse,মাউস
keyboard,keybord,কিবোর্ড,কীবোর্ড
laptop,computer,pc,ল্যাপটপ,কম্পিউটার
fan,pakha,ফ্যান,পাখা
light,lamp,bati,led,torch,লাইট,বাতি,ল্যাম্প,টর্চ
camera,cctv,webcam,ক্যামেরা,সিসিটিভি
phone,mobile,smartphone,fon,mobail,মোবাইল,ফোন
smart,স্মার্ট
projector,প্রজেক্টর
trimmer,shaver,razor,clipper,ট্রিমার,শেভার
blender,juicer,grinder,mixer,ব্লেন্ডার,জুসার,গ্রাইন্ডার
kettle,ketli,কেটলি,কেতলি,কেটল
cooker,rice cooker,chula,stove,কুকার,চুলা
iron,istri,ইস্ত্রি,আয়রন
heater,geyser,হিটার,গিজার
bag,backpack,thole,ব্যাগ,ব্যাকপ্যাক,থলে
shirt,tshirt,t-shirt,genji,fatua,punjabi,panjabi,শার্ট,গেঞ্জি,ফতুয়া,পাঞ্জাবি,টিশার্ট
pant,jeans,trouser,প্যান্ট,জিন্স
hoodie,hudi,sweater,jacket,হুডি,সোয়েটার,জ্যাকেট,গরম কাপড়,shit,শীত,winter
shawl,chador,শাল,চাদর
saree,sari,shari,শাড়ি
dress,kapor,jama,cloth,clothes,fashion,কাপড়,জামা,পোশাক
shoe,shoes,juta,sandal,sneaker,জুতা,স্যান্ডেল
bottle,flask,botol,বোতল,ফ্লাস্ক
holder,stand,mount,tripod,হোল্ডার,স্ট্যান্ড,ট্রাইপড
toy,khelna,game,খেলনা,গেম
beauty,skin,skincare,makeup,cosmetics,রূপচর্চা,সৌন্দর্য,ত্বক
facewash,face wash,ফেস ওয়াশ,ফেসওয়াশ
lotion,cream,moisturizer,lipbalm,lip balm,লোশন,ক্রিম,লিপ বাম
kitchen,ranna,rannaghor,রান্না,রান্নাঘর,কিচেন
home,ghor,basha,ঘর,বাসা
baby,kids,kid,baccha,bacchader,বাচ্চা,বাচ্চাদের,শিশু,কিডস
men,man,chele,cheleder,gents,ছেলে,ছেলেদের,পুরুষ
women,woman,meye,meyeder,ladies,মেয়ে,মেয়েদের,নারী,মহিলা
gadget,gadgets,electronics,গ্যাজেট,ইলেকট্রনিক্স
bluetooth,bt,ব্লুটুথ
wireless,ওয়্যারলেস,তারবিহীন
mini,choto,small,মিনি,ছোট
portable,পোর্টেবল
rechargeable,recharge,charge,রিচার্জেবল,চার্জ
waterproof,ওয়াটারপ্রুফ,পানিরোধী
gift,upohar,উপহার,গিফট
combo,set,কম্বো,সেট
new,notun,নতুন
offer,sale,discount,অফার,ছাড়`.split('\n');

// Words that say nothing about the product.
const STOP = new Set('er r ar ta ti tar jonno jonne lagbe chai dorkar kinbo kinte dam koto price the a for of and with buy under niche nice moddhe modhe taka tk দাম কত টাকা টাকার এর জন্য চাই লাগবে দরকার কিনব নিচে মধ্যে ভালো valo bhalo'.split(' '));

const BN = {
  অ: 'o', আ: 'a', ই: 'i', ঈ: 'i', উ: 'u', ঊ: 'u', ঋ: 'ri', এ: 'e', ঐ: 'oi', ও: 'o', ঔ: 'ou',
  ক: 'k', খ: 'kh', গ: 'g', ঘ: 'gh', ঙ: 'ng', চ: 'ch', ছ: 'ch', জ: 'j', ঝ: 'jh', ঞ: 'n', ট: 't', ঠ: 'th', ড: 'd', ঢ: 'dh', ণ: 'n',
  ত: 't', থ: 'th', দ: 'd', ধ: 'dh', ন: 'n', প: 'p', ফ: 'f', ব: 'b', ভ: 'bh', ম: 'm', য: 'j', র: 'r', ল: 'l', শ: 'sh', ষ: 'sh', স: 's', হ: 'h',
  'ড়': 'r', 'ঢ়': 'r', 'য়': 'y', ৎ: 't', 'ং': 'ng', 'ঃ': '', 'ঁ': '',
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', '্': '', '়': ''
};
const digits = (s) => s.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const clean = (s) => digits(String(s || '').normalize('NFC').toLowerCase());
const split = (s) => clean(s).split(/[^a-z0-9\u0980-\u09ff]+/).filter(Boolean);

// How a word sounds, roughly: "charger" and "চার্জার", "speaker" and "স্পিকার" end up the same.
export function sound(word) {
  let w = clean(word).normalize('NFD').replace(/[\u0980-\u09ff]/g, (c) => BN[c] ?? c).replace(/[^a-z0-9]/g, '');
  w = w.replace(/tch/g, 'c').replace(/ph/g, 'f').replace(/bh|v/g, 'b').replace(/ch/g, 'c').replace(/sh/g, 's').replace(/([kgjtd])h/g, '$1')
    .replace(/g(?=[ei])/g, 'j').replace(/ck|q/g, 'k').replace(/x/g, 'ks').replace(/z/g, 'j').replace(/^w/, 'o');
  if (!w) return '';
  const head = /^[aeiou]/.test(w) ? 'a' : w[0];
  return (head + w.slice(1).replace(/[aeiouyhw]/g, '')).replace(/(.)\1+/g, '$1');
}

// true when the two words differ by one letter (added, missing, changed or swapped)
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

let memo = { extra: null, groups: [] };
function groups() {
  let extra = '';
  try { extra = String(JSON.parse(localStorage.getItem('kk_settings') || '{}').synonyms || ''); } catch { /* ignore */ }
  if (memo.extra !== extra) {
    memo = { extra, groups: [...WORDS, ...extra.split('\n')].map((l) => clean(l).split(/[,=]/).map((x) => x.trim()).filter(Boolean)).filter((g) => g.length).map((g) => ({ g, s: g.map((x) => (x.includes(' ') ? '' : sound(x))) })) };
  }
  return memo.groups;
}
function synonyms(word) {
  const key = sound(word);
  const out = new Set();
  // the sound is only used for a spelling that no list has
  let found = groups().filter(({ g }) => g.includes(word));
  if (!found.length && word.length >= 4 && key.length >= 2) found = groups().filter(({ s }) => s.includes(key));
  found.forEach(({ g }) => g.forEach((x) => x !== word && out.add(x)));
  return [...out];
}

const cache = new WeakMap();
function index(p) {
  let x = cache.get(p);
  if (!x) {
    const part = (s) => {
      const text = clean(s) + ' ' + clean(tr(String(s || '')));
      const words = [...new Set(split(text))];
      return { text, words, sounds: words.map(sound) };
    };
    x = [[part(p.name), 3], [part(p.keywords), 2.5], [part(p.category), 1.6], [part(p.brand), 1.6], [part(String(p.description || '').slice(0, 300)), 0.7],
      [part([p.badge === 'new' ? 'new notun নতুন' : '', p.badge === 'best' ? 'best bestseller popular' : '', Number(p.oldPrice) > Number(p.price) ? 'offer sale discount ছাড়' : ''].join(' ')), 1]];
    cache.set(p, x);
  }
  return x;
}

// short words ("fan", "bag") must start a word; "fan" inside another word does not count
const has = (f, w) => f.words.some((t) => t === w || (w.length >= 2 && t.startsWith(w))) || ((w.length >= 4 || w.includes(' ')) && f.text.includes(w));

function wordScore(fields, w, syns) {
  // a word from the lists has a known meaning, so no guessing by sound or spelling for it
  const key = groups().some(({ g }) => g.includes(w)) ? '' : sound(w);
  let best = 0;
  for (const [f, weight] of fields) {
    let v = 0;
    if (f.words.includes(w)) v = 100;
    else if (has(f, w)) v = 80;
    else if (syns.some((s) => (s.length >= 3 || s.length === w.length ? has(f, s) : f.words.includes(s)))) v = 70;
    else if (w.length >= 3 && key.length >= 2 && f.sounds.includes(key)) v = 55;
    else if (key.length >= 3 && f.sounds.some((s) => s.startsWith(key))) v = 45;
    else if (key && w.length >= 4 && f.words.some((t) => near(w, t))) v = 30;
    best = Math.max(best, v * weight);
  }
  return best;
}

// Splits "ghori 500 takar niche" into the words to look for and the highest price wanted.
export function parseQuery(query) {
  let q = clean(query);
  let max = null;
  const m = q.match(/(?:under|below)\s*(?:tk|৳)?\s*(\d{2,6})|(\d{2,6})\s*(?:tk|takar|taka|টাকার|টাকা)?\s*(?:er\s*|এর\s*)?(?:niche|nice|moddhe|modhe|under|নিচে|মধ্যে)/);
  if (m) {
    max = Number(m[1] || m[2]);
    q = q.replace(m[0], ' ');
  }
  // two-word names ("sound box", "power bank") are one thing
  groups().forEach(({ g }) => g.forEach((x) => { if (x.includes(' ') && !g[0].includes(' ') && (' ' + q + ' ').includes(' ' + x + ' ')) q = (' ' + q + ' ').replace(' ' + x + ' ', ' ' + g[0] + ' '); }));
  const all = split(q);
  const words = all.filter((w) => !STOP.has(w));
  return { words: words.length || max ? words : all, max };
}

export function searchScore(p, query) {
  const { words, max } = parseQuery(query);
  if (max !== null && Number(p.price) > max) return 0;
  if (!words.length) return 1;
  const fields = index(p);
  let total = 0;
  for (const w of words) {
    const s = wordScore(fields, w, synonyms(w));
    if (!s) return 0;
    total += s;
  }
  return total / words.length;
}
export const matchesQuery = (p, query) => searchScore(p, query) > 0;

// Best matches first. When a sure match exists, far weaker guesses are left out.
export function searchProducts(list, query) {
  const found = list.map((p) => [p, searchScore(p, query)]).filter(([, s]) => s > 0);
  const top = Math.max(0, ...found.map(([, s]) => s));
  return found.filter(([, s]) => s >= top * 0.4).sort((a, b) => b[1] - a[1]).map(([p]) => p);
}
