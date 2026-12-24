# কার কাজ কোনটা

## ডেভেলপার (দোকান বসানোর সময় একবার, Render > Environment)
- `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT`
- `ADMIN_EMAIL` (মালিকের ইমেইল; `js/config.js`-এর `adminEmail`-ও), `ALLOWED_ORIGINS`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`, `R2_BACKUP_BUCKET`
- অ্যাডমিন > Integrations > "For the developer"-এ সার্ভারের ঠিকানা
- Firestore rules প্রকাশ (`firestore.rules.secure`)
- ঐচ্ছিক `SECRETS_KEY`: না দিলে service account key থেকেই তালার চাবি হয়। এই দুটোর কোনোটা বদলালে মালিককে Telegram, SMS, কুরিয়ার আবার বসাতে হবে।

## দোকানের মালিক (অ্যাডমিন প্যানেল থেকে, যখন খুশি)
- Integrations: Telegram, SMS company, Steadfast, Pathao, RedX, Facebook Pixel, Google Analytics
- Payment setup: বিকাশ/নগদ নম্বর
- Settings ও Site content: নাম, লোগো, ডেলিভারি চার্জ, লেখা

মালিকের token ও key সার্ভার তালাবদ্ধ করে `vault`-এ রাখে। সেভ করার পর প্যানেলে আর দেখা যায় না।
