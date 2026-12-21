import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for accounts: email codes, passkeys (Chrome virtual authenticator),
 * QR sign-in, progress sync, account page, email crons and unsubscribe.
 * Runs its own dev server on :3300 with a throwaway embedded database and a file outbox.
 */
// Computed once in the runner; workers re-load this file but inherit the env var.
const run = (process.env.E2E_RUN ??= `e2e-${Date.now()}`);
export const OUTBOX = `.data/${run}/outbox`;
/** Test-only Svix secret ("whsec_" + base64). */
export const WEBHOOK_SECRET = "whsec_" + Buffer.from("learnai-e2e-webhook-secret-0123456789").toString("base64");
process.env.E2E_WEBHOOK_SECRET = WEBHOOK_SECRET;
process.env.E2E_OUTBOX = OUTBOX;

/**
 * E2E_DATABASE_URL=postgres://…  run against a real Postgres (fresh database, migrated) instead of PGlite.
 * E2E_PROD=1                     build and run the production server (next start), like Vercel.
 */
const prod = process.env.E2E_PROD === "1";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3300", ...devices["Desktop Chrome"], timezoneId: "UTC" },
  webServer: {
    command: prod ? "npx next build && npx next start -p 3300" : "npx next dev -p 3300",
    url: "http://localhost:3300",
    timeout: prod ? 600_000 : 120_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL || `pglite:.data/${run}/db`,
      // Production mode still lets tests simulate the clock (?now=) and use the file outbox.
      ...(prod ? { LEARNAI_TEST: "1" } : {}),
      EMAIL_TRANSPORT: "file",
      EMAIL_OUTBOX_DIR: OUTBOX,
      NEXT_DIST_DIR: prod ? ".next-e2e-prod" : ".next-e2e",
      ADMIN_EMAILS: "admin@example.com",
      // Tests drive the email scheduler with a simulated clock instead.
      EMAIL_TICK_ON_TRAFFIC: "0",
      RESEND_WEBHOOK_SECRET: WEBHOOK_SECRET,
    },
  },
});
