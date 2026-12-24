# নতুন ডোমেইন লাগানোর নিয়ম

উদাহরণে `amargadget.com.bd`। নিজের ডোমেইন বসিয়ে নিন। সাইটের ভেতরের লিঙ্ক ডোমেইনের ওপর নির্ভর করে না।

## আগে ঠিক করুন: হোস্টিং কোথায়
GitHub Pages অনলাইন ব্যবসা বা ই-কমার্সের ফ্রি হোস্টিং হিসেবে ব্যবহারের জন্য নয়। আসল বিক্রির সময় Cloudflare Pages বা নিজের হোস্টিং নিন।

## ডেভেলপার (কোডে)
1. `index.html`, `product.html`, `landing.html`-এর `og:image` লিঙ্ক নতুন ডোমেইনে বদলানো (`/my_website` অংশ থাকবে না)।
2. শুধু GitHub Pages-এ রাখলে: রিপোজিটরির মূলে `CNAME` ফাইলে ডোমেইনের নাম (অথবা Settings > Pages > Custom domain)।
3. `python3 bump.py`, commit, push।

## মালিক (বিভিন্ন ওয়েবসাইটে)
1. ডোমেইন কিনুন (`.com.bd` পাওয়া যায় BTCL থেকে)।
2. হোস্টিং যে DNS রেকর্ড দেখাবে, ডোমেইনে সেটা বসান। HTTPS চালু হওয়া পর্যন্ত অপেক্ষা করুন।
3. **Render** > Environment > `ALLOWED_ORIGINS`: `https://amargadget.com.bd,https://www.amargadget.com.bd` যোগ করুন (পুরোনোটার পরে কমা দিয়ে)।
4. **Firebase** > Authentication > Settings > Authorized domains: ডোমেইন যোগ করুন।
5. **Cloudflare R2** > ছবির bucket > Settings > CORS policy: `AllowedOrigins`-এ নতুন ঠিকানা যোগ করুন।
6. SSLCommerz, Facebook Pixel, Google Analytics চালু থাকলে তাদের প্যানেলেও নতুন ডোমেইন দিন।

PayVerify অ্যাপ বদলাতে হবে না, সেটা Render সার্ভারের সাথে কথা বলে।

## শেষে পরীক্ষা
অর্ডার দেওয়া, Google লগইন, অ্যাডমিনে ছবি আপলোড, Telegram খবর, পেমেন্ট মেলা, শেয়ার করলে ব্যানার দেখানো।
