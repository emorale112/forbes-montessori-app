# Forbes Academy Montessori — Unified Platform

One calm, mobile-first platform combining the administrative clarity of **Cordelia** and the Montessori classroom depth of **MRX**, plus custom Forbes Academy superpowers (TEKS reporting, AI report drafts, newsletters, parent signups, and one-click Excel/Google Sheets exports).

Serving **Infant/Toddler (0–3)**, **Primary (3–6)**, **Lower Elementary (6–9)**, **Upper Elementary (9–12)**, and **Extended Day / After Care / Camps**.

## Tech Stack

- **Frontend / PWA:** React 19 + TypeScript + Tailwind CSS v4 + Vite
- **Backend / Edge Runtime:** Hono on Cloudflare Workers (`@cloudflare/vite-plugin`)
- **Database:** Cloudflare D1 (SQLite) + Drizzle ORM
- **Private Media Storage:** Cloudflare R2 (`MEDIA` bucket, private signed-URL access)

## Local Development

```bash
npm install
npm run cf-typegen   # Generates worker-configuration.d.ts from wrangler.jsonc
npm run dev          # Starts Vite + local Cloudflare Workers runtime
```

## Verification Commands

```bash
npm run typecheck    # TypeScript check for client, worker, and db schema
npm run build        # Production Vite + Cloudflare Workers bundle
```

## Data Privacy & CSV Imports

Drop raw **Cordelia** and **MRX** CSV exports inside `imports/` locally (see [`imports/README.md`](./imports/README.md)). Everything in `imports/` except its README is git-ignored so student PII is never committed to GitHub.

## Cloudflare Deployment (`app.forbes.academy`)

1. Authenticate Wrangler or `cf`, then create the production D1 database and R2 bucket:
   ```bash
   npx wrangler d1 create forbes-montessori-db
   npx wrangler r2 bucket create forbes-montessori-media
   ```
2. Replace the placeholder `database_id` in `wrangler.jsonc` with the real D1 ID.
3. Deploy via `npm run deploy` or connect this private GitHub repository to **Cloudflare Workers Builds** for automatic preview URLs per branch and production deploys from `main`.
4. Attach the Worker only to a subdomain such as `app.forbes.academy` so the main `forbes.academy` website stays untouched.
