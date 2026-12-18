// ডেটা লেয়ার: Firebase কনফিগ থাকলে Firestore + Auth, না থাকলে ব্রাউজারের localStorage (ডেমো মোড)।
// পরে অন্য ডাটাবেসে (যেমন MySQL) সরাতে চাইলে শুধু এই ফাইলটাই বদলাতে হবে।
import { CONFIG } from './config.js';
import { productArt } from './art.js';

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
const SEED = [
  { name: 'ব্লুটুথ নয়েজ-ক্যানসেলিং হেডফোন', price: 2990, oldPrice: 3790, category: 'গ্যাজেট', badge: 'best', stock: 18, image: productArt('headphones'), description: 'ব্লুটুথ ৫.৩, নয়েজ ক্যানসেলেশন, একবার চার্জে প্রায় ৩০ ঘণ্টা। ক্যারি কেস সাথে।' },
  { name: 'স্মার্ট ওয়াচ (অ্যামোলেড ডিসপ্লে)', price: 2490, oldPrice: 2990, category: 'গ্যাজেট', badge: 'trend', stock: 22, image: productArt('watch'), description: 'কল রিসিভ, হার্ট রেট, স্টেপ কাউন্টার। অ্যান্ড্রয়েড আর আইফোন দুটোতেই চলে।' },
  { name: '২০,০০০ mAh পাওয়ার ব্যাংক', price: 1990, oldPrice: 0, category: 'গ্যাজেট', badge: '', stock: 30, image: productArt('powerbank'), description: 'দুই পোর্টে একসাথে চার্জ। লোডশেডিংয়ে ফোন, ওয়াইফাই রাউটার চালু রাখার জন্য।' },
  { name: 'পোর্টেবল মিনি প্রজেক্টর', price: 4990, oldPrice: 5990, category: 'গ্যাজেট', badge: 'new', stock: 8, image: productArt('projector'), description: 'ঘরে সিনেমা দেখার জন্য ছোট প্রজেক্টর। ফোন আর পেনড্রাইভ থেকে চলে।' },
  { name: '৬৫W ফাস্ট চার্জার', price: 1290, oldPrice: 0, category: 'গ্যাজেট', badge: '', stock: 45, image: productArt('charger'), description: 'ফোন আর ল্যাপটপ দুটোই চার্জ হয়। টাইপ-সি পোর্ট।' },
  { name: 'ওয়্যারলেস মাউস', price: 450, oldPrice: 590, category: 'গ্যাজেট', badge: '', stock: 60, image: productArt('mouse'), description: 'নিঃশব্দ ক্লিক, এক এএ ব্যাটারিতে কয়েক মাস চলে।' },
  { name: 'ব্লুটুথ স্পিকার', price: 1690, oldPrice: 1990, category: 'গ্যাজেট', badge: 'trend', stock: 16, image: productArt('speaker'), description: 'পানি ছিটালে সমস্যা নেই। জোরালো সাউন্ড, ১০ ঘণ্টা ব্যাকআপ।' },
  { name: 'রিচার্জেবল টেবিল ফ্যান', price: 1490, oldPrice: 1790, category: 'ঘর ও রান্না', badge: 'best', stock: 14, image: productArt('fan'), description: 'চার্জ দিয়ে কয়েক ঘণ্টা চলে। বিদ্যুৎ গেলেও গরমে স্বস্তি।' },
  { name: 'ইলেকট্রিক কেটলি', price: 1190, oldPrice: 1490, category: 'ঘর ও রান্না', badge: '', stock: 0, image: productArt('kettle'), description: 'এক লিটার, পানি ফুটলে নিজে বন্ধ হয়। চা আর নুডলসের জন্য।' },
  { name: 'বাচ্চাদের শীতের হুডি', price: 790, oldPrice: 990, category: 'পোশাক', badge: 'best', stock: 24, image: productArt('hoodie'), description: 'ভেতরে নরম ফ্লিস, জিপার দেওয়া। দুই থেকে আট বছরের জন্য। সাইজ না মিললে বদলে দেওয়া হবে।' },
  { name: 'পুরুষদের ফতুয়া', price: 890, oldPrice: 0, category: 'পোশাক', badge: 'new', stock: 35, image: productArt('tee'), description: 'নরম সুতির কাপড়, প্রতিদিন পরার জন্য। M, L, XL সাইজ আছে।' },
  { name: 'উলের শাল', price: 650, oldPrice: 0, category: 'পোশাক', badge: '', stock: 40, image: productArt('shawl'), description: 'হালকা ওজনের নরম শাল। ছেলে-মেয়ে দুজনেই ব্যবহার করতে পারবেন।' },
  { name: 'লিপ বাম ও লোশন সেট', price: 390, oldPrice: 0, category: 'সৌন্দর্য', badge: 'new', stock: 32, image: productArt('lipset'), description: 'শীতে ফাটা ঠোঁট আর শুষ্ক ত্বকের জন্য ছোট সেট।' },
  { name: 'ফেস ওয়াশ ও ময়েশ্চারাইজার কম্বো', price: 550, oldPrice: 690, category: 'সৌন্দর্য', badge: '', stock: 28, image: productArt('facewash'), description: 'প্রতিদিনের যত্নের জন্য দুই পণ্যের কম্বো।' }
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
  await seedCoupons();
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

/* ======================================================================
   কাস্টমার অ্যাকাউন্ট (ডেমো মোডে ব্রাউজারে, আসল মোডে Firebase Auth + Firestore)
   ====================================================================== */
const userListeners = new Set();

const sha = async (s) => {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return btoa(unescape(encodeURIComponent(s)));
  }
};

