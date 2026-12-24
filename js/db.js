// ডেটা লেয়ার: Firebase কনফিগ থাকলে Firestore + Auth, না থাকলে ব্রাউজারের localStorage (ডেমো মোড)।
// পরে অন্য ডাটাবেসে (যেমন MySQL) সরাতে চাইলে শুধু এই ফাইলটাই বদলাতে হবে।
import { addressProblems } from './addresscheck.js?v=20261224201622';
import { newSupportId } from './sid.js?v=20261224201622';
import { CONFIG } from './config.js?v=20261224201622';
import { SEED, starterProducts } from './catalog.js?v=20261224201622';
import { loadFeeds } from './feeds.js?v=20261224201622';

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
const PCACHE = 'kk_pcache2';

function demoProducts() {
  let list = LS.get('kk_products2', null);
  if (!list) {
    list = starterProducts();
    LS.set('kk_products2', list);
  }
  return list;
}

// আগের বার যা আনা হয়েছিল তাই সঙ্গে সঙ্গে দেয়, যাতে পাতা খুলেই পণ্য দেখা যায় (নতুন তালিকা পরে আসে)
export function cachedProducts() {
  if (isDemo) return demoProducts();
  return LS.get(PCACHE, null) || starterProducts();
}

// raw = true হলে ডেটাবেসে যা আছে ঠিক তাই (অ্যাডমিনের জন্য), না হলে খালি থাকলে শুরুর তালিকা
export async function getProducts(raw = false) {
  if (isDemo) return demoProducts();
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, 'products'));
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (raw) return list;
  const extra = await loadFeeds().catch(() => []);
  const result = [...(list.length ? list : starterProducts()), ...extra];
  LS.set(PCACHE, result);
  return result;
}

const dropCache = () => {
  try {
    localStorage.removeItem(PCACHE);
  } catch {
    /* ignore */
  }
};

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
    LS.set('kk_products2', list);
    return;
  }
  const { fs, db } = await fb();
  dropCache();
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
    LS.set('kk_products2', (await getProducts()).filter((x) => x.id !== id));
    return;
  }
  const { fs, db } = await fb();
  dropCache();
  await fs.deleteDoc(fs.doc(db, 'products', id));
}

/* ---------- অর্ডার ---------- */

/* ---------- webhooks: tell other websites or APIs about shop events (set up in /admin/ > Integrations) ---------- */
export async function sendHook(h, event, data) {
  const body = JSON.stringify({ event, shop: CONFIG.siteName || 'Kenakata', time: new Date().toISOString(), data });
  const withHeader = !!(h.headerName && h.headerValue);
  const res = await fetch(h.url, {
    method: 'POST',
    mode: withHeader ? 'cors' : 'no-cors', // no-cors cannot read the answer but never needs the other site to allow us
    keepalive: true,
    headers: withHeader ? { 'Content-Type': 'application/json', [h.headerName]: h.headerValue } : { 'Content-Type': 'text/plain' },
    body
  });
  return withHeader ? { ok: res.ok, status: res.status } : { ok: true, status: 0 };
}
export function fireHooks(event, data) {
  try {
    const list = (cachedSettings().integrations || []).filter((h) => h && h.enabled !== false && h.url && (h.events || []).includes(event));
    list.forEach((h) => sendHook(h, event, data).catch(() => {}));
  } catch {
    /* hooks must never break an order */
  }
}

// Telegram alert through our own server. The order is already saved, so a failure here is ignored.
function tell(path, data) {
  const s = cachedSettings();
  if (s.tgAlerts && /^https:\/\//.test(s.serverUrl || '')) fetch(s.serverUrl + path, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) }).catch(() => {});
}

function alertServer(order) {
  const s = cachedSettings();
  if (s.tgAlerts && /^https:\/\//.test(s.serverUrl || '')) fetch(s.serverUrl + '/notify/order', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ ...order, page: location.pathname, check: addressProblems(order).join(' ') }) }).catch(() => {});
}

export async function placeOrder(order) {
  if (isDemo) {
    const list = LS.get('kk_orders', []);
    list.unshift(order);
    LS.set('kk_orders', list);
    fireHooks('order.created', order);
    return;
  }
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'orders', order.orderId), order);
  if (order.coupon) fs.setDoc(fs.doc(db, 'couponUse', order.coupon), { n: fs.increment(1) }, { merge: true }).catch(() => {});
  fireHooks('order.created', order);
  alertServer(order);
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
  fb()
    .then(({ au, auth }) => au.onAuthStateChanged(auth, (u) => cb(toUser(u))))
    .catch((err) => console.warn('লগইন অবস্থা জানা যায়নি (নেটওয়ার্ক?)', err));
}

