import { addDays } from "@repo/domain";
import { query, sql } from "@/server/db";
import { loadParametres } from "@/server/parametres";

export const INACTIVITE_SESSION_JOURS = 180;
export const CONSERVATION_LIMITES_DEBIT_JOURS = 2;
export const CONSERVATION_CORPS_MESSAGES_JOURS = 7;
/** Outbox rows (masked recipient, status) are deleted after this many days. */
export const CONSERVATION_MESSAGES_JOURS = 90;
/** Replaces the phone fingerprint once its retention period is over (the column is required). */
export const EMPREINTE_EFFACEE = "efface";

export type PurgeResult = {
  ok: true;
  sessions: number;
  limitesDebit: number;
  empreintes: number;
  corpsMessages: number;
  messages: number;
};

async function count(statement: ReturnType<typeof sql>): Promise<number> {
  const [row] = await query<{ total: number }>(statement);
  return row?.total ?? 0;
}

/** Daily retention rules of the privacy notice. */
export async function runPurge(options: { now?: Date } = {}): Promise<PurgeResult> {
  const now = options.now ?? new Date();
  const { dureeConservationEmpreinteJours } = await loadParametres();
  const before = (days: number) => addDays(now, -days).toISOString();

  const sessions = await count(
    sql`with gone as (
          delete from sessions_jeunes
           where greatest(updated_at, coalesce(derniere_activite_le, updated_at))
                 < ${before(INACTIVITE_SESSION_JOURS)}::timestamptz
          returning 1)
        select count(*)::int as total from gone`,
  );
  const limitesDebit = await count(
    sql`with gone as (
          delete from limites_debit
           where fenetre_debut < ${before(CONSERVATION_LIMITES_DEBIT_JOURS)}::timestamptz
          returning 1)
        select count(*)::int as total from gone`,
  );
  const empreintes = await count(
    sql`with done as (
          update commandes set telephone_hash = ${EMPREINTE_EFFACEE}, updated_at = now()
           where statut in ('remise', 'expiree', 'annulee')
             and telephone_hash <> ${EMPREINTE_EFFACEE}
             and coalesce(remise_le, expiree_le, annulee_le, created_at)
                 < ${before(dureeConservationEmpreinteJours)}::timestamptz
          returning 1)
        select count(*)::int as total from done`,
  );
  const messages = await count(
    sql`with gone as (
          delete from messages
           where created_at < ${before(CONSERVATION_MESSAGES_JOURS)}::timestamptz
          returning 1)
        select count(*)::int as total from gone`,
  );
  const corpsMessages = await count(
    sql`with done as (
          update messages set corps = null, updated_at = now()
           where corps is not null
             and created_at < ${before(CONSERVATION_CORPS_MESSAGES_JOURS)}::timestamptz
          returning 1)
        select count(*)::int as total from done`,
  );
  return { ok: true, sessions, limitesDebit, empreintes, corpsMessages, messages };
}
