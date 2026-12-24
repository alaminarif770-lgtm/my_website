# Telegram, SMS, ব্যাকআপ, স্টাফ চালু করা

সব মান বসবে **Render > my_website > Environment**-এ। কোনো টোকেন বা key কখনো চ্যাটে বা GitHub-এ দেবেন না।
আগে অ্যাডমিন > Integrations-এ Render সার্ভারের ঠিকানা সেভ থাকতে হবে।

## Telegram অর্ডার অ্যালার্ট
1. Telegram-এ `@BotFather` > `/newbot` > টোকেন কপি করুন। এটা `TELEGRAM_BOT_TOKEN`।
2. নতুন বটকে একটা মেসেজ পাঠান। ব্রাউজারে `https://api.telegram.org/bot<টোকেন>/getUpdates` খুলে `"chat":{"id":...}` সংখ্যাটা নিন। এটা `TELEGRAM_CHAT_ID`।
3. অ্যাডমিন > Integrations > Telegram: টিক দিন, Save, তারপর test।

## SMS
SMS কোম্পানির অ্যাকাউন্ট লাগবে। তাদের পাঠানোর URL-এ নম্বরের জায়গায় `{phone}` আর লেখার জায়গায় `{msg}` বসিয়ে `SMS_URL` দিন।
তারপর অ্যাডমিন > Integrations > SMS চালু করুন।

## অটো ডেইলি ব্যাকআপ
1. Cloudflare R2-এ নতুন bucket `shop-backup` বানান। **Public access চালু করবেন না।**
2. আপনার R2 API token যেন `shop-backup`-এও Read & Write করতে পারে।
3. Firebase Console > Project settings > Service accounts > Generate new private key। ফাইলের পুরো লেখা `FIREBASE_SERVICE_ACCOUNT`-এ দিন, তারপর ফাইলটা মুছে ফেলুন।
4. `R2_BACKUP_BUCKET=shop-backup` দিন। `/health` পেজে `"backup":true` আর `lastBackup` দেখাবে।

ব্যাকআপ থাকে bucket-এর `daily/` ফোল্ডারে। শুধু সর্বশেষটা থাকে: নতুনটা পুরো জমা হলে তবেই আগেরটা মোছে। নতুনটায় রেকর্ড অর্ধেকের কম হলে পুরনো বড়টাও রেখে দেয়।

## স্টাফ
Firebase Console > Authentication-এ আগে ইউজার বানান, তারপর অ্যাডমিন > Staff-এ যোগ করুন।
ছবি আপলোড বা SMS পাঠানোর অনুমতি দিতে Render-এ `STAFF_EMAILS=a@x.com,b@y.com`।
মেনু লুকানো মানে ডেটা সুরক্ষা নয়; সেটা শেষ ধাপের Firestore rules-এ হবে।
