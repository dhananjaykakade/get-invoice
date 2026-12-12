import { defineConfig, devices } from "@playwright/test";
import { getLocalSupabase } from "./scripts/local-supabase.mjs";

const stack = getLocalSupabase();
const origin = "http://localhost:3003";

export default defineConfig({
  testDir: "./tests",
  testMatch: ["auth.browser.spec.mjs", "invoice-designer.browser.spec.mjs", "freelancer.browser.spec.mjs", "landing.browser.spec.mjs"],
  outputDir: "test-results/auth",
  workers: 1,
  use: { baseURL: origin, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 960 } } },
    { name: "mobile", use: { ...devices["iPhone 13"], browserName: "chromium", reducedMotion: "reduce" } },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname localhost --port 3003",
    url: `${origin}/api/health`,
    env: {
      APP_ORIGIN: origin,
      AGENCY_SIGN_IN_ENABLED: process.env.AGENCY_SIGN_IN_ENABLED ?? "true",
      SUPABASE_URL: stack.API_URL,
      SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY,
      INVOICE_DATABASE_URL: stack.DB_URL,
      INVOICE_RENDERER: "docker",
      REMINDER_SMTP_URL: "",
      REMINDER_MAILPIT_URL: stack.MAILPIT_URL,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
