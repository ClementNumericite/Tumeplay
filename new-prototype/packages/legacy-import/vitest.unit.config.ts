import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "unit:legacy-import",
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
