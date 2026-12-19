# Feature plan: AI sales agent, payments, store API

Written for the shop owner and for any future developer or AI assistant who continues this project.
Project: **Kenakata** (`my_website`), a Bangladesh e-commerce site. Plain HTML/CSS/ES modules, Firebase (Firestore + Auth), no build step.
Owner language: Bengali. Site language: English by default with a Bengali switch (`js/i18n*.js`).

> **বাংলা সারাংশ:** এই ফাইলে ভবিষ্যতের পরিকল্পনা আছে: এআই সেলস এজেন্ট (ভয়েস ও চ্যাট), অটো পেমেন্ট যাচাই, দরদাম, অন্য স্টোরের সাথে API সংযোগ। এগুলো এখনই বানানো হচ্ছে না। আগে ইউজার প্যানেল, তারপর অ্যাডমিন প্যানেল, তারপর ধাপে ধাপে এই ফিচারগুলো।

## 0. Where the project stands

| Area | Status |
|---|---|
| Customer site (home, product page, cart panel, checkout, wishlist, account, help) | Built |
| English default + Bengali switch, Li Alinur Tatsama font for Bengali | Built |
| Cash on Delivery, delivery ৳70 Dhaka / ৳120 outside | Built |
| Coupons (client-side check) | Built, must move server-side later |
| External product feed (`CONFIG.feeds`) | Built |
| Admin panel | **Next** (not started in the new design) |
| Online payment, AI agent, server-side order checks | Planned (this file) |

## 1. Order of work (recommended)

1. **Admin panel** (products with several images, categories, orders, customers, inventory, coupons, banners, messages, settings). Everything below needs it, because the owner must control prices, minimum prices, keys and payment numbers from there.
2. **Small backend** (Firebase Cloud Functions, or Cloudflare Workers). Needed for anything secret: AI keys, payment verification, price floors. Firebase needs the Blaze (pay as you go) plan for Functions.
3. **Text AI assistant** (chat first). Cheaper and safer than voice. Search products, answer questions, send the customer to the right page.
4. **Manual payment verification** (bKash/Nagad send-money plus transaction ID).
5. **Gateway payments** (hosted checkout).
6. **Voice agent** and negotiation.
7. **Store-to-store API sync** (already partly done through `CONFIG.feeds`).

Doing the AI now would be a mistake: the admin panel and the backend do not exist yet, and an agent with nothing to control or secure is only a demo.

## 2. AI sales agent

### 2.1 What the owner wants
- A contact button (already built, `Help` popover) with: Call, WhatsApp, Live chat, **AI agent**.
- AI agent mode: a call-like screen. It rings for a few seconds, the agent answers, greets in Bengali ("Assalamu alaikum sir/madam"), and asks what the customer is looking for.
- The customer talks; a live transcript (messenger-style bubbles, agent vs customer) shows on screen.
- The agent **drives the site for the customer**: opens the product page, scrolls, shows images and price, compares similar products, adds to cart, goes to checkout.
- Address is **typed** by the customer in the chat box (voice addresses are error-prone). The agent then fills the checkout form live, like a person typing, and reads it back.
- Order confirmation, payment instructions (number from the admin panel), transaction ID check, delivery time, confirmation email.
- Polite shopkeeper tone. Reads the customer's mood (formal/friendly, sir/madam).
- **Case ID / conversation ID**: lets the customer come back later and continue the same conversation or order.
- Works 24 hours without a human.
- Suggests similar products when the exact one is not in stock (example: a neckband that must last 8 to 10 hours and look slim).
- Negotiation within a floor price (see 2.4).

### 2.2 Suggested technology
- **Model:** Google Gemini through the Gemini API (Google AI Studio key). Text: a Gemini Flash model. Voice: the **Gemini Live API** (real-time audio in/out, supports function calling). Check the current model names and prices in Google's docs before building; they change.
- **Never put the API key in the website.** Keep it in the backend (admin panel stores it, Functions read it). For the browser voice session use a short-lived token minted by the backend (Gemini Live supports ephemeral tokens; verify in the current docs) or relay audio through the backend.
- **Tools (function calling)** the agent may call. Each is implemented as a small, validated action in the site:
  - `search_products(query, filters)`: runs against Firestore, returns real stock and prices only.
  - `show_product(id)`: navigates the customer's browser to `product.html?id=...`.
  - `scroll_to(section)`, `show_image(index)`, `compare(ids)`.
  - `add_to_cart(id, qty)`, `open_cart()`, `go_checkout()`.
  - `fill_checkout(field, value)`: types into the form field by field (visible to the customer).
  - `get_delivery_charge(district)`.
  - `request_payment()`: shows the payment number and amount from admin settings.
  - `verify_payment(trxId, amount)`: server-side check (see 3).
  - `place_order()`: only after the customer says yes **and** typed address is confirmed.
  - `get_case(caseId)` / `save_case(...)`.
