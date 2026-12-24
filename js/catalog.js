// দোকানের শুরুর পণ্যের তালিকা। ছবি Pexels থেকে (বিনা খরচে ব্যবহারযোগ্য, সরাসরি লিংক)।
// ছবি লোড না হলে নিজে থেকে আঁকা ছবি (art.js) দেখায়। নিজের পণ্য অ্যাডমিন থেকে যোগ করলে এই তালিকা আর লাগে না।
import { productArt } from './art.js?v=20261224204722';

const PEXELS = {
  headphones: 3394650,
  watch: 3999644,
  powerbank: 11031423,
  projector: 31726725,
  charger: 3921700,
  mouse: 15601241,
  speaker: 11103381,
  fan: 3675622,
  kettle: 4108671,
  hoodie: 6595041,
  tee: 9474563,
  shawl: 19814912,
  lipset: 8129904,
  facewash: 3762454
};

export const photoUrl = (kind, w = 640) => `https://images.pexels.com/photos/${PEXELS[kind]}/pexels-photo-${PEXELS[kind]}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${w}&h=${w}`;

const photo = (kind) =>
  `https://images.pexels.com/photos/${PEXELS[kind]}/pexels-photo-${PEXELS[kind]}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=640&h=640`;

export const SEED = [
  { name: 'ব্লুটুথ নয়েজ-ক্যানসেলিং হেডফোন', price: 2990, oldPrice: 3790, category: 'গ্যাজেট', badge: 'best', stock: 18, image: photo('headphones'), art: 'headphones', description: 'ব্লুটুথ ৫.৩, নয়েজ ক্যানসেলেশন, একবার চার্জে প্রায় ৩০ ঘণ্টা। ক্যারি কেস সাথে।' },
  { name: 'স্মার্ট ওয়াচ (অ্যামোলেড ডিসপ্লে)', price: 2490, oldPrice: 2990, category: 'গ্যাজেট', badge: 'trend', stock: 22, image: photo('watch'), art: 'watch', description: 'কল রিসিভ, হার্ট রেট, স্টেপ কাউন্টার। অ্যান্ড্রয়েড আর আইফোন দুটোতেই চলে।' },
  { name: '২০,০০০ mAh পাওয়ার ব্যাংক', price: 1990, oldPrice: 0, category: 'গ্যাজেট', badge: '', stock: 30, image: photo('powerbank'), art: 'powerbank', description: 'দুই পোর্টে একসাথে চার্জ। লোডশেডিংয়ে ফোন, ওয়াইফাই রাউটার চালু রাখার জন্য।' },
  { name: 'পোর্টেবল মিনি প্রজেক্টর', price: 4990, oldPrice: 5990, category: 'গ্যাজেট', badge: 'new', stock: 8, image: photo('projector'), art: 'projector', description: 'ঘরে সিনেমা দেখার জন্য ছোট প্রজেক্টর। ফোন আর পেনড্রাইভ থেকে চলে।' },
  { name: '৬৫W ফাস্ট চার্জার', price: 1290, oldPrice: 0, category: 'গ্যাজেট', badge: '', stock: 45, image: photo('charger'), art: 'charger', description: 'ফোন আর ল্যাপটপ দুটোই চার্জ হয়। টাইপ-সি পোর্ট।' },
  { name: 'ওয়্যারলেস মাউস', price: 450, oldPrice: 590, category: 'গ্যাজেট', badge: '', stock: 60, image: photo('mouse'), art: 'mouse', description: 'নিঃশব্দ ক্লিক, এক এএ ব্যাটারিতে কয়েক মাস চলে।' },
  { name: 'ব্লুটুথ স্পিকার', price: 1690, oldPrice: 1990, category: 'গ্যাজেট', badge: 'trend', stock: 16, image: photo('speaker'), art: 'speaker', description: 'পানি ছিটালে সমস্যা নেই। জোরালো সাউন্ড, ১০ ঘণ্টা ব্যাকআপ।' },
  { name: 'রিচার্জেবল টেবিল ফ্যান', price: 1490, oldPrice: 1790, category: 'ঘর ও রান্না', badge: 'best', stock: 14, image: photo('fan'), art: 'fan', description: 'চার্জ দিয়ে কয়েক ঘণ্টা চলে। বিদ্যুৎ গেলেও গরমে স্বস্তি।' },
  { name: 'ইলেকট্রিক কেটলি', price: 1190, oldPrice: 1490, category: 'ঘর ও রান্না', badge: '', stock: 0, image: photo('kettle'), art: 'kettle', description: 'এক লিটার, পানি ফুটলে নিজে বন্ধ হয়। চা আর নুডলসের জন্য।' },
  { name: 'বাচ্চাদের শীতের হুডি', price: 790, oldPrice: 990, category: 'পোশাক', badge: 'best', stock: 24, image: photo('hoodie'), art: 'hoodie', description: 'ভেতরে নরম ফ্লিস, জিপার দেওয়া। দুই থেকে আট বছরের জন্য। সাইজ না মিললে বদলে দেওয়া হবে।' },
  { name: 'পুরুষদের ফতুয়া', price: 890, oldPrice: 0, category: 'পোশাক', badge: 'new', stock: 35, image: photo('tee'), art: 'tee', description: 'নরম সুতির কাপড়, প্রতিদিন পরার জন্য। M, L, XL সাইজ আছে।' },
  { name: 'উলের শাল', price: 650, oldPrice: 0, category: 'পোশাক', badge: '', stock: 40, image: photo('shawl'), art: 'shawl', description: 'হালকা ওজনের নরম শাল। ছেলে-মেয়ে দুজনেই ব্যবহার করতে পারবেন।' },
  { name: 'লিপ বাম ও লোশন সেট', price: 390, oldPrice: 0, category: 'সৌন্দর্য', badge: 'new', stock: 32, image: photo('lipset'), art: 'lipset', description: 'শীতে ফাটা ঠোঁট আর শুষ্ক ত্বকের জন্য ছোট সেট।' },
  { name: 'ফেস ওয়াশ ও ময়েশ্চারাইজার কম্বো', price: 550, oldPrice: 690, category: 'সৌন্দর্য', badge: '', stock: 28, image: photo('facewash'), art: 'facewash', description: 'প্রতিদিনের যত্নের জন্য দুই পণ্যের কম্বো।' }
];

// ছবির লিংক -> আঁকা ছবির ধরন (লিংক ভাঙলে বদলি ছবি দেখানোর জন্য)
const ART_OF = Object.fromEntries(SEED.map((p) => [p.image, p.art]));
export const fallbackArt = (src) => (ART_OF[src] ? productArt(ART_OF[src]) : '');

// Firestore-এ পণ্য না থাকলে এগুলোই দোকানে দেখায়
export const starterProducts = () => SEED.map((p, i) => ({ ...p, id: 'p' + (i + 1), active: true, createdAt: 1 - i }));
