# Payment gateway (automatic payments)

The shop has two ways to take online payments.

1. **Manual mobile banking** (works now). Customer sends money to your bKash, Nagad or Rocket number and types the TrxID.
   You check it in *Admin > Orders* and tap **Payment received**. Set the numbers in *Admin > Payments*.
2. **Payment gateway** (needs one small server). Customer pays on the provider's page (SSLCommerz, bKash, Stripe, ...).

## SSLCommerz (built into our Render server)
1. Get a *Store ID* and *Store password* (sandbox: https://developer.sslcommerz.com/registration/).
2. Admin > Payment setup: choose SSLCommerz, fill in both, keep Mode on Test, turn the switch on, Save.
3. Place a test order with SSLCommerz's sandbox test cards.
4. Going live: enter the live Store ID and password, switch Mode to Live, Save.

The password is kept locked on the server. An order is marked paid only after SSLCommerz's validation API confirms
the amount. Publish `firestore.rules.secure` before using Live mode.

## Another provider
Choose "Other" and give the address of your own payment server. The shop sends
`POST { orderId, total, name, phone, email, mode, returnUrl }` and expects `{ "redirectUrl": "https://..." }`.

## Webhooks to other websites
*Admin > Integrations* sends a JSON message to any address you give when an order is placed, an order status changes,
or a customer writes a message. Use it for Google Sheets (Apps Script web app), SMS tools, courier services or automation tools.
These addresses are stored in the public shop settings, so do not put secret passwords in them.
