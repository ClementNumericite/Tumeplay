import { sql } from "@payloadcms/db-postgres";
import {
  addDays,
  endOfLocalDay,
  generateOrderCode,
  localDate,
  localDateTime,
  normalizePhone,
  type StatutCommande,
  type TrancheAge,
} from "@repo/domain";
import type { Commande } from "@/payload-types";
import { fingerprint } from "@/server/crypto";
import { getPayload } from "@/server/payload";

// Fictional activity for the steering screens (no real person): run on a seeded development
// database only, once (`pnpm --filter @repo/web db:seed:demo`).
if (process.env.NODE_ENV === "production") throw new Error("Demo activity is for development only");

const payload = await getPayload();
const db = payload.db.drizzle;

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(2026);
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const now = new Date();
const latest = new Date(now.getTime() - 10 * 60_000);
const daysAgo = (days: number, hhmm = "10:00") => {
  const at = localDateTime(localDate(addDays(now, -days)), hhmm);
  return days >= 0 && at > latest ? latest : at;
};

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return (await db.execute(statement)).rows as T[];
}

const [existing] = await rows<{ total: number }>(sql`select count(*)::int as total from commandes`);
if ((existing?.total ?? 0) > 0) {
  payload.logger.info("Activité de démonstration : des commandes existent déjà, rien à faire.");
  await payload.destroy();
  process.exit(0);
}

const referents = await rows<{ id: number; commune_id: number; email: string }>(
  sql`select id, commune_id, email from referents order by id`,
);
const referentDeDemo = referents.find((r) => r.email === "centre.sante@referents.tumeplay.test");
const quartiers = await rows<{ id: number; commune_id: number }>(
  sql`select id, commune_id from quartiers order by id`,
);
const relais = await rows<{ id: number; type: "pair" | "partenaire" }>(
  sql`select id, type::text as type from relais order by id`,
);
const themes = await rows<{ id: number }>(sql`select id from themes where quiz_actif order by id`);
const questions = await rows<{ id: number; theme_id: number }>(
  sql`select id, theme_id from questions where actif order by id`,
);
const boxes = await rows<{ id: number; type: string }>(
  sql`select id, type::text as type from boxes where actif order by id`,
);
if (referents.length === 0 || themes.length === 0 || boxes.length === 0) {
  throw new Error("Run the main seed first (pnpm db:seed)");
}

const TRANCHES: readonly TrancheAge[] = ["11-14", "15-17", "15-17", "18-24", "18-24", "25-plus"];

type DemoSession = {
  id: number;
  tranche: TrancheAge;
  origine: string;
  relais: number | null;
  jour: number;
};
const sessions: DemoSession[] = [];
const events: ReturnType<typeof sql>[] = [];
const event = (
  type: string,
  at: Date,
  fields: {
    session?: number;
    theme?: number;
    question?: number;
    correcte?: boolean;
    tranche?: string;
    origine?: string;
    commune?: number;
    referent?: number;
    box?: number;
  },
) =>
  events.push(
    sql`(${type}, ${type === "reponse_quiz" ? null : (fields.session?.toString() ?? null)},
         ${fields.theme ?? null}, ${fields.question ?? null}, ${fields.correcte ?? null},
         ${fields.tranche ?? null}, ${fields.origine ?? null}, ${fields.commune ?? null},
         ${fields.referent ?? null}, ${fields.box ?? null}, ${at.toISOString()}::timestamptz,
         ${at.toISOString()}::timestamptz)`,
  );

for (let index = 0; index < 90; index += 1) {
  const jour = between(0, 88);
  const roll = random();
  const relay =
    roll < 0.25
      ? relais.find((r) => r.type === "pair")
      : roll < 0.4
        ? relais.find((r) => r.type === "partenaire")
        : undefined;
  const tranche = pick(TRANCHES);
  const quiz = between(0, 4);
  const created = daysAgo(
    jour,
    `${String(between(8, 20)).padStart(2, "0")}:${pick(["05", "20", "40"])}`,
  );
  const [row] = await rows<{ id: number }>(
    sql`insert into sessions_jeunes (jeton_hash, points, tranche_age, origine, relais_id, quiz_termines,
                                     derniere_activite_le, created_at, updated_at)
        values (${fingerprint("session", `demo-${index}-${created.toISOString()}`)}, ${quiz * 600},
                ${tranche}, ${relay?.type ?? "seul"}, ${relay?.id ?? null}, ${quiz},
                ${addDays(created, Math.min(jour, between(0, 3))).toISOString()}::timestamptz,
                ${created.toISOString()}::timestamptz, ${created.toISOString()}::timestamptz)
        returning id`,
  );
  if (!row) continue;
  const session = {
    id: row.id,
    tranche,
    origine: relay?.type ?? "seul",
    relais: relay?.id ?? null,
    jour,
  };
  sessions.push(session);
  event("session_creee", created, { session: row.id, origine: session.origine });
  event("age_renseigne", created, { session: row.id, tranche });
  for (let q = 0; q < quiz + (random() < 0.3 ? 1 : 0); q += 1) {
    const theme = pick(themes).id;
    const at = new Date(created.getTime() + (q + 1) * 15 * 60_000);
    event("quiz_commence", at, { session: row.id, theme, tranche });
    if (q >= quiz) continue;
    const pool = questions.filter((question) => question.theme_id === theme);
    for (let answer = 0; answer < 10 && pool.length > 0; answer += 1) {
      event("reponse_quiz", at, {
        theme,
        question: pick(pool).id,
        correcte: random() < 0.68,
        tranche,
      });
    }
    event("quiz_termine", at, { session: row.id, theme, tranche });
  }
}

