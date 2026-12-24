// সাইটের সব সেটিং এই একটা ফাইলে। নাম, ডেলিভারি চার্জ, WhatsApp নম্বর এখানেই বদলান।
export const CONFIG = {
  siteName: 'কেনাকাটা',
  // logo.png is the long logo (mark, name and tag line in one picture). Replace the file, or upload in Admin > Site content.
  // logoName is the name drawn in it: if the shop is renamed and no new logo is uploaded, the mark and the new name are shown.
  logo: 'img/logo.png',
  logoName: 'Kenakata',
  mark: 'img/icon-192.png',
  favicon: 'img/favicon.png',
  // true: the wishlist heart sits beside Add to Cart under each product. false: back on the picture corner.
  heartBelow: true,
  tagline: 'পছন্দের জিনিস, দরজায় পৌঁছে দিই',
  currency: 'Tk ',

  // সহায়তা বোতামে যা দেখাবে। যেটা ফাঁকা সেটা দেখাবে না।
  email: '',
  address: '', // shop / office address shown in the footer, e.g. 'House 12, Road 3, Dhanmondi, Dhaka 1209'
  // social pages shown in the footer. Only the ones you fill in will appear.
  social: { facebook: '', instagram: '', youtube: '', tiktok: '' },
  messenger: '', // যেমন 'https://m.me/আপনার-পেজ'

  // ব্যানারের নিচের নোটিশ। একটু পরপর বদলায়। নিজের অফারের কথা লিখুন।
  notices: [
    'বিশেষ অফার: ১,০০০ টাকার ওপরে কিনলে WELCOME10 কুপনে ১০% ছাড়',
    'সারা দেশে ক্যাশ অন ডেলিভারি। জিনিস হাতে পেয়ে টাকা দিন',
    'ঢাকার ভেতরে ডেলিভারি ৭০ টাকা, ঢাকার বাইরে ১২০ টাকা'
  ],

  // অন্য সাইটের পণ্য এখানে টেনে আনতে চাইলে তাদের JSON API এখানে দিন। ব্যাখ্যা README-তে।
  // উদাহরণ: { name: 'dummy', url: 'https://dummyjson.com/products?limit=20', preset: 'dummyjson', rate: 120 }
  feeds: [],

  // হটলাইন নম্বর, যেমন '01712345678'। ফাঁকা রাখলে সাইটে হটলাইন দেখাবে না।
  hotline: '',

  // ডেলিভারি চার্জ (টাকা)
  delivery: { dhaka: 70, outside: 120 },

  // অর্ডারের পর WhatsApp বোতাম দেখাতে চাইলে নম্বর দিন, যেমন '8801XXXXXXXXX'। ফাঁকা রাখলে বোতাম আসবে না।
  whatsapp: '',

  // অনলাইন পেমেন্ট (টেস্ট মোড): গ্রাহক নম্বরে টাকা পাঠিয়ে TrxID দেয়। পরে অ্যাডমিন প্যানেল থেকে নম্বর বসবে,
  // আর payment API (bKash/Nagad/SSLCommerz) যুক্ত হলে এখানে gatewayUrl বসালেই চলবে।
  payment: {
    online: true,
    gatewayUrl: '',
    methods: [
      { id: 'bkash', name: 'bKash', number: '01700000000', color: '#e2136e' },
      { id: 'nagad', name: 'Nagad', number: '01800000000', color: '#f26522' },
      { id: 'rocket', name: 'Rocket', number: '01900000000', color: '#8c3494' }
    ]
  },

  // Only this email may use /admin/. Leave empty to let any signed-in Firebase user in (not safe for a real shop).
  adminEmail: 'alaminarif726@gmail.com',

  // ডেমো মোডে অ্যাডমিন পাসওয়ার্ড (শুধু Firebase সংযুক্ত না থাকলে কাজ করে)
  demoAdminPassword: 'admin123',

  // Firebase সংযোগ। Firebase Console > Project settings > Your apps থেকে মান কপি করে বসান।
  // apiKey ফাঁকা থাকলে সাইট ডেমো মোডে চলে, তখন ডেটা শুধু ওই ব্রাউজারে থাকে।
  firebase: {
    apiKey: 'AIzaSyC6hb39V-USPWEHNmW5Euo6XxTE53QcxoI',
    authDomain: 'shop-core-598e1.firebaseapp.com',
    projectId: 'shop-core-598e1',
    appId: '1:352653644043:web:a478b3dc9594ec422dd20e'
  }
};
