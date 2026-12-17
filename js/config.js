// সাইটের সব সেটিং এই একটা ফাইলে। নাম, ডেলিভারি চার্জ, WhatsApp নম্বর এখানেই বদলান।
export const CONFIG = {
  siteName: 'কেনাকাটা',
  tagline: 'পছন্দের জিনিস, দরজায় পৌঁছে দিই',
  currency: '৳',

  // হটলাইন নম্বর, যেমন '01712345678'। ফাঁকা রাখলে সাইটে হটলাইন দেখাবে না।
  hotline: '',

  // ডেলিভারি চার্জ (টাকা)
  delivery: { dhaka: 70, outside: 130 },

  // অর্ডারের পর WhatsApp বোতাম দেখাতে চাইলে নম্বর দিন, যেমন '8801XXXXXXXXX'। ফাঁকা রাখলে বোতাম আসবে না।
  whatsapp: '',

  // ডেমো মোডে অ্যাডমিন পাসওয়ার্ড (শুধু Firebase সংযুক্ত না থাকলে কাজ করে)
  demoAdminPassword: 'admin123',

  // Firebase সংযোগ। Firebase Console > Project settings > Your apps থেকে মান কপি করে বসান।
  // apiKey ফাঁকা থাকলে সাইট ডেমো মোডে চলে, তখন ডেটা শুধু ওই ব্রাউজারে থাকে।
  firebase: {
    apiKey: 'AIzaSyA8uSNyjf5zNqHXRjGJShkZX7qPI4e-E0I',
    authDomain: 'golpo-studio.firebaseapp.com',
    projectId: 'golpo-studio',
    appId: '1:943000625526:web:a23a5ebf528a7fbb3d5a57'
  }
};
