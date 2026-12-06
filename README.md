# LeaveFlow

A leave-application system for Rajan Dental: staff self-service leave requests,
2-level (or 1-level) approval chains, leave balances, staff/holiday bulk
upload, and admin reports — running on Cloudflare Pages + Pages Functions + D1.

This is a **test deployment** (free Cloudflare tier). Password hashing is
demo-grade (SHA-256 + static pepper) — fine for testing, not for storing real
production passwords long-term.

## Stack

- **Frontend**: static HTML/CSS/vanilla JS in `public/` (no build step).
- **Backend**: Cloudflare Pages Functions in `functions/` (file-based API routes).
- **Database**: Cloudflare D1 (serverless SQLite), bound as `DB`.
- **Auth**: cookie-based sessions stored in the `sessions` table.

## One-time setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Log in to Cloudflare (opens a browser):
   ```bash
   npx wrangler login
   ```
3. Create the D1 database:
   ```bash
   npm run db:create
   ```
   This prints a `database_id` — copy it into `wrangler.toml` in place of
   `REPLACE_WITH_D1_DATABASE_ID`.
4. Run the schema + seed data against the **remote** (real, shared) database:
   ```bash
   npm run db:migrate:remote
   ```
   (Use `npm run db:migrate:local` if you want to try it locally first with
   `npm run dev`, which uses a local D1 simulation.)

## Deploy

```bash
npm run deploy
```

Wrangler will create the Pages project on first run and print the live
`https://leaveflow-<hash>.pages.dev` URL (and `https://leaveflow.pages.dev`
once the deployment settles). Re-run `npm run deploy` any time you change
files in `public/` or `functions/`.

## Test login

The seed data creates these users (all with password `password123`):

| Email | Role |
|---|---|
| priya.sharma@rajandental.in | Admin / HR (final approver) |
| rahul.v@rajandental.in | 1-level approver, reports to HR only |
| arjun.m@rajandental.in | Staff, 2-level (manager + HR) |
| sneha.k@rajandental.in | Staff, 2-level (manager + HR) |
| divya.n@rajandental.in | Staff, 2-level (manager + HR) |
| kiran.s@rajandental.in | Staff, 2-level (manager + HR) |

## Notes / limitations for this test deployment

- All data (staff, requests, balances, holidays) is shared across everyone who
  signs in — this is the real app, not a local demo.
- No native mobile app: the responsive web app works as the mobile
  experience too (open the URL on a phone and use "Add to Home Screen").
- Default password for any newly added staff (single or bulk) is
  `password123` — change this flow before using with real staff data.
- Swap the password hashing in `functions/_lib/auth.ts` for a real KDF
  (scrypt/argon2, e.g. via a Workers-compatible library) before any real
  production use.
