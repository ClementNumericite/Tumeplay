import { normalizePhone } from "@repo/domain";
import type { Box, Commune, Produit, Quartier, Referent, SessionsJeune } from "@/payload-types";
import { listReferents } from "@/server/commandes";
import type { CreateOrderInput } from "@/server/commandes/service";
import { query, sql } from "@/server/db";
import { loadParametres } from "@/server/parametres";
import { getPayload } from "@/server/payload";
import { SESSION_COOKIE } from "@/server/session";
import {
  createBox,
  createCommune,
  createSession,
  fictionalPhone,
  MemoryCookieJar,
  uid,
} from "./factories";

export type Lieu = { referent: Referent; commune: Commune; quartier: Quartier };

/** A référent with its own commune, one quartier and the given weekly slots (every day by default). */
export async function createLieu(
  options: {
    capacite?: number;
    canalAlerte?: Referent["canalAlerte"];
    telephoneAlerte?: string | null;
    jours?: ("1" | "2" | "3" | "4" | "5" | "6" | "7")[];
  } = {},
): Promise<Lieu> {
  const payload = await getPayload();
  const commune = await createCommune();
  const quartier = await payload.create({
    collection: "quartiers",
    data: { nom: `Quartier ${uid()}`, commune: commune.id },
    depth: 0,
  });
  const id = uid();
  const referent = await payload.create({
    collection: "referents",
    data: {
      email: `referent-${id}@referents.tumeplay.test`,
      password: "mot-de-passe-de-test-2026",
      structure: `Structure ${id}`,
      commune: commune.id,
      adresse: "1 rue de l'Exemple, Saint-Laurent-du-Maroni",
      canalAlerte: options.canalAlerte ?? "email",
      telephoneAlerte: options.telephoneAlerte ?? null,
      actif: true,
      creneaux: (options.jours ?? ["1", "2", "3", "4", "5", "6", "7"]).map((jour) => ({
        jour,
        debut: "14:00",
        fin: "16:00",
        capacite: options.capacite ?? 50,
      })),
    },
    depth: 0,
  });
  return { referent, commune, quartier };
}

/** The first upcoming slot key of a référent, as the tunnel offers it. */
export async function firstSlot(lieu: Lieu, index = 0): Promise<string> {
  const parametres = await loadParametres();
  const referents = await listReferents(parametres, { communeId: lieu.commune.id });
  const slot = referents.find((r) => r.id === lieu.referent.id)?.creneaux[index];
  if (!slot) throw new Error("No upcoming slot");
  return slot.cle;
}

export async function player(
  options: { points?: number; trancheAge?: SessionsJeune["trancheAge"] } = {},
): Promise<{ session: SessionsJeune; jar: MemoryCookieJar }> {
  const { session, token } = await createSession({ points: 1500, ...options });
  const jar = new MemoryCookieJar();
  jar.set(SESSION_COOKIE, token);
  return { session, jar };
}

export async function boxWithLanguages(): Promise<{ box: Box; produits: Produit[] }> {
  const payload = await getPayload();
  const { box, produits } = await createBox({ produits: 3 });
  const updated = await payload.update({
    collection: "boxes",
    id: box.id,
    data: {
      languesLivret: ["fr", "nenge"],
      contenu: [
        { produit: produits[0]?.id as number, quantite: 2 },
        { produit: produits[1]?.id as number, quantite: 1, langue: "fr" },
        { produit: produits[2]?.id as number, quantite: 1, langue: "nenge" },
      ],
    },
    depth: 0,
  });
  return { box: updated, produits };
}

export async function orderInput(
  box: Box,
  lieu: Lieu,
  overrides: Partial<CreateOrderInput> = {},
): Promise<CreateOrderInput> {
  return {
    boxId: box.id,
    langueLivret: "fr",
    produitsChoisis: [],
    referentId: lieu.referent.id,
    creneauCle: overrides.creneauCle ?? (await firstSlot(lieu)),
    prenom: "Camille",
    telephone: overrides.telephone ?? (await fictionalPhone()),
    communeId: lieu.commune.id,
    quartierId: lieu.quartier.id,
    consentementSms: true,
    ...overrides,
  };
}

export function e164(national: string): string {
  const phone = normalizePhone(national);
  if (!phone.ok) throw new Error("Invalid phone");
  return phone.e164;
}

export function tokenOf(lienDemo: string | null): string {
  const jeton = lienDemo?.match(/\/c\/([A-Za-z0-9_-]{43})$/)?.[1];
  if (!jeton) throw new Error("No demo link");
  return jeton;
}

export async function orderRow(code: string) {
  const [row] = await query<{
    id: number;
    statut: string;
    prenom: string | null;
    telephone: string | null;
    telephone_hash: string | null;
    jeton_hash: string | null;
    empreinte_ip: string | null;
    points_depenses: number | null;
    annulee_par: string | null;
    donnees_effacees_le: string | null;
    signalee: boolean | null;
    alerte_referent_le: string | null;
  }>(
    sql`select id, statut::text as statut, prenom, telephone, telephone_hash, jeton_hash, empreinte_ip,
               points_depenses::int as points_depenses, annulee_par::text as annulee_par,
               donnees_effacees_le, signalee, alerte_referent_le
          from commandes where code = ${code}`,
  );
  if (!row) throw new Error(`Order ${code} not found`);
  return row;
}

export async function pointsOf(sessionId: number): Promise<number> {
  const [row] = await query<{ points: number }>(
    sql`select points::int as points from sessions_jeunes where id = ${sessionId}`,
  );
  return row?.points ?? -1;
}

export async function setParametres(data: Record<string, unknown>): Promise<void> {
  const payload = await getPayload();
  await payload.updateGlobal({ slug: "parametres", data, context: { disableRevalidate: true } });
}
