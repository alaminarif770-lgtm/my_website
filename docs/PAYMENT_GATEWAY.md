# Payment gateway (automatic payments)

The shop has two ways to take online payments.

1. **Manual mobile banking** (works now). Customer sends money to your bKash, Nagad or Rocket number and types the TrxID.
   You check it in *Admin > Orders* and tap **Payment received**. Set the numbers in *Admin > Payments*.
2. **Payment gateway** (needs one small server). Customer pays on the provider's page (SSLCommerz, bKash, Stripe, ...).

## Why a server is needed
Gateway providers give you a *secret key*. A secret key must never be in a website's code, because anyone can read it.
So the secret stays on a tiny server, and the shop only knows that server's address.

## How the pieces talk
1. Customer picks the gateway at checkout. The shop saves the order (`paymentStatus: "awaiting"`).
2. The shop sends `POST <your server>` with `{ orderId, total, name, phone, email, mode, returnUrl }`.
3. Your server asks the provider for a payment page and answers `{ "redirectUrl": "https://..." }`.
4. The customer pays on that page. The provider tells your server (IPN or webhook) the result.
5. Your server marks the order paid, or you tap **Payment received** in Admin > Orders.

## Quick start with SSLCommerz (sandbox)
1. Create a free account at https://developer.sslcommerz.com/registration/ and note the sandbox *Store ID* and *Store password*.
2. Create a free Cloudflare account, then Workers > Create > paste `server/payment-worker.js`.
3. In the worker's settings add the secrets `SSL_STORE_ID`, `SSL_STORE_PASS` and the variable `SHOP_URL`.
4. Copy the worker address and add `/start`, for example `https://pay.yourname.workers.dev/start`.
5. In *Admin > Payments* turn on **Payment gateway**, choose SSLCommerz, paste that address, set Mode to Test, then Save.
6. Place a test order at checkout using the sandbox test cards from SSLCommerz.

Going live: use your live Store ID and password, set the worker variable `SSL_LIVE` to `1`, and switch Mode to Live.

## Other providers
bKash tokenized checkout, Nagad, aamarPay and Stripe all follow the same shape (create payment, redirect, verify).
Change only the `/start` and `/ipn` parts of the worker. The shop side stays the same.

## Webhooks to other websites
*Admin > Integrations* sends a JSON message to any address you give when an order is placed, an order status changes,
or a customer writes a message. Use it for Google Sheets (Apps Script web app), SMS tools, courier services or automation tools.
These addresses are stored in the public shop settings, so do not put secret passwords in them.