- **UI command bus:** the page listens for agent commands (`window.dispatchEvent(new CustomEvent('kk:agent', {detail: {...}}))`). The agent never touches the DOM directly; it asks the site to do whitelisted actions. This keeps it safe and testable.
- **Transcript and case storage:** Firestore collection `cases/{caseId}` (messages, cart snapshot, order id). Rules: the customer can read only their own case (by random unguessable id or uid), admin can read all.
- **Voice vs phone call:** "call" inside the website uses the browser microphone (WebRTC/WebSocket to the Live API). A real phone call from a mobile number needs a telephony provider (for example Twilio, or a local Bangladeshi SIP/IVR provider) and costs per minute. Start with the in-site voice.

### 2.3 Behaviour rules (important)
- Only state prices, stock and delivery times that come from tools. No invented facts.
- Be honest about the product. It is fine to say it is original and why it costs more; do not make false claims about other sellers.
- Never take or read out card numbers or PINs/OTPs. Tell the customer never to share them.
- Address by typing, then repeat it back before ordering.
- Escalate to a human (message form, WhatsApp) when the customer is angry, asks for a refund, or the agent is unsure.
- Log every conversation and show it in the admin panel.

### 2.4 Negotiation (floor price)
- Each product has a public **price** and a private **minimum price** (and optionally cost price).
- The private values must **never** be sent to the browser. Store them in a separate admin-only collection, for example `productCosts/{productId}` with `{cost, minPrice}`, readable only by admin and by the backend.
- The backend function `negotiate(productId, offer, caseId)` returns only `accept`, `counter(price)`, or `decline`. The AI model never sees the floor number; it sees the decision. A prompt can be tricked, a server check cannot.
- Rules the owner can tune in admin settings: maximum discount per category, minimum margin, free-delivery threshold, how many counter offers.
- The final agreed price is attached to the order as a one-time signed price (server-side), so the customer cannot change it in the browser.

## 3. Payments

### 3.1 Today
Only **Cash on Delivery** works. "Online payment" is shown disabled ("Coming soon"). The site must never pretend a payment succeeded.

### 3.2 Manual mobile-wallet payment with transaction ID
Customer sends money to the shop's bKash/Nagad number (shown from admin settings), then submits the transaction ID. Verification options:
1. **Merchant API search** (bKash and Nagad merchant accounts offer transaction search/verify APIs). Needs a **merchant account**, credentials stored only in the backend.
2. **Manual check** by the owner in the admin panel (button: mark as paid). Works from day one, no API.
Do not scrape SMS or trust a screenshot. Compare transaction id, amount, receiver number and that the id was not used on another order.

### 3.3 Hosted gateways
Use a gateway that supports Bangladesh and cards/wallets (examples: SSLCOMMERZ, aamarPay, ShurjoPay, or bKash/Nagad tokenized checkout). Flow: backend creates a payment session, customer pays on the gateway page, the gateway calls a **server webhook**, the backend verifies the signature and then marks the order paid. The browser redirect alone is never proof of payment.
Gateway keys go in the admin panel (stored by the backend, never in client code). Ask each provider for current API docs and sandbox credentials.

### 3.4 Totals and coupons on the server
Today totals and coupons are calculated in the browser (acceptable for COD while small). Before online payments, move to a Cloud Function `createOrder` that recomputes prices from Firestore, validates stock and coupon, and stores the final total.

## 4. Connecting other stores (API)
- Already built: `js/feeds.js` with `CONFIG.feeds` (`preset: 'dummyjson' | 'fakestore' | 'generic'`, field mapping, rate, category). The source API must allow CORS; otherwise import through the backend.
- Planned: admin screen to add feeds without editing code, scheduled sync into Firestore (so stock and prices are real, searchable and usable by the AI agent), and an optional export API so another store can read this shop.
- Always keep the original supplier id and last-sync time per product.

## 5. Accounts
- Registration requires **name, mobile number, email and password** (built).
- Google sign-in is optional and needs the domain added to Firebase Authorized domains.
- Order emails (confirmation, status) need a backend sender (for example Firebase Trigger Email extension or a transactional email provider).

## 6. Admin-controlled settings (admin panel work)
Site name and logo, theme colour, banners and notices, delivery charges, contact numbers, WhatsApp/Messenger links, payment numbers, gateway keys, AI keys and behaviour (greeting, tone, discount limits), coupon CRUD, feed sources.
Admin access must be enforced by Firestore rules (`isAdmin()` by email/claim), not by hiding buttons.

## 7. Security checklist before launch
- Replace `YOUR_ADMIN_EMAIL@example.com` in `firestore.rules`.
- Publishing these rules replaces the rules of the whole Firebase project. Use a dedicated Firebase project for this shop.
- No secrets in frontend files. Public Firebase web config is fine; API keys for Gemini, payment, email are not.
- Rate-limit the AI and message endpoints; add App Check where possible.
- Keep personal data (phone, address) readable only by the owner and the admin.

## 8. Cost and risk notes
- AI voice is billed by audio time; text is much cheaper. Set a daily budget cap and show "AI is busy" fallbacks.
- A real phone-number call costs more than in-site voice.
- Payment verification needs real merchant accounts; ask the provider for onboarding time.
- Test with a small group first; log everything.
