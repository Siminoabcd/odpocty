# Odpočty

A small Next.js app for entering monthly meter readings on your phone and sending them to mom, instead of printing the Excel sheet.

- One card per place, in the same order as the original sheet. A place can have several readings: electricity + water (AB ubytovňa pôvodná, AB nová suterén AGS), day + night (Raj bývania), or 7 sub-meters (STK - DLK).
- Under each field: last month's reading and the consumption, so typos stand out. Warnings if a reading is lower than last month or the consumption jumps more than 3×.
- Draft is kept in the browser while you walk between meters; a reload loses nothing.
- **.xlsx** downloads the month's raw readings in the original sheet's layout (elektrina / voda / plyn columns). Places with several readings of the same kind get indented sub-rows.
- **Poslať mame** emails her the same .xlsx plus a table in the email body (two taps, so it can't go out by accident).

Stack: Next.js 16 (App Router, Server Actions), TypeScript, Drizzle ORM + Postgres, Tailwind, exceljs, nodemailer.

## Run it locally

```bash
npm install
cp .env.example .env.local
npm run hash-password -- "a long password you'll remember"   # paste the output into .env.local
openssl rand -base64 32                                        # paste as SESSION_SECRET

npm run db:local          # terminal 1: local Postgres (PGlite), data in ./.data
npm run db:migrate        # terminal 2
npm run db:seed
npm run dev               # http://localhost:3000
```

`npm run db:local` needs no Docker. It allows one connection at a time, so stop `npm run dev` before running migrate/seed again.

## Deploy (Vercel + Neon)

1. Create a free Postgres at [neon.tech](https://neon.tech) and copy the **pooled** connection string.
2. From your machine, set up the tables once:
   `DATABASE_URL="postgres://…neon…" npm run db:migrate && DATABASE_URL="…" npm run db:seed`
3. Push this folder to a private GitHub repo and import it in Vercel.
4. In Vercel → Settings → Environment Variables add `DATABASE_URL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, and the `SMTP_*` / `MAIL_*` values.
5. Deploy. Add the site to your phone's home screen.

Vercel's free Hobby plan is meant for personal, non-commercial use. If this counts as work for the business, the alternative is self-hosting (below).

### Self-hosting on a Raspberry Pi / Synology instead

Run Postgres in Docker, then `npm run build && npm start` (Node 20+). Expose it with a Cloudflare Tunnel or keep it private with Tailscale; don't open a port on the router.

## Email setup (Gmail)

1. Turn on 2-Step Verification on the Google account.
2. Create an App Password (Google Account → Security → App passwords).
3. In `.env.local` / Vercel: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=you@gmail.com`, `SMTP_PASS=<app password>`, `MAIL_TO=<mom's address>`.

Without these the app works fine; the send button is just disabled.

## Changing places and readings

Everything lives in `src/db/seed-data.ts`. Edit it, then run `npm run db:seed` again.

- **Add a place or a reading:** add it to the list. A water reading is `{ utility: "water" }`; several readings of the same kind need a `label` each (like Raj bývania's `deň` / `noc`).
- **Remove a place:** delete it from the list. The seed hides it, and its history stays in the database.
- **Rename:** a renamed place or label counts as a new one, and the old one is hidden with its history. Fine before the first real month; after that, rename it in the database with `npm run db:studio` (and in the list) so the history stays attached.
- **Another unit:** add `unit`, e.g. `{ utility: "electricity", label: "jalová", unit: "kvarh" }`.

## Security notes

- Single user. The password is stored only as a scrypt hash; failed logins are delayed by 1 s.
- The session is a signed JWT (HS256) in an HttpOnly, SameSite=Lax cookie, Secure in production, valid 60 days.
- `src/proxy.ts` redirects logged-out visitors, and every Server Action and the export route check the session again on their own, so nothing depends on the proxy alone.
- All form input is re-validated on the server. Pages are marked `noindex`.

## Where things are

```
src/db/schema.ts            places, meters, readings, reports
src/db/seed-data.ts         the places and their readings (edit this)
src/lib/readings.ts         all database reads and writes
src/lib/export-xlsx.ts      builds the .xlsx
src/lib/email.ts            sends the month to mom
src/lib/session*.ts         login cookie
src/proxy.ts                blocks logged-out visitors
src/app/(app)/mesiac/[month]/   the entry form (ReadingsForm.tsx) and its Server Actions
src/app/api/export/[month]/     .xlsx download
scripts/                    migrate, seed, hash-password
```
