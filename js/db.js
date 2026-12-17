// ডেটা লেয়ার: Firebase কনফিগ থাকলে Firestore + Auth, না থাকলে ব্রাউজারের localStorage (ডেমো মোড)।
// পরে অন্য ডাটাবেসে (যেমন MySQL) সরাতে চাইলে শুধু এই ফাইলটাই বদলাতে হবে।
import { CONFIG } from './config.js';

export const isDemo = !(CONFIG.firebase && CONFIG.firebase.apiKey);

/* ---------- ডেমো মোডের নমুনা পণ্য ---------- */
const tile = (emoji, bg) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${bg}"/><text x="200" y="240" font-size="150" text-anchor="middle">${emoji}</text></svg>`
  );

const SEED = [
  { name: 'বাচ্চাদের শীতের হুডি', price: 790, oldPrice: 990, category: 'পোশাক', stock: 24, image: tile('🧥', '#F3D9A4'), description: 'ভেতরে নরম ফ্লিস, জিপার দেওয়া। দুই থেকে আট বছরের জন্য। সাইজ না মিললে বদলে দেওয়া হবে।' },
  { name: 'উলের শাল', price: 650, oldPrice: 0, category: 'পোশাক', stock: 40, image: tile('🧣', '#E9C2BC'), description: 'হালকা ওজনের নরম শাল। ছেলে-মেয়ে দুজনেই ব্যবহার করতে পারবেন।' },
  { name: 'ওয়্যারলেস ইয়ারবাড', price: 1190, oldPrice: 1490, category: 'গ্যাজেট', stock: 15, image: tile('🎧', '#BFD8D2'), description: 'ব্লুটুথ ৫.৩, চার্জিং কেসসহ। একবার চার্জে প্রায় পাঁচ ঘণ্টা চলে।' },
  { name: 'ফোন কভার', price: 250, oldPrice: 0, category: 'গ্যাজেট', stock: 60, image: tile('📱', '#D5D9F0'), description: 'শক-প্রুফ সফট কভার। মডেলের নাম অর্ডারের নোটে লিখে দিন।' },
  { name: 'ইলেকট্রিক কেটলি', price: 1490, oldPrice: 1790, category: 'রান্নাঘর', stock: 0, image: tile('☕', '#E6E0C8'), description: 'এক লিটার, অটো বন্ধ হয়। চা, নুডলস আর দুধ গরমের জন্য।' },
  { name: 'লিপ বাম ও লোশন সেট', price: 390, oldPrice: 0, category: 'সৌন্দর্য', stock: 32, image: tile('🧴', '#F0D3E0'), description: 'শীতে ফাটা ঠোঁট আর শুষ্ক ত্বকের জন্য ছোট সেট।' }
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
