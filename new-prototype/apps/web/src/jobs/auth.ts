import { timingSafeEqual } from "node:crypto";

/** True when `authorization` is exactly `Bearer <secret>`; always false while no secret is configured. */
export function hasCronBearer(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || !authorization) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
