# Running and deploying learn.ai

## Local development

```bash
npm install
npm run dev
```

That's it. With no configuration you get:

- an embedded Postgres (PGlite) in `./.data/pglite`, migrated automatically,
- emails printed to the terminal (and listed in the admin dashboard) instead of sent,
- sign-in by email code or passkey on `http://localhost:3000` (browsers allow passkeys on localhost).

To see the admin dashboard, put your email in `ADMIN_EMAILS` in `.env.local`, restart, and sign in.
`npx tsx --tsconfig tsconfig.json scripts/seed-demo.ts` fills the embedded database with demo learners (stop the dev server first: the embedded database allows one process at a time).

## Checks

```bash
npm run typecheck       # TypeScript
npm run check:content   # every lesson compiles, renders, and its Python solutions pass their tests
npm run palette         # colour contrast + colour-blindness checks for both themes
npm run test:e2e        # accounts end to end: email codes, passkeys, QR sign-in, sync, emails
npm run build
```

`test:e2e` starts its own server on port 3300 with a throwaway database and a file outbox, so it never touches your dev data. Passkeys are exercised with Chrome's virtual authenticator.

## Deploying to Vercel

1. **Import the repo** in Vercel. The build command is picked up from `vercel-build`: it runs database migrations, then `next build`.
2. **Add a database.** Vercel → Storage → add **Neon** (Postgres) from the Marketplace and connect it to the project. That sets `DATABASE_URL`. Any Postgres works; use the pooled connection string.
3. **Set environment variables** (Production, and Preview if you want previews to work):

   | Variable | What |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://your-domain.com`. Passkeys are bound to this domain. |
   | `AUTH_SECRET` | `openssl rand -base64 48` |
   | `RESEND_API_KEY` | From resend.com, after verifying your sending domain |
   | `EMAIL_FROM` | e.g. `learn.ai <hello@your-domain.com>` (must be on the verified domain) |
   | `ADMIN_EMAILS` | Your email(s), comma-separated |
   | `CRON_SECRET` | `openssl rand -hex 32`. Vercel Cron sends it to `/api/cron/*`. |

4. **Deploy.** `vercel.json` schedules the weekly digest (Monday morning) and the daily reminder check.

### Things to know

- **Passkeys belong to a domain.** A passkey made on a preview URL won't work on production and vice versa. Email codes always work.
- **Without `RESEND_API_KEY`** nothing is sent; emails are logged (visible in Admin → Email). Fine for previews.
- **Changing the schema:** edit `lib/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`. The next deploy applies it.

## How sign-in works

| Method | Flow |
| --- | --- |
| Email code | 6-digit code + one-tap link, 10-minute expiry, single use, 5 tries. Codes are stored as keyed hashes. New emails create an account. The link opens a "Continue" page and only signs in on a POST, because mail scanners open links too. |
| Passkey | WebAuthn discoverable credentials. A passkey button, plus passkey autofill in the email field. The browser's own "use a phone" option shows its QR code for cross-device passkeys. |
| Scan to sign in | A signed-out computer shows a QR code and a pairing code. A signed-in phone opens it, checks the code matches and approves with its passkey. Only the computer that asked (it holds a secret in a cookie) can claim the session. Two-minute expiry, single use. |

QR sign-in has the same limit as every "scan to log in" scheme: if someone tricks you into scanning a code from *their* computer, approving signs *them* in. That's why the phone shows which browser is asking, asks you to match the pairing code, only lasts two minutes, needs your passkey, and why every QR sign-in sends a "new sign-in" email with a link to sign that device out. The browser's own passkey QR ("use a phone or tablet") also checks that the phone is physically nearby over Bluetooth.

Sessions are random tokens in an httpOnly cookie; only their SHA-256 is stored. They last 30 days and slide while you use them. Every state-changing request checks it came from the same site. Sign-in endpoints are rate limited in the database, so limits hold across serverless instances.
