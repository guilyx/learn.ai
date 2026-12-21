# Deploying learn.ai on Vercel

A step-by-step guide for the first deploy. Allow 45 minutes, most of it waiting for DNS.

You end up with:

- the site on your domain;
- a Postgres database (Neon, free plan);
- email sending through Resend;
- the email scheduler running on Vercel Cron.

For what each setting means and how the email system works, see [SETUP.md](SETUP.md).

## What you need

- [ ] **A Vercel account where you can create projects.** Your personal (Hobby) account is fine. In a team, your role must allow creating projects and adding integrations.
- [ ] **A Resend account** ([resend.com](https://resend.com)), free plan is fine to start.
- [ ] **A domain you control**, with access to its DNS settings.
  - Passkeys are tied to the domain they were created on. Launch on the domain you'll keep.
  - If you start on a `*.vercel.app` address, everyone has to add their passkeys again when you move.
- [ ] **Pull request #2 merged into `main`** ("Get ready to deploy"). It has the sign-in fix for real Postgres, the security headers and the preflight. Vercel deploys whatever is on `main`.

## 1. Make the secrets (2 min)

On your computer, generate four random values and keep them in your password manager:

```bash
openssl rand -base64 48   # AUTH_SECRET for Production
openssl rand -base64 48   # AUTH_SECRET for Preview
openssl rand -hex 24      # CRON_SECRET for Production
openssl rand -hex 24      # CRON_SECRET for Preview
```

- `AUTH_SECRET` signs sessions, sign-in codes and unsubscribe links. Changing it later signs everyone out and breaks old links.
- `CRON_SECRET` protects the scheduler endpoint. Vercel Cron sends it automatically.

## 2. Create the project (5 min)

1. In Vercel: **Add New… → Project**.
2. Find **guilyx/learn.ai** and click **Import**.
   - Not listed? Click **Adjust GitHub App Permissions** and give Vercel access to the repo.
3. Check the settings:
   - **Framework Preset:** Next.js (detected).
   - **Root Directory:** `./`
   - **Build Command:** leave it. `vercel.json` sets `npm run vercel-build`, which applies database migrations and then builds.
   - **Node.js:** 22.x (from `package.json`).
4. Don't add environment variables here (step 3 does it per environment). Click **Deploy**.

The first build works without any settings. Lessons, the playground and the plan page work straight away. Accounts and email come with the next steps.

## 3. Add the core settings (5 min)

Project → **Settings → Environment Variables**. For each row, tick only the environment shown, then **Save**. Mark the secrets **Sensitive**.

| Name | Environment | Value |
| --- | --- | --- |
| `AUTH_SECRET` | Production | your Production `AUTH_SECRET` |
| `AUTH_SECRET` | Preview | your Preview `AUTH_SECRET` |
| `CRON_SECRET` | Production | your Production `CRON_SECRET` |
| `CRON_SECRET` | Preview | your Preview `CRON_SECRET` |
| `ADMIN_EMAILS` | Production, Preview | the email address(es) that should be admins, comma-separated |

Preview deployments (one per pull request) get their own secrets, so a preview can never sign anyone into production.

## 4. Add the database (5 min)

1. Open the project → **Storage** → **Create Database** → **Neon** → **Continue**.
2. Pick:
   - **Region:** Washington, D.C., USA (AWS `us-east-1`). It must match the site's functions (`iad1`); a database far away makes every page slower.
   - **Plan:** Free.
   - **Name:** `learn-ai`.
3. Connect it to the **learn-ai** project for **Production** and **Preview**.
   - If Neon offers a **database branch for each Preview deployment**, turn it on. Each preview then gets its own copy, and preview builds never touch production data.
4. Check **Settings → Environment Variables**: there is now a `DATABASE_URL`. Neon adds a few others too; the app only reads `DATABASE_URL`.

## 5. Set up email with Resend (10 min, plus DNS wait)

1. In Resend: **Domains → Add Domain** and enter your domain.
   - A subdomain like `mail.your-domain.com` keeps email reputation separate from your website.
2. Add the DNS records Resend shows (SPF, DKIM, return path) at your DNS provider. Click **Verify** and wait until the domain shows **Verified**. This can take from minutes to a few hours.
3. **API Keys → Create API Key.**
   - "Sending access" is enough for the site.
   - "Full access" also lets the preflight (step 8) confirm the domain is verified.
4. **Webhooks → Add Endpoint:**
   - **URL:** `https://your-domain.com/api/webhooks/resend`
   - **Events:** `email.delivered`, `email.bounced`, `email.complained`, `email.opened`, `email.clicked`
   - Then copy its **Signing Secret** (starts with `whsec_`).
5. In Vercel, **Settings → Environment Variables**, add for **Production**:

   | Name | Value |
   | --- | --- |
   | `RESEND_API_KEY` | the API key you created (starts with `re_`) |
   | `EMAIL_FROM` | `learn.ai <hello@your-domain.com>` (an address on the verified domain) |
   | `RESEND_WEBHOOK_SECRET` | the webhook's signing secret |

Opens and clicks only show in the admin if you turn on tracking for the domain in Resend.

## 6. Connect your domain (5 min, plus DNS wait)

1. Project → **Settings → Domains → Add** your domain (`your-domain.com`). Let Vercel add `www` as a redirect.
2. Add the DNS records Vercel shows. Wait for **Valid Configuration**.
3. **Settings → Environment Variables**, add for **Production** only:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://your-domain.com` (no trailing slash) |

This is the address used in emails and the one passkeys are bound to.

**About previews.** Leave `NEXT_PUBLIC_SITE_URL` and the Resend variables unset for Preview:

- Links and passkeys then use the preview's own address.
- Emails, sign-in codes included, aren't sent. They're printed in the deployment's logs (**Deployments → the preview → Logs**), so you can still sign in.
- Previews are behind Vercel Authentication by default, so only your team can open them.

## 7. Redeploy (3 min)

Variable changes only apply to new deployments.

1. **Deployments** → the latest Production deployment → **⋯ → Redeploy**.
2. In the build log, look for `db:migrate: up to date.` before the Next.js build. That's the database being set up.

## 8. Check everything (10 min)

**Preflight (on your computer).** It checks every variable and, with `--online`, connects to the database and asks Resend about your domain. It never prints secrets.

```bash
npx vercel link
npx vercel env pull .env.production.local --environment=production
npx tsx --env-file=.env.production.local scripts/preflight.ts --online
```

Variables marked **Sensitive** in Vercel come down empty, so the preflight lists them as missing. If you see that, check those in the admin's System page below. Delete `.env.production.local` when you're done.

**On the live site:**

- [ ] Sign in with an `ADMIN_EMAILS` address. The code email arrives within a minute.
- [ ] Open **Admin → System**: every check green, database "postgres", migrations applied.
- [ ] **Admin → Email:** send yourself a test email and a test campaign. Check the From name and the links.
- [ ] Open a lesson with code and press **Run**. Python loads after a few seconds.
- [ ] **Account → Add a passkey**, sign out, sign back in with it.
- [ ] Open `https://your-domain.com/robots.txt` and `/sitemap.xml`: they use your domain.

## After launch

- **Scheduler.**
  - `vercel.json` runs it once a day (07:13 UTC). That's the most a Hobby account allows.
  - Reminders also go out on normal site traffic, at most once a minute.
  - On Vercel Pro, change the schedule in `vercel.json` to `*/15 * * * *` so reminders are on time even when the site is quiet.
- **Updates.** Merging to `main` deploys to production. Migrations run in the build.
- **Changing the database schema.** Edit `lib/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`. Keep changes additive (new tables and columns): an old deployment must still work against the new schema if you roll back.
- **Rolling back.** **Deployments → a previous deployment → Instant Rollback.** Code rolls back; the database doesn't.
- **Where to look when something's off:**
  - Vercel → **Logs** (server errors)
  - Admin → **Email → Queue** (stuck or failed emails)
  - Admin → **System** (settings and database)

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Build fails at `db:migrate` | `DATABASE_URL` is set for that environment, and the Neon database is running. |
| Sign-in code never arrives | Admin → Email shows the error. Usually `RESEND_API_KEY`, or the domain isn't verified yet. |
| "Too many attempts" when signing in | The limit is 5 codes per address and 30 per network per hour. Wait, or use a passkey. |
| Passkey doesn't work | You're on a different address than the one the passkey was made on. `NEXT_PUBLIC_SITE_URL` must be the domain people use. |
| Python never loads | The browser must reach `cdn.jsdelivr.net`; some company networks block it. Allowed by the site's security policy in `next.config.ts`. |
| `/admin` shows "not found" | Your email isn't in `ADMIN_EMAILS` exactly. Fix it, redeploy, sign out and back in. |
| Cron shows 401 in the logs | `CRON_SECRET` was changed without a redeploy. |
| Reminders arrive late | On Hobby the cron is daily; reminders rely on site traffic. See "Scheduler" above. |