export async function registerUser({ name, email, password, phone = '' }) {
  email = String(email).trim().toLowerCase();
  if (password.length < 6) throw new Error('পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।');
  if (isDemo) {
    const users = LS.get('kk_users', {});
    if (users[email]) throw new Error('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।');
    const user = { uid: 'u' + uid(), email, name };
    users[email] = { ...user, hash: await sha(password) };
    if (phone) LS.set('kk_profile_' + user.uid, { name, phone });
    LS.set('kk_users', users);
    LS.set('kk_session', user);
    notifyUsers();
    return;
  }
  const { fs, au, db, auth } = await fb();
  try {
    const cred = await au.createUserWithEmailAndPassword(auth, email, password);
    await au.updateProfile(cred.user, { displayName: name });
    await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name, email, phone, createdAt: Date.now() }, { merge: true });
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

export async function changeEmail(newEmail, password) {
  newEmail = String(newEmail).trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(newEmail)) throw new Error('সঠিক ইমেইল দিন।');
  if (isDemo) {
    const s = demoSession();
    const users = LS.get('kk_users', {});
    const rec = s && users[s.email];
    if (!rec || rec.hash !== (await sha(password))) throw new Error('পাসওয়ার্ড মেলেনি।');
    if (users[newEmail]) throw new Error('এই ইমেইল আগেই ব্যবহার হচ্ছে।');
    delete users[s.email];
    users[newEmail] = { ...rec, email: newEmail };
    LS.set('kk_users', users);
    LS.set('kk_session', { ...s, email: newEmail });
    notifyUsers();
    return;
  }
  const { fs, au, db, auth } = await fb();
  const u = auth.currentUser;
  if (!u) throw new Error('আগে লগইন করুন।');
  try {
    await au.reauthenticateWithCredential(u, au.EmailAuthProvider.credential(u.email, password));
    await au.updateEmail(u, newEmail);
    await fs.setDoc(fs.doc(db, 'users', u.uid), { email: newEmail }, { merge: true });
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
// Gives the account its support ID the first time, and never changes it afterwards.
export async function ensureSupportId(userId) {
  if (isDemo) {
    const p = LS.get('kk_profile_' + userId, {});
    if (!p.supportId) LS.set('kk_profile_' + userId, { ...p, supportId: newSupportId() });
    return LS.get('kk_profile_' + userId, {}).supportId;
  }
  const { fs, db } = await fb();
  const ref = fs.doc(db, 'users', userId);
  return fs.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists() && snap.data().supportId) return snap.data().supportId;
    const supportId = newSupportId();
    tx.set(ref, { supportId }, { merge: true });
    return supportId;
  });
}
export async function getProfile(userId) {
  if (isDemo) return LS.get('kk_profile_' + userId, {});
  const { fs, db } = await fb();
  const snap = await fs.getDoc(fs.doc(db, 'users', userId));
  return snap.exists() ? snap.data() : {};
}

// live updates of the signed-in user's document (cart, wishlist) so two devices stay in step
export function watchProfile(userId, cb) {
  if (isDemo) return () => {};
  let off = () => {};
  let dead = false;
  fb()
    .then(({ fs, db }) => {
      if (dead) return;
      off = fs.onSnapshot(fs.doc(db, 'users', userId), { includeMetadataChanges: false }, (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        cb(snap.exists() ? snap.data() : {});
      }, () => {});
    })
    .catch(() => {});
  return () => {
    dead = true;
    off();
  };
}

