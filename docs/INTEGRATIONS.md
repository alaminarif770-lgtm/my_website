# Integrations

All settings are in Admin > Integrations. Nothing needs code changes.

| Feature | Needs a server? | Status |
|---|---|---|
| Webhooks to other sites | No | Working |
| Telegram order alerts | Free Cloudflare Worker (`server/notify-worker.js`) | Worker written, not tested with a real bot |
| Steadfast booking | No, but the browser may block the call (CORS) | Not tested with a real account |
| Pathao, RedX booking | Worker | Keys can be saved, booking is not built |
| SMS | Worker + SMS provider | Not built |
| Products from other websites | No, if the other site allows CORS | Working with test feeds |
| Facebook Pixel, Google Analytics | No | Loads from the IDs; not verified against a real pixel |

## Telegram in 5 steps
1. Talk to @BotFather, create a bot, copy the token.
2. Add the bot to your group, send a message, open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy the chat id.
3. Cloudflare dashboard > Workers > Create, paste `server/notify-worker.js`.
4. Settings > Variables and secrets: add `TG_TOKEN` and `TG_CHAT`.
5. Paste the Worker address in Admin > Integrations > Telegram order alerts, Save, then press Send a test message.
