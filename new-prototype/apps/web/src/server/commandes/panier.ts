import { cookies } from "next/headers";
import { z } from "zod";
import { env } from "@/env";
import type { CookieJar } from "../session";

export const PANIER_COOKIE = "tmp_panier";
const PANIER_MAX_AGE_SECONDS = 2 * 60 * 60;

const id = z.number().int().positive().max(2_147_483_647);

/** The order draft: choices only, never the first name or the phone number. */
export const panierSchema = z
  .object({
    boxId: id,
    langueLivret: z.enum(["fr", "nenge"]).nullable(),
    produitsChoisis: z
      .array(z.object({ produitId: id, quantite: z.number().int().min(1).max(50) }))
      .max(40),
    referentId: id,
    creneauCle: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    communeId: id,
    quartierId: id.nullable(),
  })
  .partial();

export type Panier = z.infer<typeof panierSchema>;

async function jarOf(jar: CookieJar | undefined): Promise<CookieJar> {
  return jar ?? ((await cookies()) as CookieJar);
}

export async function readPanier(jar?: CookieJar): Promise<Panier> {
  const raw = (await jarOf(jar)).get(PANIER_COOKIE)?.value;
  if (!raw || raw.length > 2000) return {};
  try {
    const parsed = panierSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString()));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** Server Actions only. */
export async function writePanier(panier: Panier, jar?: CookieJar): Promise<void> {
  const value = Buffer.from(JSON.stringify(panierSchema.parse(panier))).toString("base64url");
  (await jarOf(jar)).set(PANIER_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: PANIER_MAX_AGE_SECONDS,
  });
}

export async function clearPanier(jar?: CookieJar): Promise<void> {
  (await jarOf(jar)).delete(PANIER_COOKIE);
}