/* ---------- site settings (admin controlled) and public wishlist counts ---------- */
export const DEFAULT_SETTINGS = { showWishCount: true };
// Values saved from the admin panel replace the defaults in config.js (delivery, payment numbers, notices, contact).
export function applySettings(st) {
  if (!st) return;
  if (st.deliveryDhaka !== undefined && st.deliveryDhaka !== '') CONFIG.delivery = { ...CONFIG.delivery, dhaka: Number(st.deliveryDhaka) || 0 };
  if (st.deliveryOutside !== undefined && st.deliveryOutside !== '') CONFIG.delivery = { ...CONFIG.delivery, outside: Number(st.deliveryOutside) || 0 };
  if (Array.isArray(st.notices) && st.notices.some(Boolean)) CONFIG.notices = st.notices;
  if (typeof st.payOnline === 'boolean') CONFIG.payment = { ...CONFIG.payment, online: st.payOnline };
  if (Array.isArray(st.payMethods) && st.payMethods.length) CONFIG.payment = { ...CONFIG.payment, methods: st.payMethods };
  if (st.gateway && typeof st.gateway === 'object') CONFIG.payment = { ...CONFIG.payment, gateway: st.gateway };
  if (Array.isArray(st.feeds)) CONFIG.feeds = st.feeds.filter((f) => f && f.url && f.enabled !== false);
  ['siteName', 'hotline', 'email', 'whatsapp', 'address'].forEach((k) => { if (st[k]) CONFIG[k] = st[k]; });
  brandPage(st);
}
// The shop's own name on the browser tab and its own tab icon, on every page.
const OLD_NAME = CONFIG.siteName;
export const safeImage = (u) => (/^(data:image\/|https:\/\/)[^"'<>\s]+$/.test(u || '') ? u : '');
function brandPage(st) {
  if (typeof document === 'undefined') return;
  const was = new RegExp(`${OLD_NAME}|কেনাকাটা|Kenakata`, 'g');
  if (st.siteName) document.title = document.title.replace(was, () => st.siteName);
  const icon = safeImage(st.favicon);
  const link = icon && document.querySelector('link[rel="icon"]');
  if (link) { link.removeAttribute('type'); link.href = icon; }
}
export const cachedSettings = () => ({ ...DEFAULT_SETTINGS, ...LS.get('kk_settings', {}) });
try { applySettings(LS.get('kk_settings', {})); } catch { /* ignore */ }
export const cachedWishCounts = () => LS.get('kk_wc', {});

export async function getSettings() {
  if (isDemo) return cachedSettings();
  const { fs, db } = await fb();
  const snap = await fs.getDoc(fs.doc(db, 'settings', 'site'));
  const s = { ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) };
  LS.set('kk_settings', s);
  applySettings(s);
  try { dispatchEvent(new Event('kk:settings')); } catch { /* ignore */ }
  return s;
}
export async function saveSettings(patch) {
  const next = { ...cachedSettings(), ...patch };
  LS.set('kk_settings', next);
  if (isDemo) return next;
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'settings', 'site'), patch, { merge: true });
  return next;
}
export async function getWishCounts() {
  if (isDemo) return cachedWishCounts();
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, 'wishCounts'));
  const m = {};
  snap.docs.forEach((d) => (m[d.id] = Math.max(0, Number(d.data().n) || 0)));
  LS.set('kk_wc', m);
  return m;
}
export async function bumpWish(productId, delta) {
  const m = cachedWishCounts();
  m[productId] = Math.max(0, (Number(m[productId]) || 0) + delta);
  LS.set('kk_wc', m);
  if (isDemo) return;
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'wishCounts', productId), { n: fs.increment(delta) }, { merge: true });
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
    tell('/notify/cancel', { orderId });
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
  if (isDemo) {
    const orders = LS.get('kk_orders', []).filter((o) => !['cancelled', 'returned'].includes(o.status));
    return (LS.get('kk_coupons_admin', null) || DEMO_COUPONS).filter((c) => c.active !== false).map((c) => ({ ...c, used: orders.filter((o) => o.coupon === c.code).length }));
  }
  try {
    const { fs, db } = await fb();
    const snap = await fs.getDocs(fs.collection(db, 'coupons'));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((c) => c.active !== false);
    // how often a limited coupon has been used is counted apart, because customers cannot read orders
    for (const c of list.filter((x) => x.limit)) {
      try { c.used = (await fs.getDoc(fs.doc(db, 'couponUse', c.code))).data()?.n || 0; } catch { c.used = 0; }
    }
    return list;
  } catch {
    return [];
  }
}

export async function seedCoupons() {
  if (isDemo) return;
  const { fs, db } = await fb();
  for (const c of DEMO_COUPONS) await fs.setDoc(fs.doc(db, 'coupons', c.code), c);
}

/* ---------- সহায়তা: ক্রেতার বার্তা ---------- */
export async function sendMessage(msg) {
  const data = { ...msg, createdAt: Date.now() };
  if (isDemo) {
    const list = LS.get('kk_messages', []);
    list.unshift(data);
    LS.set('kk_messages', list);
    fireHooks('message.created', data);
    return;
  }
  const { fs, db } = await fb();
  await fs.addDoc(fs.collection(db, 'messages'), data);
  fireHooks('message.created', data);
  tell('/notify/message', { name: data.name, phone: data.phone, text: data.text });
}


