import { defineConfig } from "vitest/config";

// Each matched `<workspace>/vitest.<tier>.config.ts` resolves to exactly one project, named
// `<tier>:<workspace>`: vitest cannot nest a `projects` array inside a globbed config.
export default defineConfig({
  test: {
    projects: ["packages/*/vitest.*.config.ts", "apps/*/vitest.*.config.ts"],
  },
});