const demoSession = () => LS.get('kk_session', null);
const notifyUsers = () => userListeners.forEach((cb) => cb(demoSession()));
const toUser = (u) => (u ? { uid: u.uid, email: u.email || '', name: u.displayName || '', photo: u.photoURL || '' } : null);

const AUTH_ERRORS = {
  'auth/email-already-in-use': 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।',
  'auth/invalid-email': 'ইমেইলটি ঠিক নেই।',
  'auth/weak-password': 'পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।',
  'auth/invalid-credential': 'ইমেইল বা পাসওয়ার্ড মেলেনি।',
  'auth/user-not-found': 'ইমেইল বা পাসওয়ার্ড মেলেনি।',
  'auth/wrong-password': 'ইমেইল বা পাসওয়ার্ড মেলেনি।',
  'auth/too-many-requests': 'অনেকবার ভুল হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
  'auth/popup-closed-by-user': 'Google লগইন বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।',
  'auth/network-request-failed': 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
  'auth/unauthorized-domain': 'এই সাইটের ঠিকানা Firebase-এর Authorized domains-এ যোগ করা নেই।',
  'auth/operation-not-allowed': 'Firebase-এ এই লগইন পদ্ধতি চালু করা নেই।'
};
const authError = (e) => new Error(AUTH_ERRORS[e?.code] || 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।');

export function onUser(cb) {
  if (isDemo) {
    userListeners.add(cb);
    cb(demoSession());
    return;
  }
  fb().then(({ au, auth }) => au.onAuthStateChanged(auth, (u) => cb(toUser(u))));
}

export async function registerUser({ name, email, password }) {
  email = String(email).trim().toLowerCase();
  if (password.length < 6) throw new Error('পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।');
  if (isDemo) {
    const users = LS.get('kk_users', {});
    if (users[email]) throw new Error('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।');
    const user = { uid: 'u' + uid(), email, name };
    users[email] = { ...user, hash: await sha(password) };
    LS.set('kk_users', users);
    LS.set('kk_session', user);
    notifyUsers();
    return;
  }
  const { fs, au, db, auth } = await fb();
  try {
    const cred = await au.createUserWithEmailAndPassword(auth, email, password);
    await au.updateProfile(cred.user, { displayName: name });
    await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name, email, createdAt: Date.now() }, { merge: true });
  } catch (e) {
    throw authError(e);
  }
}

export async function loginUser(email, password) {
  email = String(email).trim().toLowerCase();
  if (isDemo) {
    const rec = LS.get('kk_users', {})[email];
    if (!rec || rec.hash !== (await sha(password))) throw new Error('ইমেইল বা পাসওয়ার্ড মেলেনি।');
    LS.set('kk_session', { uid: rec.uid, email: rec.email, name: rec.name });
    notifyUsers();
    return;
  }
  const { au, auth } = await fb();
  try {
    await au.signInWithEmailAndPassword(auth, email, password);
  } catch (e) {
    throw authError(e);
  }
}

