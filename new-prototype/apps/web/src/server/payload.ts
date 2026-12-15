import config from "@payload-config";
import { type Payload, getPayload as getPayloadInstance } from "payload";

/** Payload keeps one instance per process; every server module goes through this accessor. */
export function getPayload(): Promise<Payload> {
  return getPayloadInstance({ config });
}