/* ======================================================================
   Admin helpers (used by /admin/)
   ====================================================================== */
// Short-lived login proof for our own server. Empty in demo mode.
export async function idToken() {
  if (isDemo) return '';
  const { auth } = await fb();
  return auth.currentUser ? auth.currentUser.getIdToken() : '';
}
export const adminEmailOk = (email) => !CONFIG.adminEmail || String(email || '').toLowerCase() === String(CONFIG.adminEmail).toLowerCase();

export async function getAllSettings() {
  if (isDemo) return cachedSettings();
  const { fs, db } = await fb();
  const snap = await fs.getDoc(fs.doc(db, 'settings', 'site'));
  const st = { ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) };
  LS.set('kk_settings', st);
  return st;
}

export async function updateOrder(orderId, patch) {
  if (isDemo) {
    const list = LS.get('kk_orders', []);
    const o = list.find((x) => x.orderId === orderId);
    if (o) Object.assign(o, patch);
    LS.set('kk_orders', list);
    return;
  }
  const { fs, db } = await fb();
  await fs.updateDoc(fs.doc(db, 'orders', orderId), patch);
}

export async function deleteOrder(orderId) {
  if (isDemo) {
    LS.set('kk_orders', LS.get('kk_orders', []).filter((x) => x.orderId !== orderId));
    return;
  }
  const { fs, db } = await fb();
  await fs.deleteDoc(fs.doc(db, 'orders', orderId));
}

export async function getUsers() {
  if (isDemo) return Object.values(LS.get('kk_users', {})).map((u) => ({ uid: u.uid || u.id, name: u.name, email: u.email, phone: u.phone, supportId: LS.get('kk_profile_' + u.uid, {}).supportId }));
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, 'users'));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export async function adminGetCoupons() {
  if (isDemo) return LS.get('kk_coupons_admin', null) || DEMO_COUPONS;
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, 'coupons'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function saveCoupon(c) {
  const code = String(c.code || '').trim().toUpperCase();
  const data = { code, type: c.type === 'flat' ? 'flat' : 'percent', value: Number(c.value) || 0, min: Number(c.min) || 0, maxDiscount: Number(c.maxDiscount) || 0, expires: String(c.expires || '').slice(0, 10), limit: Math.max(0, Math.round(Number(c.limit) || 0)), active: c.active !== false, note: c.note || '' };
  if (isDemo) {
    const list = (LS.get('kk_coupons_admin', null) || DEMO_COUPONS).filter((x) => x.code !== code);
    list.unshift(data);
    LS.set('kk_coupons_admin', list);
    return;
  }
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'coupons', code), data);
}
// the admin sets each counter right from the real orders (a cancelled order gives its use back)
export async function setCouponUse(code, n) {
  if (isDemo) return;
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'couponUse', code), { n });
}
export async function deleteCoupon(code) {
  if (isDemo) {
    LS.set('kk_coupons_admin', (LS.get('kk_coupons_admin', null) || DEMO_COUPONS).filter((x) => x.code !== code));
    return;
  }
  const { fs, db } = await fb();
  await fs.deleteDoc(fs.doc(db, 'coupons', code));
}

