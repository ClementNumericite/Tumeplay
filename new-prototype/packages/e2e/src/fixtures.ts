import { type Browser, devices, type Page, test as base } from "@playwright/test";
import { AdminApi } from "./admin-api";
import { CommandeTunnel } from "./commande-tunnel";
import { type Db, openDb } from "./db";
import { runSecret } from "./env";
import { QuizPage } from "./quiz-page";
import { ReferentSpace } from "./referent-space";
import {
  createReferent,
  nextPhone,
  seedYoungSession,
  type TestReferent,
  type TrancheAge,
} from "./scenario";

export const MOBILE = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } };
export const DESKTOP = { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } };

export type SessionOptions = { points: number; trancheAge: TrancheAge | null };

export type YoungPerson = {
  page: Page;
  sessionId: number;
  tunnel: CommandeTunnel;
};

type WorkerFixtures = {
  db: Db;
  adminApi: AdminApi;
};

type TestFixtures = {
  /** Seeds a session on the test's own browser context (mobile project). */
  seedSession: (options: SessionOptions) => Promise<{ sessionId: number }>;
  /** A young person on a phone, in a browser context of their own, with a seeded session. */
  newYoungPerson: (options: SessionOptions) => Promise<YoungPerson>;
  /** A référent no other test uses, with open slots every day and products in stock. */
  newReferent: (options?: { capacite?: number }) => Promise<TestReferent>;
  newPhone: () => Promise<string>;
  quiz: QuizPage;
  tunnel: CommandeTunnel;
  referentSpace: ReferentSpace;
};

async function youngContext(browser: Browser) {
  const { defaultBrowserType: _browser, ...mobile } = MOBILE;
  return browser.newContext({ ...mobile, locale: "fr-FR", timezoneId: "America/Cayenne" });
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  db: [
    // Playwright reads a fixture's dependencies from its destructuring pattern: it needs one, and
    // this one is empty because the fixture uses nothing.
    // oxlint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const db = openDb();
      await use(db);
      await db.end();
    },
    { scope: "worker" },
  ],

  adminApi: [
    // oxlint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const api = await AdminApi.withToken(runSecret("adminToken"));
      await use(api);
      await api.dispose();
    },
    { scope: "worker" },
  ],

  seedSession: async ({ db, context }, use) => {
    await use(async (options) => {
      const { id } = await seedYoungSession(db, context, options);
      return { sessionId: id };
    });
  },

  newYoungPerson: async ({ db, browser }, use) => {
    const contexts: Awaited<ReturnType<typeof youngContext>>[] = [];
    await use(async (options) => {
      const context = await youngContext(browser);
      contexts.push(context);
      const { id } = await seedYoungSession(db, context, options);
      const page = await context.newPage();
      return { page, sessionId: id, tunnel: new CommandeTunnel(page) };
    });
    for (const context of contexts) await context.close();
  },

  newReferent: async ({ adminApi }, use) => {
    await use((options) => createReferent(adminApi, options));
  },

  newPhone: async ({ db }, use) => {
    await use(() => nextPhone(db));
  },

  quiz: async ({ page }, use) => {
    await use(new QuizPage(page));
  },

  tunnel: async ({ page }, use) => {
    await use(new CommandeTunnel(page));
  },

  referentSpace: async ({ page }, use) => {
    await use(new ReferentSpace(page));
  },
});

export { expect } from "@playwright/test";
