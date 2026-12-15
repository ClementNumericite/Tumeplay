import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { fingerprint, newToken } from "@/server/crypto";

describe("fingerprint", () => {
  it("is stable for the same kind and value", () => {
    expect(fingerprint("tel", "+594694123456")).toBe(fingerprint("tel", "+594694123456"));
    expect(fingerprint("tel", "+594694123456")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is an HMAC keyed with PHONE_HASH_SECRET, not a plain hash", () => {
    const secret = process.env.PHONE_HASH_SECRET ?? "";
    const expected = createHmac("sha256", secret).update("tel:+594694123456").digest("hex");
    expect(fingerprint("tel", "+594694123456")).toBe(expected);
    const plain = createHash("sha256").update("tel:+594694123456").digest("hex");
    expect(fingerprint("tel", "+594694123456")).not.toBe(plain);
    const otherKey = createHmac("sha256", `${secret}x`).update("tel:+594694123456").digest("hex");
    expect(fingerprint("tel", "+594694123456")).not.toBe(otherKey);
  });

  it("separates kinds and values", () => {
    const value = "198.51.100.7";
    const all = new Set([
      fingerprint("ip", value),
      fingerprint("tel", value),
      fingerprint("jeton", value),
      fingerprint("session", value),
      fingerprint("ip", "198.51.100.8"),
    ]);
    expect(all.size).toBe(5);
  });
});

describe("newToken", () => {
  it("returns 32 random bytes in base64url", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => newToken()));
    expect(tokens.size).toBe(200);
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