export async function getMessages() {
  if (isDemo) return LS.get('kk_messages', []).map((m) => ({ id: String(m.createdAt), ...m }));
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, 'messages'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export async function updateMessage(id, patch) {
  if (isDemo) {
    const list = LS.get('kk_messages', []);
    const i = list.findIndex((m) => String(m.createdAt) === id);
    if (i >= 0) Object.assign(list[i], patch);
    LS.set('kk_messages', list);
    return;
  }
  const { fs, db } = await fb();
  await fs.updateDoc(fs.doc(db, 'messages', id), patch);
}
export async function deleteMessage(id) {
  if (isDemo) {
    LS.set('kk_messages', LS.get('kk_messages', []).filter((m) => String(m.createdAt) !== id));
    return;
  }
  const { fs, db } = await fb();
  await fs.deleteDoc(fs.doc(db, 'messages', id));
}


/* Generic admin collections (calls, notes, stock history, suppliers, warehouses, purchases ...) */
export async function colList(name) {
  if (isDemo) return LS.get('kk_col_' + name, []);
  const { fs, db } = await fb();
  const snap = await fs.getDocs(fs.collection(db, name));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function colSave(name, id, data) {
  const clean = { ...data };
  delete clean.id;
  if (isDemo) {
    const list = LS.get('kk_col_' + name, []);
    const key = id || uid();
    const i = list.findIndex((x) => x.id === key);
    if (i >= 0) list[i] = { ...list[i], ...clean, id: key };
    else list.unshift({ ...clean, id: key });
    LS.set('kk_col_' + name, list);
    return key;
  }
  const { fs, db } = await fb();
  if (id) {
    await fs.setDoc(fs.doc(db, name, id), clean, { merge: true });
    return id;
  }
  const ref = await fs.addDoc(fs.collection(db, name), clean);
  return ref.id;
}
export async function colDelete(name, id) {
  if (isDemo) {
    LS.set('kk_col_' + name, LS.get('kk_col_' + name, []).filter((x) => x.id !== id));
    return;
  }
  const { fs, db } = await fb();
  await fs.deleteDoc(fs.doc(db, name, id));
}

/* Reviews (shown only after the admin approves) and search misses */
export async function getReviews(productId) {
  if (isDemo) return LS.get('kk_col_reviews', []).filter((r) => r.productId === productId && r.status === 'approved');
  try {
    const { fs, db } = await fb();
    const snap = await fs.getDocs(fs.query(fs.collection(db, 'reviews'), fs.where('productId', '==', productId), fs.where('status', '==', 'approved')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}
export async function getRatings() {
  let list;
  if (isDemo) list = LS.get('kk_col_reviews', []).filter((r) => r.status === 'approved');
  else {
    try {
      const { fs, db } = await fb();
      const snap = await fs.getDocs(fs.query(fs.collection(db, 'reviews'), fs.where('status', '==', 'approved')));
      list = snap.docs.map((x) => x.data());
    } catch {
      return {};
    }
  }
  const m = {};
  list.forEach((r) => { const x = (m[r.productId] = m[r.productId] || { s: 0, n: 0 }); x.s += Number(r.rating) || 0; x.n++; });
  Object.values(m).forEach((x) => { x.avg = x.s / x.n; });
  return m;
}
// One review per buyer per product: the document id is uid_productId, so a second try is refused.
export async function addReview(r) {
  const rec = { productId: String(r.productId), uid: String(r.uid), orderId: String(r.orderId || ''), name: String(r.name || '').slice(0, 60), rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))), text: String(r.text || '').slice(0, 800), images: (r.images || []).filter((x) => typeof x === 'string' && x.startsWith('data:image/')).slice(0, 2), status: 'pending', at: Date.now() };
  const id = rec.uid + '_' + rec.productId;
  if (isDemo) {
    if (LS.get('kk_col_reviews', []).some((x) => x.id === id)) throw new Error('already');
    return colSave('reviews', id, rec);
  }
  const { fs, db } = await fb();
  await fs.setDoc(fs.doc(db, 'reviews', id), rec);
  return id;
}
// How often each product was looked at (v) and put in a cart (c), for Admin > Reports.
export async function bumpStat(id, field) {
  if (!id || !['v', 'c'].includes(field)) return;
  try {
    const key = 'kk_seen_' + field + id;
    if (sessionStorage.getItem(key)) return; // once per visit
    sessionStorage.setItem(key, '1');
    if (isDemo) {
      const list = LS.get('kk_col_stats', []);
      let x = list.find((y) => y.id === id);
      if (!x) list.push((x = { id, v: 0, c: 0 }));
      x[field] = (x[field] || 0) + 1;
      LS.set('kk_col_stats', list);
      return;
    }
    const { fs, db } = await fb();
    await fs.setDoc(fs.doc(db, 'stats', id), { [field]: fs.increment(1) }, { merge: true });
  } catch { /* never disturb shopping */ }
}
export async function logMiss(q) {
  const text = String(q || '').trim().toLowerCase().slice(0, 60);
  if (text.length < 2) return;
  const id = text.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 60);
  try {
    if (isDemo) {
      const list = LS.get('kk_col_searchMiss', []);
      const x = list.find((y) => y.id === id);
      if (x) { x.n++; x.at = Date.now(); } else list.unshift({ id, q: text, n: 1, at: Date.now() });
      LS.set('kk_col_searchMiss', list);
      return;
    }
    const { fs, db } = await fb();
    await fs.setDoc(fs.doc(db, 'searchMiss', id), { q: text, n: fs.increment(1), at: Date.now() }, { merge: true });
  } catch { /* never disturb searching */ }
}
