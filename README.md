# CarryBee — Top Merchant Analytics (Next.js App Router)

Industrial-standard conversion of the Apps Script dashboard. Same UI, ECharts,
calculations and DOM; hardened Google Sheets v4 engine, 4-team RBAC, ISR caching,
and a Leads-only Export CSV gate. Ships for **Vercel** and **on-prem Node**.

## What maps where
| Concern | File |
|--------|------|
| Sheets v4 engine (batchGet, strict parse, ISR 6h) | `lib/sheets.js` |
| RBAC (jose JWT, 4 teams, credentials) | `lib/auth.js` |
| Route protection / redirects | `middleware.js` |
| Login UI (Yellow Bee) | `app/login/page.jsx` |
| Dashboard (your Index.html, verbatim + fetch bridge + role inject) | `app/dashboard/route.js` + `templates/dashboard.html` |
| Data / CSV / auth / cache-purge APIs | `app/api/**/route.js` |

## Teams & the Leads gate
Four static teams: **Operations, KAM, Business, Leads** (usernames `operations`,
`kam`, `business`, `leads`; passwords from env). The **Export CSV** button in the
Aging tab is **only active for Leads** — for the other three teams it is visually
locked and shows an "Unauthorized Access" block, and the `/api/exportCsv` route
independently returns **403** for non-Leads (defense in depth; hiding the button
is never enough on its own).

## Google service account (both targets)
1. Create a service account, enable the **Google Sheets API**, download its JSON key.
2. **Share the spreadsheet with the service account's `client_email` as Viewer.**
3. Provide credentials via env (see below).

---

## VERSION A — Vercel
1. Push the repo; **New Project** in Vercel.
2. **Environment Variables** (Project → Settings → Environment Variables):
   - `AUTH_SECRET` — long random string
   - `GOOGLE_CLIENT_EMAIL` — service account email
   - `GOOGLE_PRIVATE_KEY` — the key, newlines escaped as `\n` (wrap in quotes)
   - `SHEET_ID` — (optional; defaults to the known id)
   - `REVALIDATE_SECRET` — random webhook secret
   - `TEAM_*_PASSWORD` — (optional overrides)
   - `ASSET_MODE=cdn`
3. Deploy. ISR revalidates the sheet every 6h automatically.
4. Wire your 4×/day ETL to purge immediately after each run:
   `POST https://<app>.vercel.app/api/revalidate` with header
   `x-revalidate-secret: <REVALIDATE_SECRET>`.

## VERSION B — On-prem (Linux/Windows + PM2)
1. `cp .env.example .env` and fill values. Use a key file:
   `GOOGLE_APPLICATION_CREDENTIALS=/etc/carrybee/service-account.json`, and set
   `ASSET_MODE=local` (serves `/vendor/echarts.min.js` + system fonts — **no CDN**).
2. `npm install && npm run build`
3. Standalone assets (Next doesn't copy these into the standalone folder):
   ```bash
   cp -r .next/static  .next/standalone/.next/static
   cp -r public        .next/standalone/public
   ```
4. Run it:
   - Directly: `node .next/standalone/server.js` (respects `PORT`, default 3000)
   - Or PM2: `pm2 start ecosystem.config.js` (fork mode, 600M auto-restart)
5. Purge cache after each ETL run:
   `curl -H "x-revalidate-secret: $REVALIDATE_SECRET" -X POST http://localhost:3000/api/revalidate`

## Data engine notes
- One `batchGet` per load; rows are **header-keyed** so columns can't drift/misalign.
- `UNFORMATTED_VALUE` + `FORMATTED_STRING` → real numbers, dates as `yyyy-MM-dd`.
- Every cell passes through `safeCell()` — bad/empty values become `''`/`0`, never throw.
- Uses the sheet's own `Week` (`YYYY-Www`) and `Month` (`YYYY-MM`) columns for aggregates.
- ISR `revalidate: 21600` (6h) with tag `sheets`; refresh button and webhook purge via `revalidateTag`.

## Local dev
`npm install && npm run dev` → http://localhost:3000 (redirects to /login).
