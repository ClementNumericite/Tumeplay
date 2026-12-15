import type { Evenement } from "@/payload-types";
import type { Tx } from "./db";
import { getPayload } from "./payload";

export type EvenementType = Evenement["type"];

export type EvenementFields = {
  session?: number | null;
  theme?: number | null;
  question?: number | null;
  correcte?: boolean | null;
  trancheAge?: Evenement["trancheAge"];
  origine?: Evenement["origine"];
  commune?: number | null;
  referent?: number | null;
  box?: number | null;
  valeur?: number | null;
};

/** Appends an anonymous analytics event. A quiz answer is never linked to its session. */
export async function logEvent(
  type: EvenementType,
  fields: EvenementFields = {},
  options: { tx?: Tx } = {},
): Promise<void> {
  const { session, ...rest } = fields;
  const payload = await getPayload();
  await payload.create({
    collection: "evenements",
    data: {
      type,
      ...rest,
      session: type === "reponse_quiz" || session == null ? null : String(session),
    },
    depth: 0,
    req: options.tx?.req,
  });
}
