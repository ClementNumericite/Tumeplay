import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import type { AdminApi } from "./admin-api";
import { type Db, one, PHONE_SEQUENCE } from "./db";
import { env, runSecret } from "./env";

export type TrancheAge = "11-14" | "15-17" | "18-24" | "25-plus";

export const COMMUNE = "Saint-Laurent-du-Maroni";
export const QUARTIER = "Balaté";

/** A number of the ARCEP fiction range (06 39 98 xx xx), never handed out twice in a run. */
export async function nextPhone(db: Db): Promise<string> {
  const { n } = await one<{ n: number }>(db, `select nextval('${PHONE_SEQUENCE}')::int as n`);
  const digits = String(n).padStart(4, "0");
  return `06 39 98 ${digits.slice(0, 2)} ${digits.slice(2)}`;
}

/**
 * Gives the browser context a young person's session as if earned on the site: the cookie holds a
 * random token and the row its fingerprint, keyed with the run's PHONE_HASH_SECRET. The onboarding
 * cookie is set too, so the first visit lands on the home page.
 */
export async function seedYoungSession(
  db: Db,
  context: BrowserContext,
  { points, trancheAge }: { points: number; trancheAge: TrancheAge | null },
): Promise<{ id: number }> {
  const token = randomBytes(32).toString("base64url");
  const hash = createHmac("sha256", runSecret("phoneHash"))
    .update(`session:${token}`)
    .digest("hex");
  const session = await one<{ id: number }>(
    db,
    `insert into sessions_jeunes (jeton_hash, points, tranche_age, derniere_activite_le)
     values ($1, $2, $3, now()) returning id`,
    [hash, points, trancheAge],
  );
  await context.addCookies([
    { name: "tmp_session", value: token, url: env.baseURL, httpOnly: true, sameSite: "Lax" },
    { name: "tmp_onboarding", value: "1", url: env.baseURL, sameSite: "Lax" },
  ]);
  return session;
}

export async function sessionPoints(db: Db, sessionId: number): Promise<number> {
  const { points } = await one<{ points: string }>(
    db,
    "select points from sessions_jeunes where id = $1",
    [sessionId],
  );
  return Number(points);
}

export type TestReferent = { id: number; email: string; password: string; structure: string };

/**
 * A référent of the test's own, open every day from 8 h to 20 h, with 10 of every product in
 * stock: no other test books its slots or moves its stock.
 */
export async function createReferent(
  api: AdminApi,
  { capacite = 5 }: { capacite?: number } = {},
): Promise<TestReferent> {
  const suffix = randomUUID().slice(0, 8);
  const structure = `Point santé e2e ${suffix}`;
  const email = `e2e-${suffix}@referents.tumeplay.test`;
  const password = randomBytes(18).toString("base64url");
  const commune = await api.findOne("communes", { nom: COMMUNE });
  const referent = await api.create<{ id: number }>("referents", {
    structure,
    email,
    password,
    nomContact: "Accueil e2e",
    typeStructure: "sante",
    reserveAuxEleves: false,
    adresse: `Adresse de test ${suffix}, ${COMMUNE}`,
    horaires: "Tous les jours de 8 h à 20 h",
    canalAlerte: "email",
    actif: true,
    commune: commune.id,
    creneaux: ["1", "2", "3", "4", "5", "6", "7"].map((jour) => ({
      jour,
      debut: "08:00",
      fin: "20:00",
      capacite,
    })),
  });
  const produits = await api.list<{ id: number }>("produits");
  for (const produit of produits) {
    await api.create("stocks", { referent: referent.id, produit: produit.id, quantite: 10 });
  }
  return { id: referent.id, email, password, structure };
}

export async function stockOf(db: Db, referentId: number): Promise<Map<number, number>> {
  const { rows } = await db.query<{ produit_id: number; quantite: string }>(
    "select produit_id, quantite from stocks where referent_id = $1",
    [referentId],
  );
  return new Map(rows.map((row) => [row.produit_id, Number(row.quantite)]));
}

/** Moves an order's slot one hour into the past, so the référent may record a no-show. */
export async function moveSlotToPast(db: Db, code: string): Promise<void> {
  const { rowCount } = await db.query(
    `update commandes set creneau_debut = now() - interval '2 hours',
                          creneau_fin = now() - interval '1 hour'
      where code = $1`,
    [code],
  );
  if (rowCount !== 1) throw new Error(`[e2e] order ${code} not found`);
}

export async function orderByCode(
  db: Db,
  code: string,
): Promise<{ statut: string; prenom: string | null; telephone: string | null }> {
  return one(
    db,
    "select statut::text as statut, prenom, telephone from commandes where code = $1",
    [code],
  );
}

/** The latest order of a session, whatever its status (orders are created through the UI). */
export async function latestOrderOfSession(
  db: Db,
  sessionId: number,
): Promise<{ code: string; statut: string }> {
  return one(
    db,
    `select code, statut::text as statut from commandes where session_id = $1
      order by id desc limit 1`,
    [sessionId],
  );
}

/** Records the hand-over from the back-office (the same status core as the espace référent). */
export async function handOverInBackOffice(api: AdminApi, db: Db, code: string): Promise<Date> {
  const { id } = await one<{ id: number }>(db, "select id from commandes where code = $1", [code]);
  await api.update("commandes", id, { statut: "remise" });
  const { remise_le } = await one<{ remise_le: Date }>(
    db,
    "select remise_le from commandes where id = $1",
    [id],
  );
  return remise_le;
}