export async function googleLogin() {
  if (isDemo) throw new Error('ডেমো মোডে Google লগইন চলে না।');
  const { fs, au, db, auth } = await fb();
  try {
    const cred = await au.signInWithPopup(auth, new au.GoogleAuthProvider());
    await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name: cred.user.displayName || '', email: cred.user.email || '' }, { merge: true });
  } catch (e) {
    throw authError(e);
  }
}

export async function resetPassword(email) {
  if (isDemo) throw new Error('ডেমো মোডে ইমেইল যায় না। আসল মোডে এই বোতামে রিসেট লিংক ইমেইলে যাবে।');
  const { au, auth } = await fb();
  try {
    await au.sendPasswordResetEmail(auth, String(email).trim());
  } catch (e) {
    throw authError(e);
  }
}

export async function logoutUser() {
  if (isDemo) {
    try {
      localStorage.removeItem('kk_session');
    } catch {
      /* ignore */
    }
    notifyUsers();
    return;
  }
  const { au, auth } = await fb();
  await au.signOut(auth);
}

/* ---------- প্রোফাইল: নাম, ফোন, ছবি, ঠিকানা, উইশলিস্ট ---------- */
export async function getProfile(userId) {
  if (isDemo) return LS.get('kk_profile_' + userId, {});
  const { fs, db } = await fb();
  const snap = await fs.getDoc(fs.doc(db, 'users', userId));
  return snap.exists() ? snap.data() : {};
}

export async function saveProfile(userId, data) {
  if (isDemo) {
    LS.set('kk_profile_' + userId, { ...LS.get('kk_profile_' + userId, {}), ...data });
    const s = demoSession();
    if (s && s.uid === userId && data.name) {
      LS.set('kk_session', { ...s, name: data.name });
      const users = LS.get('kk_users', {});
      if (users[s.email]) users[s.email].name = data.name;
      LS.set('kk_users', users);
      notifyUsers();
    }
    return;
  }
  const { fs, au, db, auth } = await fb();
  await fs.setDoc(fs.doc(db, 'users', userId), data, { merge: true });
  if (data.name && auth.currentUser) await au.updateProfile(auth.currentUser, { displayName: data.name });
}

/* ---------- নিজের অর্ডার ---------- */
export async function getMyOrders(userId) {
  let list;
  if (isDemo) list = LS.get('kk_orders', []).filter((o) => o.uid === userId);
  else {
    const { fs, db } = await fb();
    const snap = await fs.getDocs(fs.query(fs.collection(db, 'orders'), fs.where('uid', '==', userId)));
    list = snap.docs.map((d) => ({ orderId: d.id, ...d.data() }));
  }
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

// শুধু "নতুন" অবস্থার নিজের অর্ডার বাতিল করা যায় (Firestore নিয়মেও একই শর্ত)
export async function cancelMyOrder(orderId, userId) {
  if (isDemo) {
    const list = LS.get('kk_orders', []);
    const o = list.find((x) => x.orderId === orderId && x.uid === userId);
    if (!o || o.status !== 'new') throw new Error('এই অর্ডার আর বাতিল করা যাবে না।');
    o.status = 'cancelled';
    o.cancelledAt = Date.now();
    LS.set('kk_orders', list);
    return;
  }
  const { fs, db } = await fb();
  try {
    await fs.updateDoc(fs.doc(db, 'orders', orderId), { status: 'cancelled', cancelledAt: Date.now() });
  } catch {
    throw new Error('এই অর্ডার আর বাতিল করা যাবে না।');
  }
}

/* ---------- কুপন ---------- */
const DEMO_COUPONS = [
  { code: 'WELCOME10', type: 'percent', value: 10, min: 1000, active: true, note: '১,০০০ টাকার ওপরে ১০% ছাড়' },
  { code: 'SHIP50', type: 'flat', value: 50, min: 500, active: true, note: '৫০০ টাকার ওপরে ৫০ টাকা ছাড়' }
];

export async function getCoupons() {
  if (isDemo) return DEMO_COUPONS;
  try {
    const { fs, db } = await fb();
    const snap = await fs.getDocs(fs.collection(db, 'coupons'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((c) => c.active !== false);
  } catch {
    return [];
  }
}

export async function seedCoupons() {
  if (isDemo) return;
  const { fs, db } = await fb();
  for (const c of DEMO_COUPONS) await fs.setDoc(fs.doc(db, 'coupons', c.code), c);
}
