"use server";

import config from "@payload-config";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createLocalReq, getPayload, logoutOperation } from "payload";

export async function signOut(): Promise<void> {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  if (user) {
    const req = await createLocalReq({ user }, payload);
    await logoutOperation({
      allSessions: false,
      collection: payload.collections[user.collection],
      req,
    });
  }
  (await cookies()).delete(`${payload.config.cookiePrefix}-token`);
  redirect("/referent/connexion");
}
