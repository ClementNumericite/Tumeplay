import { createHmac } from "node:crypto";
import type { PostgresAdapter } from "@payloadcms/db-postgres";
import {
  type Alerte,
  alertes,
  commandesParCommuneEtAge,
  debutPeriode,
  faitsDeRemise,
  type Indicateurs,
  indicateurs,
  isPeriode,
  type LigneCommuneAge,
  type LigneFait,
  type LigneReferent,
  type LigneStock,
  type PeriodeJours,
  type Queryable,
  referents,
  stocks,
} from "@repo/pilotage";
import { env } from "@/env";
import { getPayload } from "./payload";

export const PERIODE_PAR_DEFAUT: PeriodeJours = 30;

export type TableauPilotage = {
  periode: PeriodeJours;
  depuis: Date;
  genereLe: Date;
  indicateurs: Indicateurs;
  communesAges: LigneCommuneAge[];
  faits: LigneFait[];
  stocks: LigneStock[];
  referents: LigneReferent[];
  alertes: Alerte[];
};

export function parsePeriode(value: unknown): PeriodeJours {
  const candidate = Number(Array.isArray(value) ? value[0] : value);
  return isPeriode(candidate) ? candidate : PERIODE_PAR_DEFAUT;
}

/** The pool behind Payload's adapter: the pilotage views are read with plain parameterised SQL. */
export async function pilotageDb(): Promise<Queryable> {
  const payload = await getPayload();
  return (payload.db as unknown as PostgresAdapter).pool;
}

export async function loadTableauPilotage(
  periode: PeriodeJours,
  now: Date = new Date(),
): Promise<TableauPilotage> {
  const db = await pilotageDb();
  const depuis = debutPeriode(now, periode);
  const [kpi, communesAges, faits, lignesStock, lignesReferent, lignesAlerte] = await Promise.all([
    indicateurs(db, depuis),
    commandesParCommuneEtAge(db, depuis),
    faitsDeRemise(db, depuis),
    stocks(db),
    referents(db),
    alertes(db),
  ]);
  return {
    periode,
    depuis,
    genereLe: now,
    indicateurs: kpi,
    communesAges,
    faits,
    stocks: lignesStock,
    referents: lignesReferent,
    alertes: lignesAlerte,
  };
}

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

/** Signed Metabase embedding URL (HS256), or null when the three METABASE_* variables are not set. */
export function metabaseEmbedUrl(now: Date = new Date()): string | null {
  const { METABASE_SITE_URL: site, METABASE_EMBED_SECRET: secret } = env;
  const dashboard = Number(env.METABASE_DASHBOARD_ID);
  if (!site || !secret || !Number.isInteger(dashboard) || dashboard <= 0) return null;
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      resource: { dashboard },
      params: {},
      exp: Math.floor(now.getTime() / 1000) + 10 * 60,
    }),
  );
  const signature = createHmac("sha256", secret).update(`${header}.${claims}`).digest("base64url");
  return `${site.replace(/\/$/, "")}/embed/dashboard/${header}.${claims}.${signature}#bordered=false&titled=false`;
}
