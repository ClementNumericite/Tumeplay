import config from "@payload-config";
import { type Payload, getPayload as getPayloadInstance } from "payload";

/** Payload keeps one instance per process; every server module goes through this accessor. */
export function getPayload(): Promise<Payload> {
  return getPayloadInstance({ config });
}

/**
 * The name of a Payload error (`APIError` and its subclasses), or null. In the production build the
 * Payload instance cached on `global` can come from another server bundle, whose error classes fail
 * `instanceof`; Payload sets `name` explicitly on every one of them.
 */
export function payloadErrorName(error: unknown): string | null {
  return error instanceof Error && (error as { isOperational?: unknown }).isOperational === true
    ? error.name
    : null;
}
