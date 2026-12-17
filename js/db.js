// ডেটা লেয়ার: Firebase কনফিগ থাকলে Firestore + Auth, না থাকলে ব্রাউজারের localStorage (ডেমো মোড)।
// পরে অন্য ডাটাবেসে (যেমন MySQL) সরাতে চাইলে শুধু এই ফাইলটাই বদলাতে হবে।
import { CONFIG } from './config.js';

// ?demo=1 দিয়ে পাতা খুললে Firebase ছাড়াই ডেমো দেখা যায় (ওই ট্যাবে মনে থাকে)। ?demo=0 দিলে আবার আসল মোড।
function forcedDemo() {
  try {
    const q = new URLSearchParams(location.search).get('demo');
    if (q === '1') sessionStorage.setItem('kk_force_demo', '1');
    if (q === '0') sessionStorage.removeItem('kk_force_demo');
    return sessionStorage.getItem('kk_force_demo') === '1';
  } catch {
    return false;
  }
}

export const isDemo = !(CONFIG.firebase && CONFIG.firebase.apiKey) || forcedDemo();

/* ---------- নমুনা পণ্য (ডেমো মোড, আর অ্যাডমিনের "নমুনা পণ্য যোগ করুন" বোতাম) ---------- */
const tile = (emoji, c1, c2) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs><rect width="400" height="400" fill="url(#g)"/><ellipse cx="200" cy="318" rx="92" ry="12" fill="#000" opacity=".12"/><text x="200" y="250" font-size="170" text-anchor="middle">${emoji}</text></svg>`
  );

const SEED = [
  { name: 'ব্লুটুথ নয়েজ-ক্যানসেলিং হেডফোন', price: 2990, oldPrice: 3790, category: 'গ্যাজেট', badge: 'best', stock: 18, image: tile('🎧', '#ffffff', '#cfdcff'), description: 'ব্লুটুথ ৫.৩, নয়েজ ক্যানসেলেশন, একবার চার্জে প্রায় ৩০ ঘণ্টা। ক্যারি কেস সাথে।' },
  { name: 'স্মার্ট ওয়াচ (অ্যামোলেড ডিসপ্লে)', price: 2490, oldPrice: 2990, category: 'গ্যাজেট', badge: 'trend', stock: 22, image: tile('⌚', '#ffffff', '#d9d4ff'), description: 'কল রিসিভ, হার্ট রেট, স্টেপ কাউন্টার। অ্যান্ড্রয়েড আর আইফোন দুটোতেই চলে।' },
  { name: '২০,০০০ mAh পাওয়ার ব্যাংক', price: 1990, oldPrice: 0, category: 'গ্যাজেট', badge: '', stock: 30, image: tile('🔋', '#ffffff', '#d3f0df'), description: 'দুই পোর্টে একসাথে চার্জ। লোডশেডিংয়ে ফোন, ওয়াইফাই রাউটার চালু রাখার জন্য।' },
  { name: 'পোর্টেবল মিনি প্রজেক্টর', price: 4990, oldPrice: 5990, category: 'গ্যাজেট', badge: 'new', stock: 8, image: tile('📽️', '#ffffff', '#cde3f5'), description: 'ঘরে সিনেমা দেখার জন্য ছোট প্রজেক্টর। ফোন আর পেনড্রাইভ থেকে চলে।' },
  { name: '৬৫W ফাস্ট চার্জার', price: 1290, oldPrice: 0, category: 'গ্যাজেট', badge: '', stock: 45, image: tile('🔌', '#ffffff', '#ffe9c2'), description: 'ফোন আর ল্যাপটপ দুটোই চার্জ হয়। টাইপ-সি পোর্ট।' },
  { name: 'ওয়্যারলেস মাউস', price: 450, oldPrice: 590, category: 'গ্যাজেট', badge: '', stock: 60, image: tile('🖱️', '#ffffff', '#e1e7f2'), description: 'নিঃশব্দ ক্লিক, এক এএ ব্যাটারিতে কয়েক মাস চলে।' },
  { name: 'ব্লুটুথ স্পিকার', price: 1690, oldPrice: 1990, category: 'গ্যাজেট', badge: 'trend', stock: 16, image: tile('🔊', '#ffffff', '#f6d3d8'), description: 'পানি ছিটালে সমস্যা নেই। জোরালো সাউন্ড, ১০ ঘণ্টা ব্যাকআপ।' },
  { name: 'রিচার্জেবল টেবিল ফ্যান', price: 1490, oldPrice: 1790, category: 'ঘর ও রান্না', badge: 'best', stock: 14, image: tile('🌀', '#ffffff', '#cfeaf0'), description: 'চার্জ দিয়ে কয়েক ঘণ্টা চলে। বিদ্যুৎ গেলেও গরমে স্বস্তি।' },
  { name: 'ইলেকট্রিক কেটলি', price: 1190, oldPrice: 1490, category: 'ঘর ও রান্না', badge: '', stock: 0, image: tile('☕', '#ffffff', '#ece3cf'), description: 'এক লিটার, পানি ফুটলে নিজে বন্ধ হয়। চা আর নুডলসের জন্য।' },
  { name: 'বাচ্চাদের শীতের হুডি', price: 790, oldPrice: 990, category: 'পোশাক', badge: 'best', stock: 24, image: tile('🧥', '#ffffff', '#f7dfae'), description: 'ভেতরে নরম ফ্লিস, জিপার দেওয়া। দুই থেকে আট বছরের জন্য। সাইজ না মিললে বদলে দেওয়া হবে।' },
  { name: 'পুরুষদের ফতুয়া', price: 890, oldPrice: 0, category: 'পোশাক', badge: 'new', stock: 35, image: tile('👕', '#ffffff', '#cfe0f7'), description: 'নরম সুতির কাপড়, প্রতিদিন পরার জন্য। M, L, XL সাইজ আছে।' },
  { name: 'উলের শাল', price: 650, oldPrice: 0, category: 'পোশাক', badge: '', stock: 40, image: tile('🧣', '#ffffff', '#f3cfc8'), description: 'হালকা ওজনের নরম শাল। ছেলে-মেয়ে দুজনেই ব্যবহার করতে পারবেন।' },
  { name: 'লিপ বাম ও লোশন সেট', price: 390, oldPrice: 0, category: 'সৌন্দর্য', badge: 'new', stock: 32, image: tile('🧴', '#ffffff', '#f6d6e6'), description: 'শীতে ফাটা ঠোঁট আর শুষ্ক ত্বকের জন্য ছোট সেট।' },
  { name: 'ফেস ওয়াশ ও ময়েশ্চারাইজার কম্বো', price: 550, oldPrice: 690, category: 'সৌন্দর্য', badge: '', stock: 28, image: tile('🧼', '#ffffff', '#d6f0ea'), description: 'প্রতিদিনের যত্নের জন্য দুই পণ্যের কম্বো।' }
];

const LS = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* স্টোরেজ ভরে গেলে বা বন্ধ থাকলে চুপচাপ এড়িয়ে যাই */
    }
  }
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Firebase (শুধু দরকার হলে লোড হয়) ---------- */
const FB_VERSION = '10.14.1';
let fbPromise;
function fb() {
  if (!fbPromise) {
    const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
    fbPromise = Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-firestore.js'),
      import(base + 'firebase-auth.js')
    ]).then(([app, fs, au]) => {
      const a = app.initializeApp(CONFIG.firebase);
      return { fs, au, db: fs.getFirestore(a), auth: au.getAuth(a) };
    });
  }
  return fbPromise;
}

/* ---------- পণ্য ---------- */
export async function getProducts() {
  if (isDemo) {
    let list = LS.get('kk_products', null);
    if (!list) {
      list = SEED.map((p, i) => ({ ...p, id: 'p' + (i + 1), active: true, createdAt: Date.now() - i * 1000 }));
      LS.set('kk_products', list);
    }
    return list;
  }
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, 'products'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function saveProduct(p) {
  const data = { ...p };
  delete data.id;
  if (isDemo) {
    const list = await getProducts();
    if (p.id) {
      const i = list.findIndex((x) => x.id === p.id);
      if (i >= 0) list[i] = { ...list[i], ...data, id: p.id };
    } else {
      list.unshift({ ...data, id: uid(), createdAt: Date.now() });
    }
    LS.set('kk_products', list);
    return;
  }
  const { fs, db } = await fb();
  if (p.id) await fs.setDoc(fs.doc(db, 'products', p.id), data, { merge: true });
  else await fs.addDoc(fs.collection(db, 'products'), { ...data, createdAt: Date.now() });
}

// অ্যাডমিনের "নমুনা পণ্য যোগ করুন" বোতাম: খালি দোকানে একসাথে অনেক পণ্য ঢোকায়
export async function seedProducts() {
  for (const p of SEED) await saveProduct({ ...p, active: true });
}

export async function deleteProduct(id) {
  if (isDemo) {
    LS.set('kk_products', (await getProducts()).filter((x) => x.id !== id));
    return;
  }
  const { fs, db } = await fb();
  await fs.deleteDoc(fs.doc(db, 'products', id));
}

/* ---------- অর্ডার ---------- */
export async function placeOrder(order) {
  if (isDemo) {
    const list = LS.get('kk_orders', []);
    list.unshift(order);
    LS.set('kk_orders', list);
    return;
  }
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'orders', order.orderId), order);
}

export async function getOrders() {
  if (isDemo) return LS.get('kk_orders', []);
  const { fs, db } = await fb();
  const q = fs.query(fs.collection(db, 'orders'), fs.orderBy('createdAt', 'desc'));
  const snap = await fs.getDocs(q);
  return snap.docs.map((d) => ({ orderId: d.id, ...d.data() }));
}

export async function updateOrderStatus(orderId, status) {
  if (isDemo) {
    const list = LS.get('kk_orders', []);
    const o = list.find((x) => x.orderId === orderId);
    if (o) o.status = status;
    LS.set('kk_orders', list);
    return;
  }
  const { fs, db } = await fb();
  await fs.updateDoc(fs.doc(db, 'orders', orderId), { status });
}

/* ---------- অ্যাডমিন লগইন ---------- */
const listeners = new Set();
const demoUser = () => {
  try {
    return sessionStorage.getItem('kk_admin') ? { email: 'demo' } : null;
  } catch {
    return null;
  }
};

export function onAuth(cb) {
  if (isDemo) {
    listeners.add(cb);
    cb(demoUser());
    return;
  }
  fb().then(({ au, auth }) => au.onAuthStateChanged(auth, cb));
}

export async function login(email, password) {
  if (isDemo) {
    if (password !== CONFIG.demoAdminPassword) throw new Error('পাসওয়ার্ড মেলেনি।');
    try {
      sessionStorage.setItem('kk_admin', '1');
    } catch {
      /* ignore */
    }
    listeners.forEach((cb) => cb(demoUser()));
    return;
  }
  const { au, auth } = await fb();
  try {
    await au.signInWithEmailAndPassword(auth, email, password);
  } catch {
    throw new Error('ইমেইল বা পাসওয়ার্ড মেলেনি।');
  }
}

export async function logout() {
  if (isDemo) {
    try {
      sessionStorage.removeItem('kk_admin');
    } catch {
      /* ignore */
    }
    listeners.forEach((cb) => cb(null));
    return;
  }
  const { au, auth } = await fb();
  await au.signOut(auth);
}
