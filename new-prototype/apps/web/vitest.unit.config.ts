import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    name: "unit:web",
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
