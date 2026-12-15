import { createHmac, randomBytes } from "node:crypto";
import { env } from "@/env";

export type FingerprintKind = "tel" | "ip" | "jeton" | "session" | "email";

/** Hex HMAC-SHA-256 keyed with PHONE_HASH_SECRET; the kind prefix keeps a phone and a token apart. */
export function fingerprint(kind: FingerprintKind, value: string): string {
  return createHmac("sha256", env.PHONE_HASH_SECRET).update(`${kind}:${value}`).digest("hex");
}

/** 32 random bytes, base64url (43 characters). Store only its fingerprint. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}
