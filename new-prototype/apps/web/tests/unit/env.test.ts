import { beforeAll, describe, expect, it } from "vitest";

const BASE = {
  DATABASE_URI: "postgresql://user:password@127.0.0.1:5432/app",
  PAYLOAD_SECRET: "a-production-payload-secret-0123456789",
  PHONE_HASH_SECRET: "a-production-phone-hash-secret-0123456789",
};

let parseEnv: (source: Record<string, string | undefined>) => unknown;

beforeAll(async () => {
  Object.assign(process.env, BASE);
  ({ parseEnv } = await import("@/env"));
});

describe("parseEnv", () => {
  it("accepts a complete production environment", () => {
    expect(() => parseEnv({ ...BASE, NODE_ENV: "production" })).not.toThrow();
  });

  it("refuses the development secrets of .env.example in production", () => {
    expect(() =>
      parseEnv({
        ...BASE,
        NODE_ENV: "production",
        PAYLOAD_SECRET: "dev-only-payload-secret-change-me-0123456789",
      }),
    ).toThrow(/PAYLOAD_SECRET/);
    expect(() =>
      parseEnv({
        ...BASE,
        NODE_ENV: "production",
        CRON_SECRET: "dev-only-cron-secret-change-me-0123456789",
      }),
    ).toThrow(/CRON_SECRET/);
    expect(() =>
      parseEnv({ ...BASE, PHONE_HASH_SECRET: "dev-only-phone-hash-secret-change-me-0123456789" }),
    ).not.toThrow();
  });

  it("refuses DEMO_MODE in production unless explicitly allowed, but not while building", () => {
    const demo = { ...BASE, NODE_ENV: "production", DEMO_MODE: "true" };
    expect(() => parseEnv(demo)).toThrow(/DEMO_MODE/);
    expect(() => parseEnv({ ...demo, ALLOW_DEMO_IN_PRODUCTION: "true" })).not.toThrow();
    expect(() => parseEnv({ ...demo, NEXT_PHASE: "phase-production-build" })).not.toThrow();
  });

  it("refuses short secrets and falls back to POSTGRESQL_ADDON_URI", () => {
    expect(() => parseEnv({ ...BASE, PHONE_HASH_SECRET: "short" })).toThrow(/PHONE_HASH_SECRET/);
    const env = parseEnv({
      ...BASE,
      DATABASE_URI: "",
      POSTGRESQL_ADDON_URI: "postgresql://addon/db",
    });
    expect(env).toMatchObject({ DATABASE_URI: "postgresql://addon/db" });
  });
});
