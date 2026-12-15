import { generateOrderCode, normalizePhone, type StatutCommande } from "@repo/domain";
import type {
  Box,
  Commande,
  Commune,
  Produit,
  Question,
  Referent,
  SessionsJeune,
  Stock,
  Theme,
} from "@/payload-types";
import { fingerprint, newToken } from "@/server/crypto";
import { query, sql, type Tx } from "@/server/db";
import { getPayload } from "@/server/payload";
import type { CookieJar } from "@/server/session";

let sequence = 0;

/** Unique within a run and across runs on the same database. */
export function uid(): string {
  sequence += 1;
  return `${Date.now().toString(36)}${sequence.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const drawnPhones = new Set<string>();

/**
 * A number from the range reserved for fiction (06 39 98 xx xx) that no order has used, whatever
 * its status: a handed-over order still blocks its number through the delay rule.
 * Drawn from 2000 upwards: tests that need a fixed number take theirs below.
 */
export async function fictionalPhone(tx?: Tx): Promise<string> {
  for (;;) {
    const national = `063998${2000 + Math.floor(Math.random() * 8000)}`;
    if (drawnPhones.has(national)) continue;
    drawnPhones.add(national);
    const phone = normalizePhone(national);
    if (!phone.ok) throw new Error("Invalid fictional phone number");
    const [row] = await query(
      sql`select 1 from commandes where telephone_hash = ${fingerprint("tel", phone.e164)}`,
      tx,
    );
    if (!row) return national;
  }
}

export class MemoryCookieJar implements CookieJar {
  readonly values = new Map<string, string>();
  readonly options = new Map<string, unknown>();

  get(name: string) {
    const value = this.values.get(name);
    return value === undefined ? undefined : { value };
  }

  set(name: string, value: string, options?: unknown) {
    this.values.set(name, value);
    this.options.set(name, options);
  }

  delete(name: string) {
    this.values.delete(name);
  }
}

export async function createTheme(
  options: { questions?: number } = {},
): Promise<{ theme: Theme; questions: Question[] }> {
  const payload = await getPayload();
  const id = uid();
  const theme = await payload.create({
    collection: "themes",
    data: { titre: `Thème ${id}`, slug: `theme-${id}`, quizActif: true, publie: true },
    depth: 0,
  });
  const questions: Question[] = [];
  for (let index = 0; index < (options.questions ?? 3); index += 1) {
    questions.push(
      await payload.create({
        collection: "questions",
        data:
          index % 2 === 0
            ? {
                enonce: `Question oui/non ${index + 1}`,
                theme: theme.id,
                type: "oui_non",
                bonneReponse: "oui",
                explication: "Explication.",
                actif: true,
              }
            : {
                enonce: `Question à choix ${index + 1}`,
                theme: theme.id,
                type: "choix",
                reponses: [
                  { libelle: "Bonne réponse", correcte: true },
                  { libelle: "Mauvaise réponse" },
                  { libelle: "Je ne sais pas", neutre: true },
                ],
                explication: "Explication.",
                actif: true,
              },
        depth: 0,
      }),
    );
  }
  return { theme, questions };
}

export async function createBox(
  options: { produits?: number } = {},
): Promise<{ box: Box; produits: Produit[] }> {
  const payload = await getPayload();
  const id = uid();
  const produits: Produit[] = [];
  for (let index = 0; index < (options.produits ?? 2); index += 1) {
    produits.push(
      await payload.create({
        collection: "produits",
        data: { nom: `Produit ${id}-${index + 1}`, actif: true, disponibleSurMesure: true },
        depth: 0,
      }),
    );
  }
  const box = await payload.create({
    collection: "boxes",
    data: {
      titre: `Box ${id}`,
      slug: `box-${id}`,
      type: "thematique",
      contenu: produits.map((produit) => ({ produit: produit.id, quantite: 1 })),
      tranchesAge: ["11-14", "15-17", "18-24"],
      actif: true,
    },
    depth: 0,
  });
  return { box, produits };
}

export async function createCommune(): Promise<Commune> {
  const payload = await getPayload();
  return payload.create({ collection: "communes", data: { nom: `Commune ${uid()}` }, depth: 0 });
}

export async function createReferent(
  options: {
    produits?: Produit[];
    quantite?: number;
    canalAlerte?: Referent["canalAlerte"];
    telephoneAlerte?: string;
  } = {},
): Promise<{ referent: Referent; commune: Commune; stocks: Stock[] }> {
  const payload = await getPayload();
  const commune = await createCommune();
  const id = uid();
  const referent = await payload.create({
    collection: "referents",
    data: {
      email: `referent-${id}@referents.tumeplay.test`,
      password: "mot-de-passe-de-test-2026",
      structure: `Structure ${id}`,
      commune: commune.id,
      adresse: "1 rue de l'Exemple\n97320 Saint-Laurent-du-Maroni",
      canalAlerte: options.canalAlerte ?? "email",
      telephoneAlerte: options.telephoneAlerte ?? null,
      actif: true,
      creneaux: [
        { jour: "2", debut: "14:00", fin: "16:00", capacite: 3 },
        { jour: "4", debut: "09:00", fin: "11:00", capacite: 2 },
      ],
    },
    depth: 0,
  });
  const stocks: Stock[] = [];
  for (const produit of options.produits ?? []) {
    stocks.push(
      await payload.create({
        collection: "stocks",
        data: { referent: referent.id, produit: produit.id, quantite: options.quantite ?? 10 },
        depth: 0,
      }),
    );
  }
  return { referent, commune, stocks };
}

export async function createSession(
  options: { points?: number; trancheAge?: SessionsJeune["trancheAge"] } = {},
): Promise<{ session: SessionsJeune; token: string }> {
  const payload = await getPayload();
  const token = newToken();
  const session = await payload.create({
    collection: "sessions-jeunes",
    data: {
      jetonHash: fingerprint("session", token),
      points: options.points ?? 0,
      trancheAge: options.trancheAge ?? "15-17",
      origine: "seul",
    },
    depth: 0,
  });
  return { session, token };
}

async function unusedOrderCode(tx?: Tx): Promise<string> {
  for (;;) {
    const code = generateOrderCode((max) => Math.floor(Math.random() * max));
    const [row] = await query(sql`select 1 from commandes where code = ${code}`, tx);
    if (!row) return code;
  }
}

const DATE_DU_STATUT: Partial<Record<StatutCommande, keyof Commande>> = {
  confirmee: "confirmeeLe",
  remise: "remiseLe",
  non_venu: "nonVenuLe",
  expiree: "expireeLe",
  annulee: "annuleeLe",
};

/** An order created directly in `statut` (no transition is replayed), with personal data still present. */
export async function createOrder(
  options: {
    statut?: StatutCommande;
    referent?: Referent;
    box?: Box;
    session?: SessionsJeune | null;
    pointsDepenses?: number;
    creneauDebut?: Date;
    jetonExpireLe?: Date | null;
    telephone?: string;
    tx?: Tx;
  } = {},
): Promise<Commande> {
  const payload = await getPayload();
  const referent = options.referent ?? (await createReferent()).referent;
  const box = options.box ?? (await createBox()).box;
  const debut = options.creneauDebut ?? new Date(Date.now() + 3 * 86_400_000);
  const phone = normalizePhone(options.telephone ?? (await fictionalPhone(options.tx)));
  if (!phone.ok) throw new Error("Invalid fictional phone number");
  const statut = options.statut ?? "a_confirmer";
  const dateField = DATE_DU_STATUT[statut];
  const now = new Date().toISOString();
  return payload.create({
    collection: "commandes",
    data: {
      code: await unusedOrderCode(options.tx),
      statut,
      box: box.id,
      referent: referent.id,
      creneauDebut: debut.toISOString(),
      creneauFin: new Date(debut.getTime() + 2 * 3_600_000).toISOString(),
      prenom: "Camille",
      telephone: phone.e164,
      telephoneHash: fingerprint("tel", phone.e164),
      trancheAge: "15-17",
      commune: typeof referent.commune === "number" ? referent.commune : referent.commune.id,
      origine: "seul",
      session: options.session?.id ?? null,
      pointsDepenses: options.pointsDepenses ?? (statut === "a_confirmer" ? 0 : 1000),
      consentementSms: true,
      jetonHash: fingerprint("jeton", newToken()),
      jetonExpireLe: (options.jetonExpireLe === undefined
        ? new Date(Date.now() + 30 * 60_000)
        : options.jetonExpireLe
      )?.toISOString(),
      empreinteIp: fingerprint("ip", "198.51.100.7"),
      ...(dateField ? { [dateField]: now } : {}),
      historique: [{ date: now, statut, acteur: "jeune" }],
    },
    depth: 0,
    req: options.tx?.req,
  });
}
