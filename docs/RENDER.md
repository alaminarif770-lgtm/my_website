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

Media (Cloudflare R2). Put the two keys only in Render, never in this repository:

| Key | Value |
|---|---|
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_BUCKET` | `shop-media` |
| `R2_PUBLIC_URL` | the bucket's public address |
| `R2_ACCESS_KEY_ID` | from the R2 API token (Object Read & Write, this bucket only) |
| `R2_SECRET_ACCESS_KEY` | same token |

The bucket needs a CORS rule allowing the shop's origin to `PUT` with the `content-type` header. When the shop moves to its own domain, add that origin there and in `ALLOWED_ORIGINS`. The `r2.dev` address is rate limited, so connect a custom domain to the bucket before going live.

Uptime Robot: HTTP(s) monitor on `https://YOUR-NAME.onrender.com/health`, every 5 minutes.
