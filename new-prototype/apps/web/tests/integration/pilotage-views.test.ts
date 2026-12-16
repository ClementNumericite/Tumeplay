import type { PostgresAdapter } from "@payloadcms/db-postgres";
import {
  alertes,
  commandesParCommuneEtAge,
  debutPeriode,
  FORBIDDEN_COLUMN_PATTERNS,
  faitsDeRemise,
  indicateurs,
  installViewsSql,
  referents,
  stocks,
  VIEW_NAMES,
} from "@repo/pilotage";
import { beforeAll, describe, expect, it } from "vitest";
import type { Box, Commande, Referent } from "@/payload-types";
import { transitionOrder } from "@/server/commandes/etat";
import { query, sql } from "@/server/db";
import { logEvent } from "@/server/evenements";
import { getPayload } from "@/server/payload";
import { loadTableauPilotage, metabaseEmbedUrl, parsePeriode } from "@/server/pilotage";
import { createBox, createOrder, createReferent, createSession, createTheme } from "./factories";

let pool: PostgresAdapter["pool"];
let referent: Referent;
let box: Box;
let questionRepondue: number;
let faitsAvant: Awaited<ReturnType<typeof faitsDeRemise>>;
let communesAvant: Awaited<ReturnType<typeof commandesParCommuneEtAge>>;
const orders: Partial<Record<Commande["statut"] | "flagged" | "overdue", Commande>> = {};

beforeAll(async () => {
  const payload = await getPayload();
  pool = (payload.db as unknown as PostgresAdapter).pool;
  await pool.query(installViewsSql());

  const { box: created, produits } = await createBox({ produits: 2 });
  box = created;
  ({ referent } = await createReferent({ produits, quantite: 1 }));
  const { session } = await createSession({ points: 2000, trancheAge: "15-17" });
  await query(
    sql`update sessions_jeunes set origine = 'pair', quiz_termines = 2 where id = ${session.id}`,
  );
  await createSession({ points: 0, trancheAge: "11-14" });
  faitsAvant = await faitsDeRemise(pool, debutPeriode(new Date(), 7));
  communesAvant = await commandesParCommuneEtAge(pool, debutPeriode(new Date(), 7));
  const { theme, questions } = await createTheme({ questions: 2 });
  questionRepondue = questions[0]?.id as number;
  await logEvent("quiz_commence", { theme: theme.id, trancheAge: "15-17" });
  await logEvent("reponse_quiz", { theme: theme.id, question: questions[0]?.id, correcte: true });
  await logEvent("reponse_quiz", { theme: theme.id, question: questions[0]?.id, correcte: false });
  await logEvent("quiz_termine", { theme: theme.id, trancheAge: "15-17", session: session.id });

  for (const statut of ["a_confirmer", "confirmee", "non_venu", "annulee", "expiree"] as const) {
    orders[statut] = await createOrder({ statut, referent, box, session });
  }
  const remise = await createOrder({ statut: "confirmee", referent, box, session });
  const handedOver = await transitionOrder(remise.id, "remise", {
    acteur: "referent",
    changes: {
      remise: {
        type: "box_commandee",
        origineOrientation: "pair",
        sujetsAbordes: ["contraception", "consentement"],
        orientations: ["cegidd"],
        dureeEchange: "5_15",
        note: "Ne doit jamais apparaître dans les vues",
      },
    },
  });
  if (!handedOver.ok) throw new Error(handedOver.message);
  orders.remise = handedOver.commande;
  orders.overdue = await createOrder({
    statut: "confirmee",
    referent,
    box,
    creneauDebut: new Date(Date.now() - 5 * 86_400_000),
  });
  orders.flagged = await createOrder({ statut: "confirmee", referent, box });
  await query(sql`update commandes set signalee = true where id = ${orders.flagged.id}`);
});