type Plan = {
  statut: StatutCommande;
  slotDays: number;
  createdDays: number;
  flagged?: boolean;
  /** Gives the référent of the demo guide an order to hand over today and a young person to call back. */
  pourDemo?: boolean;
};
const plans: Plan[] = [
  ...Array.from({ length: 22 }, () => {
    const created = between(4, 85);
    return { statut: "remise" as const, createdDays: created, slotDays: created - between(1, 3) };
  }),
  { statut: "confirmee", createdDays: 1, slotDays: 0, pourDemo: true },
  ...Array.from({ length: 6 }, () => ({
    statut: "confirmee" as const,
    createdDays: between(0, 2),
    slotDays: -between(1, 6),
  })),
  { statut: "confirmee", createdDays: 7, slotDays: 4 },
  { statut: "confirmee", createdDays: 2, slotDays: -2, flagged: true },
  ...Array.from({ length: 3 }, () => ({
    statut: "a_confirmer" as const,
    createdDays: 0,
    slotDays: -between(2, 5),
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    statut: "non_venu" as const,
    createdDays: between(4, 8),
    slotDays: between(1, 3),
    pourDemo: index === 0,
  })),
  ...Array.from({ length: 4 }, () => {
    const created = between(15, 80);
    return { statut: "expiree" as const, createdDays: created, slotDays: created - 2 };
  }),
  ...Array.from({ length: 6 }, () => {
    const created = between(1, 80);
    return { statut: "annulee" as const, createdDays: created, slotDays: created - 2 };
  }),
];

const SUJETS = [
  "contraception",
  "ist_depistage",
  "consentement",
  "puberte_corps",
  "grossesse",
  "violences",
  "vie_affective",
] as const;
const ORIENTATIONS = [
  "aucune",
  "aucune",
  "cegidd",
  "pmi",
  "medecin_sage_femme",
  "psychologue_mda",
  "association",
] as const;
const DUREES = ["moins_5", "5_15", "5_15", "plus_15"] as const;
const orderable = sessions.filter((session) => session.tranche !== "25-plus");
const usedCodes = new Set<string>();

