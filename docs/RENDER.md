# Render server

| Setting | Value |
|---|---|
| Type | Web Service |
| Branch | `render-server` (`main` after merging) |
| Root Directory | `server/app` |
| Language | Node |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Instance Type | Free |
| Health Check Path | `/health` |

Environment variables:

| Key | Value |
|---|---|
| `FIREBASE_PROJECT_ID` | `shop-core-598e1` |
| `ADMIN_EMAIL` | the email you sign in to the admin panel with |
| `ALLOWED_ORIGINS` | the shop's origin without a path, e.g. `https://alaminarif770-lgtm.github.io` (several: comma separated) |

Uptime Robot: HTTP(s) monitor on `https://YOUR-NAME.onrender.com/health`, every 5 minutes.

## Shop data cache

`GET /catalog` returns products (without buying price), shop settings and wish counts from memory. The server reads Firebase once after each start and then only what changes. Orders and customers are never cached. The shop falls back to Firebase if the server does not answer within 3 seconds. Turn it off with `serverUrl: ''` in `js/config.js`.