describe("pilotage views", () => {
  it("are all installed in schema pilotage and return rows on a seeded database", async () => {
    for (const view of VIEW_NAMES) {
      const { rows } = await pool.query(`select * from pilotage.${view}`);
      expect(rows.length, view).toBeGreaterThan(0);
    }
  });

  it("can be re-created over themselves", async () => {
    await pool.query(installViewsSql());
    const { rows } = await pool.query<{ total: number }>(
      `select count(*)::int as total from information_schema.views where table_schema = 'pilotage'`,
    );
    expect(rows[0]?.total).toBe(VIEW_NAMES.length);
  });

  it("expose no first name, phone, hash, token, e-mail or free-text note column", async () => {
    const { rows } = await pool.query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns where table_schema = 'pilotage'`,
    );
    expect(rows.length).toBeGreaterThan(40);
    const leaks = rows.filter((row) =>
      FORBIDDEN_COLUMN_PATTERNS.some((pattern) => pattern.test(row.column_name)),
    );
    expect(leaks).toEqual([]);
  });

  it("never return a personal value stored in the orders", async () => {
    const [personal] = await query<{ telephone: string; telephone_hash: string }>(
      sql`select telephone, telephone_hash from commandes where id = ${orders.confirmee?.id}`,
    );
    for (const view of VIEW_NAMES) {
      const { rows } = await pool.query(`select * from pilotage.${view}`);
      const text = JSON.stringify(rows);
      expect(text, view).not.toContain("Camille");
      expect(text, view).not.toContain(personal?.telephone);
      expect(text, view).not.toContain(personal?.telephone_hash);
      expect(text, view).not.toContain("Ne doit jamais apparaître");
    }
  });

  it("compute the success rate of each question without any session", async () => {
    const { rows } = await pool.query(
      `select reponses, bonnes_reponses, taux_reussite::float as taux from pilotage.v_questions
        where question_id = $1`,
      [questionRepondue],
    );
    expect(rows[0]).toEqual({ reponses: 2, bonnes_reponses: 1, taux: 50 });
  });

  it("describe one order per row in v_commandes, with labels and no identity", async () => {
    const { rows } = await pool.query(`select * from pilotage.v_commandes where commande_id = $1`, [
      orders.non_venu?.id,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      statut: "non_venu",
      statut_libelle: "Non venu",
      tranche_age_libelle: "15 – 17 ans",
      referent: referent.structure,
      box: box.titre,
      active: true,
    });
  });

  it("unnest the hand-over facts", async () => {
    const { rows } = await pool.query<{ fait: string; valeur: string; libelle: string }>(
      `select fait, valeur, libelle from pilotage.v_remises where commande_id = $1 order by fait, valeur`,
      [orders.remise?.id],
    );
    expect(rows).toEqual([
      { fait: "duree", valeur: "5_15", libelle: "5 à 15 min" },
      { fait: "orientation", valeur: "cegidd", libelle: "CeGIDD / centre de santé sexuelle" },
      { fait: "origine_orientation", valeur: "pair", libelle: "Pair éducateur" },
      { fait: "sujet", valeur: "consentement", libelle: "Consentement" },
      { fait: "sujet", valeur: "contraception", libelle: "Contraception" },
      { fait: "type", valeur: "box_commandee", libelle: "La box commandée" },
    ]);
  });

  it("raise the four kinds of alert", async () => {
    const list = await alertes(pool);
    const mine = list.filter((alerte) => alerte.referentId === referent.id);
    expect(mine.map((alerte) => alerte.type).sort()).toEqual(
      expect.arrayContaining([
        "commande_sans_reponse",
        "commande_signalee",
        "referent_inactif",
        "stock_bas",
      ]),
    );
    const overdue = mine.find((alerte) => alerte.type === "commande_sans_reponse");
    expect(overdue).toMatchObject({ gravite: "haute", commandeCode: orders.overdue?.code });
    expect(mine.find((alerte) => alerte.type === "referent_inactif")?.libelle).toBe(
      "Ne s'est jamais connecté",
    );
  });

  it("stop the inactivity alert once the référent logs in recently", async () => {
    await query(
      sql`update referents set derniere_connexion_le = now() - interval '1 day' where id = ${referent.id}`,
    );
    const list = await alertes(pool);
    expect(
      list.some(
        (alerte) => alerte.referentId === referent.id && alerte.type === "referent_inactif",
      ),
    ).toBe(false);
    const row = (await referents(pool)).find((ligne) => ligne.referentId === referent.id);
    expect(row).toMatchObject({ inactif: false, nbCreneaux: 2, boxRemises: 1 });
  });
});

describe("pilotage query helpers", () => {
  it("count young people, relays, quizzes and orders of the period", async () => {
    const kpi = await indicateurs(pool, debutPeriode(new Date(), 30));
    expect(kpi.jeunesConnectes).toBeGreaterThanOrEqual(2);
    expect(kpi.jeunesViaRelais).toBeGreaterThanOrEqual(1);
    expect(kpi.quizTermines).toBeGreaterThanOrEqual(1);
    expect(kpi.commandesParStatut.remise).toBeGreaterThanOrEqual(1);
    expect(kpi.commandesParStatut.non_venu).toBeGreaterThanOrEqual(1);
    expect(kpi.boxRemises).toBeGreaterThanOrEqual(1);
    expect(kpi.commandesEnAttente).toBeGreaterThanOrEqual(4);
    expect(kpi.enAttenteDepuis).toBeInstanceOf(Date);
  });

  it("group orders by commune and age band and count hand-over facts", async () => {
    const depuis = debutPeriode(new Date(), 7);
    const total = (lignes: { trancheAge: string | null; total: number }[]) =>
      lignes
        .filter((ligne) => ligne.trancheAge === "15-17")
        .reduce((sum, ligne) => sum + ligne.total, 0);
    const communes = await commandesParCommuneEtAge(pool, depuis);
    expect(total(communes) - total(communesAvant)).toBe(Object.keys(orders).length);
    const contraception = (lignes: typeof faitsAvant) =>
      lignes.find((ligne) => ligne.fait === "sujet" && ligne.valeur === "contraception")?.total ??
      0;
    const faits = await faitsDeRemise(pool, depuis);
    expect(contraception(faits) - contraception(faitsAvant)).toBe(1);
  });

  it("flag low stock per référent", async () => {
    const lignes = (await stocks(pool)).filter((ligne) => ligne.referentId === referent.id);
    expect(lignes).toHaveLength(2);
    expect(lignes.every((ligne) => ligne.stockBas && ligne.seuil === 3)).toBe(true);
  });

  it("load the whole admin dashboard for a period, defaulting to 30 days", async () => {
    expect(parsePeriode("7")).toBe(7);
    expect(parsePeriode(["90"])).toBe(90);
    expect(parsePeriode("365")).toBe(30);
    const tableau = await loadTableauPilotage(parsePeriode(undefined));
    expect(tableau.periode).toBe(30);
    expect(tableau.alertes.length).toBeGreaterThan(0);
    expect(tableau.stocks.length).toBeGreaterThan(0);
  });

  it("only signs a Metabase URL when the three variables are set", () => {
    expect(metabaseEmbedUrl()).toBeNull();
  });
});
