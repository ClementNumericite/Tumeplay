import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "unit:ui",
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
  },
});
