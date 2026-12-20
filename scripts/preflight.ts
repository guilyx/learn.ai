/**
 * Preflight: is this environment ready to go live?
 *
 *   npm run preflight                    check the variables in the current environment
 *   npm run preflight -- --online        also connect to the database and ask Resend about the domain
 *
 * Against Vercel's production settings:
 *   npx vercel env pull .env.production.local --environment=production
 *   npx tsx --env-file=.env.production.local scripts/preflight.ts --online
 *
 * Prints ✓ (fine), ! (works, but look at it) or ✗ (fix before launch). Exits 1 on any ✗.
 * Secrets are never printed, only whether they look right.
 */
import fs from "node:fs";
import path from "node:path";

type Level = "ok" | "warn" | "fail";
const results: { group: string; level: Level; text: string }[] = [];
const add = (group: string, level: Level, text: string) => results.push({ group, level, text });
const env = (k: string) => (process.env[k] ?? "").trim();
const online = process.argv.includes("--online");
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/* ───────────── site ───────────── */

function site() {
  const g = "Site";
  const url = env("NEXT_PUBLIC_SITE_URL");
  if (!url) return add(g, "fail", "NEXT_PUBLIC_SITE_URL is missing. Emails, passkeys and links need the real address (https://your-domain).");
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return add(g, "fail", `NEXT_PUBLIC_SITE_URL isn't a URL: ${url}`);
  }
  if (u.protocol !== "https:") add(g, "fail", "NEXT_PUBLIC_SITE_URL must be https (passkeys don't work over http except on localhost).");
  else if (u.pathname !== "/" || url.endsWith("/")) add(g, "warn", "NEXT_PUBLIC_SITE_URL should be just the origin, without a path or trailing slash.");
  else add(g, "ok", `Site address: ${u.origin}`);
  if (u.hostname.endsWith(".vercel.app")) add(g, "warn", "The site is on a *.vercel.app address. Passkeys made there stop working if you move to your own domain later.");
}

/* ───────────── secrets ───────────── */

function secrets() {
  const g = "Secrets";
  const auth = env("AUTH_SECRET");
  if (!auth) add(g, "fail", "AUTH_SECRET is missing (signs sessions, codes and unsubscribe links). Generate one: openssl rand -base64 48");
  else if (auth.length < 32) add(g, "fail", `AUTH_SECRET is too short (${auth.length} characters, need 32+).`);
  else if (auth.startsWith("dev-only")) add(g, "fail", "AUTH_SECRET is the development placeholder.");
  else add(g, "ok", `AUTH_SECRET is set (${auth.length} characters).`);

  const cron = env("CRON_SECRET");
  if (!cron) add(g, "fail", "CRON_SECRET is missing: anyone could trigger the scheduler. Generate one: openssl rand -hex 24");
  else if (cron.length < 16) add(g, "warn", "CRON_SECRET is short. Use 16+ random characters.");
  else add(g, "ok", "CRON_SECRET is set.");
}

/* ───────────── admins ───────────── */

function admins() {
  const g = "Admin";
  const list = env("ADMIN_EMAILS")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!list.length) return add(g, "warn", "ADMIN_EMAILS is empty: nobody can open /admin.");
  const bad = list.filter((e) => !EMAIL.test(e));
  if (bad.length) add(g, "fail", `ADMIN_EMAILS has addresses that don't look right: ${bad.join(", ")}`);
  else add(g, "ok", `${list.length} admin address${list.length === 1 ? "" : "es"}. They become admins when they sign in.`);
}

/* ───────────── email ───────────── */

function fromDomain() {
  const from = env("EMAIL_FROM");
  const addr = (from.match(/<([^>]+)>/)?.[1] ?? from).trim();
  return { from, addr, domain: addr.split("@")[1]?.toLowerCase() ?? "" };
}

function email() {
  const g = "Email";
  const key = env("RESEND_API_KEY");
  if (!key) add(g, "fail", "RESEND_API_KEY is missing: sign-in codes would only be logged, never sent.");
  else if (!key.startsWith("re_")) add(g, "warn", "RESEND_API_KEY doesn't start with re_. Is it a Resend key?");
  else add(g, "ok", "RESEND_API_KEY is set.");

  const { from, addr, domain } = fromDomain();
  if (!from) add(g, "fail", 'EMAIL_FROM is missing, e.g. "learn.ai <hello@your-domain>".');
  else if (!EMAIL.test(addr)) add(g, "fail", `EMAIL_FROM doesn't contain a valid address: ${from}`);
  else add(g, "ok", `Sending as ${from}`);

  const site = env("NEXT_PUBLIC_SITE_URL");
  try {
    const host = new URL(site).hostname;
    if (domain && !host.endsWith(domain) && !domain.endsWith(host.replace(/^www\./, ""))) add(g, "warn", `Mail comes from ${domain} but the site is ${host}. Fine if intended; learners trust matching names more.`);
  } catch {
    /* reported under Site */
  }

  const hook = env("RESEND_WEBHOOK_SECRET");
  if (!hook) add(g, "warn", "RESEND_WEBHOOK_SECRET is missing: bounces and spam reports won't suppress addresses, and delivery stats stay empty.");
  else if (!hook.startsWith("whsec_")) add(g, "fail", "RESEND_WEBHOOK_SECRET should start with whsec_ (copy it from the webhook in Resend).");
  else add(g, "ok", "Resend webhook secret is set.");

  if (env("EMAIL_TRANSPORT") && env("EMAIL_TRANSPORT") !== "resend") add(g, "fail", `EMAIL_TRANSPORT is "${env("EMAIL_TRANSPORT")}": remove it in production so mail goes through Resend.`);
  if (env("EMAIL_TICK_ON_TRAFFIC") === "0") add(g, "warn", "EMAIL_TICK_ON_TRAFFIC=0: reminders only go out when the cron runs (daily on Vercel Hobby).");
}

