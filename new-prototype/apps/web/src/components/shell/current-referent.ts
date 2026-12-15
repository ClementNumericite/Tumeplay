import config from "@payload-config";
import { headers } from "next/headers";
import { getPayload } from "payload";
import { cache } from "react";

/** Logged-in référent of the request, or null (staff and anonymous visitors included). */
export const getCurrentReferent = cache(async () => {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  return user?.collection === "referents" ? user : null;
});
