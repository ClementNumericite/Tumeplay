import { defineConfig } from "@playwright/test";
import { env } from "./src/env";
import { DESKTOP, MOBILE } from "./src/fixtures";

export default defineConfig({
  testDir: "./specs",
  testMatch: "**/*.spec.ts",

  // Every test creates its own référent, session and phone number, so nothing depends on order.
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,

  // One retry in CI only: a test reported "flaky" is to be fixed or removed, never retried in a loop.
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),

  timeout: 90_000,
  expect: { timeout: 10_000 },

  // Resets, migrates and seeds the suite's database, builds and starts the application; the
  // function it returns stops the server.
  globalSetup: "./src/global-setup.ts",

  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ...(process.env.CI ? ([["github"]] as const) : []),
  ],

  use: {
    baseURL: env.baseURL,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // Traces are opt-in (E2E_TRACE=on): they weigh tens of megabytes per test.
    trace: process.env.E2E_TRACE === "on" ? "retain-on-failure" : "off",
    screenshot: "only-on-failure",
    locale: "fr-FR",
    timezoneId: "America/Cayenne",
  },

  projects: [
    {
      name: "mobile",
      testMatch: ["jeunes/**/*.spec.ts", "a11y/jeunes.spec.ts"],
      use: MOBILE,
    },
    {
      name: "desktop",
      testMatch: ["referent/**/*.spec.ts", "back-office/**/*.spec.ts", "a11y/pro.spec.ts"],
      use: DESKTOP,
    },
  ],
});