/* ───────────── database ───────────── */

function databaseVars() {
  const g = "Database";
  const url = env("DATABASE_URL");
  if (!url) return add(g, "fail", "DATABASE_URL is missing. Add Postgres (e.g. Neon from the Vercel Marketplace).");
  if (url.startsWith("pglite:")) return add(g, "fail", "DATABASE_URL points at PGlite (embedded, local only). Production needs Postgres.");
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return add(g, "fail", "DATABASE_URL isn't a valid connection string.");
  }
  if (!/^postgres(ql)?:$/.test(u.protocol)) return add(g, "fail", "DATABASE_URL should start with postgres:// or postgresql://");
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  if (!local && !/sslmode=(require|verify-full|verify-ca)/.test(u.search)) add(g, "warn", "DATABASE_URL has no sslmode=require. Neon and most hosts need it.");
  add(g, "ok", `Postgres at ${u.hostname}${u.hostname.includes("-pooler") ? " (pooled)" : ""}, database ${u.pathname.slice(1) || "(default)"}`);
}

async function databaseOnline() {
  const g = "Database";
  const url = env("DATABASE_URL");
  if (!url || url.startsWith("pglite:")) return;
  const postgres = (await import("postgres")).default;
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 10 });
  try {
    const [v] = await sql`select current_setting('server_version') as v`;
    add(g, "ok", `Connected (Postgres ${v!.v}).`);
    const journal = JSON.parse(fs.readFileSync(path.join(process.cwd(), "drizzle", "meta", "_journal.json"), "utf8")) as { entries: { tag: string }[] };
    let applied = 0;
    try {
      const [r] = await sql`select count(*)::int as n from drizzle.__drizzle_migrations`;
      applied = r!.n as number;
    } catch {
      applied = 0;
    }
    const want = journal.entries.length;
    if (applied >= want) add(g, "ok", `Migrations up to date (${applied} of ${want}).`);
    else add(g, "warn", `${want - applied} migration${want - applied === 1 ? "" : "s"} not applied yet (${journal.entries.slice(applied).map((e) => e.tag).join(", ")}). The Vercel build applies them, or run npm run db:migrate.`);
  } catch (e) {
    add(g, "fail", `Couldn't connect: ${(e as Error).message}`);
  } finally {
    await sql.end({ timeout: 2 });
  }
}

/* ───────────── Resend domain ───────────── */

async function resendOnline() {
  const g = "Email";
  const key = env("RESEND_API_KEY");
  const { domain } = fromDomain();
  if (!key || !domain) return;
  try {
    const res = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` } });
    if (res.status === 401 || res.status === 403) return add(g, "warn", "Resend didn't let this key list domains (a send-only key?). Check the domain in the Resend dashboard.");
    if (!res.ok) return add(g, "warn", `Resend answered ${res.status} when listing domains.`);
    const data = (await res.json()) as { data?: { name: string; status: string }[] };
    const d = data.data?.find((x) => x.name.toLowerCase() === domain || domain.endsWith(`.${x.name.toLowerCase()}`));
    if (!d) add(g, "fail", `${domain} isn't added in Resend. Add it and its DNS records, or mail won't send.`);
    else if (d.status !== "verified") add(g, "fail", `${d.name} is "${d.status}" in Resend: finish the DNS records until it's verified.`);
    else add(g, "ok", `${d.name} is verified in Resend.`);
  } catch (e) {
    add(g, "warn", `Couldn't reach Resend: ${(e as Error).message}`);
  }
}

/* ───────────── run ───────────── */

async function main() {
  site();
  secrets();
  admins();
  email();
  databaseVars();
  if (online) {
    await databaseOnline();
    await resendOnline();
  }
  const icon = { ok: "✓", warn: "!", fail: "✗" } as const;
  const groups = [...new Set(results.map((r) => r.group))];
  console.log("\nlearn.ai preflight" + (online ? " (online)" : " (variables only; add --online to test the database and Resend)") + "\n");
  for (const g of groups) {
    console.log(g);
    for (const r of results.filter((x) => x.group === g)) console.log(`  ${icon[r.level]} ${r.text}`);
    console.log("");
  }
  const fails = results.filter((r) => r.level === "fail").length;
  const warns = results.filter((r) => r.level === "warn").length;
  console.log(fails ? `${fails} to fix before launch, ${warns} to look at.` : warns ? `Ready, with ${warns} thing${warns === 1 ? "" : "s"} to look at.` : "Ready to launch.");
  process.exit(fails ? 1 : 0);
}

void main();
