import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "unit:domain",
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
