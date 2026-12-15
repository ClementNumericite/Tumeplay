import { describe, expect, it } from "vitest";
import { fingerprint } from "@/server/crypto";
import { query, sql } from "@/server/db";
import { clientIp, consume, limitKey } from "@/server/rate-limit";
import { uid } from "./factories";

describe("consume", () => {
  it("allows exactly `limit` hits out of 30 concurrent ones", async () => {
    const key = `test:${uid()}`;
    const results = await Promise.all(Array.from({ length: 30 }, () => consume(key, 10, 3600)));
    expect(results.filter((result) => result.allowed)).toHaveLength(10);
    expect(results.map((result) => result.count).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 30 }, (_, index) => index + 1),
    );
    const rows = await query<{ compteur: number }>(
      sql`select compteur::int as compteur from limites_debit where cle = ${key}`,
    );
    expect(rows).toEqual([{ compteur: 30 }]);
  });

  it("starts a new window once the previous one is over", async () => {
    const key = `test:${uid()}`;
    const start = new Date("2026-12-15T12:00:00Z");
    expect(await consume(key, 2, 60, { now: start })).toMatchObject({ allowed: true, count: 1 });
    await consume(key, 2, 60, { now: new Date(start.getTime() + 10_000) });
    const third = await consume(key, 2, 60, { now: new Date(start.getTime() + 59_000) });
    expect(third).toMatchObject({ allowed: false, count: 3 });
    expect(third.resetAt.toISOString()).toBe("2026-12-15T12:01:00.000Z");
    const later = await consume(key, 2, 60, { now: new Date(start.getTime() + 60_000) });
    expect(later).toMatchObject({ allowed: true, count: 1 });
    expect(later.resetAt.toISOString()).toBe("2026-12-15T12:02:00.000Z");
  });

  it("stores keys built from fingerprints only", async () => {
    const key = limitKey("commande-ip", "ip", "198.51.100.23");
    expect(key).toBe(`commande-ip:${fingerprint("ip", "198.51.100.23")}`);
    expect(key).not.toContain("198.51.100.23");
  });
});

describe("clientIp", () => {
  const headers = (value: string | null) => ({
    get: (name: string) => (name === "x-forwarded-for" ? value : null),
  });

  it("ignores forwarded headers unless TRUST_PROXY is on", async () => {
    expect(await clientIp(headers("203.0.113.9"), false)).toBeNull();
  });

  it("reads the hop written by the trusted proxy, never one the client sent", async () => {
    expect(await clientIp(headers("203.0.113.9"), true)).toBe("203.0.113.9");
    expect(await clientIp(headers("6.6.6.6, 203.0.113.9"), true)).toBe("203.0.113.9");
    expect(await clientIp(headers("6.6.6.6 , 2001:db8::1 "), true)).toBe("2001:db8::1");
    expect(await clientIp(headers("203.0.113.9:51234"), true)).toBe("203.0.113.9");
    expect(await clientIp(headers("[2001:db8::2]"), true)).toBe("2001:db8::2");
    expect(await clientIp(headers("not-an-ip"), true)).toBeNull();
    expect(await clientIp(headers(null), true)).toBeNull();
  });
});