for (const [index, plan] of plans.entries()) {
  const session = pick(orderable);
  const tire = pick(referents);
  const referent = plan.pourDemo && referentDeDemo ? referentDeDemo : tire;
  const quartier = pick(quartiers.filter((q) => q.commune_id === referent.commune_id));
  const box = pick(boxes.filter((b) => b.type === "thematique"));
  const created =
    plan.statut === "a_confirmer"
      ? new Date(now.getTime() - between(2, 20) * 60_000)
      : daysAgo(plan.createdDays, `${String(between(9, 19)).padStart(2, "0")}:15`);
  const debut = daysAgo(plan.slotDays, pick(["09:00", "14:00"]));
  const fin = new Date(debut.getTime() + 2 * 3_600_000);
  const phone = normalizePhone(`063998${String(5000 + index).padStart(4, "0")}`);
  if (!phone.ok) throw new Error("Invalid fictional phone number");
  let code = generateOrderCode((max) => Math.floor(random() * max));
  while (usedCodes.has(code)) code = generateOrderCode((max) => Math.floor(random() * max));
  usedCodes.add(code);
  const final = plan.statut === "remise" || plan.statut === "expiree" || plan.statut === "annulee";
  const confirmedAt = new Date(created.getTime() + between(2, 25) * 60_000);
  const closedAt =
    plan.statut === "remise"
      ? new Date(debut.getTime() + between(10, 90) * 60_000)
      : plan.statut === "annulee"
        ? new Date(created.getTime() + 3_600_000)
        : plan.statut === "expiree"
          ? addDays(fin, 8)
          : null;
  const historique: NonNullable<Commande["historique"]> = [
    { date: created.toISOString(), statut: "a_confirmer", acteur: "jeune" },
  ];
  if (plan.statut !== "a_confirmer" && plan.statut !== "annulee") {
    historique.push({ date: confirmedAt.toISOString(), statut: "confirmee", acteur: "jeune" });
  }
  if (plan.statut === "non_venu" || plan.statut === "expiree") {
    historique.push({
      date: endOfLocalDay(fin).toISOString(),
      statut: "non_venu",
      acteur: "systeme",
    });
  }
  if (closedAt && final) {
    historique.push({
      date: closedAt.toISOString(),
      statut: plan.statut,
      acteur:
        plan.statut === "remise"
          ? "referent"
          : plan.statut === "annulee"
            ? pick(["jeune", "referent", "equipe"] as const)
            : "systeme",
    });
  }
  const doc = await payload.create({
    collection: "commandes",
    data: {
      code,
      statut: plan.statut,
      box: box.id,
      langueLivret: "fr",
      referent: referent.id,
      creneauDebut: debut.toISOString(),
      creneauFin: fin.toISOString(),
      prenom: final ? null : pick(["Alex", "Sam", "Noa", "Lou", "Eden"]),
      telephone: final ? null : phone.e164,
      telephoneHash: fingerprint("tel", phone.e164),
      trancheAge: session.tranche,
      commune: referent.commune_id,
      quartier: quartier?.id ?? null,
      origine: session.origine as Commande["origine"],
      relais: session.relais,
      session: session.id,
      pointsDepenses: plan.statut === "a_confirmer" ? 0 : 1000,
      consentementSms: true,
      smsEnvoyes: plan.statut === "a_confirmer" ? 1 : 2,
      confirmeeLe: historique.some((h) => h.statut === "confirmee")
        ? confirmedAt.toISOString()
        : null,
      jetonExpireLe: new Date(created.getTime() + 30 * 60_000).toISOString(),
      alerteReferentLe: plan.statut === "a_confirmer" ? null : confirmedAt.toISOString(),
      remiseLe: plan.statut === "remise" ? closedAt?.toISOString() : null,
      nonVenuLe:
        plan.statut === "non_venu" || plan.statut === "expiree"
          ? endOfLocalDay(fin).toISOString()
          : null,
      expireeLe: plan.statut === "expiree" ? closedAt?.toISOString() : null,
      annuleeLe: plan.statut === "annulee" ? closedAt?.toISOString() : null,
      annuleePar: plan.statut === "annulee" ? (historique.at(-1)?.acteur ?? "jeune") : null,
      annulationMotif: plan.statut === "annulee" ? "Démonstration" : null,
      donneesEffaceesLe: final ? closedAt?.toISOString() : null,
      signalee: plan.flagged ?? false,
      motifsSignalement: plan.flagged ? ["numero_insistant"] : [],
      remise:
        plan.statut === "remise"
          ? {
              type: random() < 0.85 ? "box_commandee" : "kit_partiel",
              origineOrientation:
                session.origine === "seul"
                  ? pick(["seul", "etablissement", "autre"] as const)
                  : (session.origine as "pair" | "partenaire"),
              sujetsAbordes: [...new Set([pick(SUJETS), pick(SUJETS)])],
              orientations: [pick(ORIENTATIONS)],
              dureeEchange: pick(DUREES),
            }
          : undefined,
      historique,
    },
    depth: 0,
  });
  await db.execute(
    sql`update commandes set created_at = ${created.toISOString()}::timestamptz where id = ${doc.id}`,
  );
  const fields = {
    session: session.id,
    tranche: session.tranche,
    origine: session.origine,
    commune: referent.commune_id,
    referent: referent.id,
    box: box.id,
  };
  event("commande_creee", created, fields);
  for (const step of historique.slice(1)) {
    event(`commande_${step.statut}`, new Date(step.date), fields);
  }
}

for (let start = 0; start < events.length; start += 500) {
  await db.execute(
    sql`insert into evenements (type, session, theme_id, question_id, correcte, tranche_age, origine,
                                commune_id, referent_id, box_id, created_at, updated_at)
        values ${sql.join(events.slice(start, start + 500), sql`, `)}`,
  );
}

const [first, second, third, fourth] = referents;
for (const [referent, days] of [
  [first, 1],
  [second, 3],
  [third, 0],
  [fourth, 45],
] as const) {
  if (referent) {
    await db.execute(
      sql`update referents set derniere_connexion_le = ${daysAgo(days, "08:30").toISOString()}::timestamptz where id = ${referent.id}`,
    );
  }
}
await db.execute(
  sql`update stocks set quantite = 1 where id in (
        select id from stocks where referent_id = ${second?.id ?? 0} order by id limit 2)`,
);
await db.execute(
  sql`update stocks set quantite = 0 where id in (
        select id from stocks where referent_id = ${fourth?.id ?? 0} order by id limit 1)`,
);

payload.logger.info(
  `Activité de démonstration : ${sessions.length} sessions, ${plans.length} commandes, ${events.length} événements.`,
);
await payload.destroy();
