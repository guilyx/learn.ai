import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for accounts: email codes, passkeys (Chrome virtual authenticator),
 * QR sign-in, progress sync, account page, email crons and unsubscribe.
 * Runs its own dev server on :3300 with a throwaway embedded database and a file outbox.
 */
// Computed once in the runner; workers re-load this file but inherit the env var.
const run = (process.env.E2E_RUN ??= `e2e-${Date.now()}`);
export const OUTBOX = `.data/${run}/outbox`;
process.env.E2E_OUTBOX = OUTBOX;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3300", ...devices["Desktop Chrome"] },
  webServer: {
    command: "npx next dev -p 3300",
    url: "http://localhost:3300",
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: `pglite:.data/${run}/db`,
      EMAIL_TRANSPORT: "file",
      EMAIL_OUTBOX_DIR: OUTBOX,
      NEXT_DIST_DIR: ".next-e2e",
      ADMIN_EMAILS: "admin@example.com",
    },
  },
});
