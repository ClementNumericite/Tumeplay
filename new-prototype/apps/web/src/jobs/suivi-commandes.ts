import { expiryDate, noShowDeadline, type StatutCommande } from "@repo/domain";
import { query, sql, withTransaction } from "@/server/db";
import { transitionOrder } from "@/server/commandes/etat";
import { loadParametres } from "@/server/parametres";

export type SuiviCommandesResult = {
  ok: true;
  liensExpires: number;
  nonVenus: number;
  expirees: number;
};

type Rule = {
  from: StatutCommande;
  to: StatutCommande;
  detail: string;
  motif?: string;
  due: (row: { creneau_fin: Date; jeton_expire_le: Date | null }) => boolean;
};

type Row = {
  id: number;
  statut: StatutCommande;
  creneau_fin: string;
  jeton_expire_le: string | null;
};

/** Re-reads the order under lock so a concurrent hand-over or reschedule wins over the job. */
async function apply(id: number, rule: Rule, now: Date): Promise<boolean> {
  return withTransaction(async (tx) => {
    const [row] = await query<Row>(
      sql`select id, statut::text as statut, creneau_fin, jeton_expire_le
            from commandes where id = ${id} for update`,
      tx,
    );
    if (!row || row.statut !== rule.from) return false;
    const due = rule.due({
      creneau_fin: new Date(row.creneau_fin),
      jeton_expire_le: row.jeton_expire_le === null ? null : new Date(row.jeton_expire_le),
    });
    if (!due) return false;
    const result = await transitionOrder(id, rule.to, {
      acteur: "systeme",
      detail: rule.detail,
      motif: rule.motif,
      tx,
      now,
    });
    return result.ok;
  });
}

async function sweep(rule: Rule, candidates: { id: number }[], now: Date): Promise<number> {
  let done = 0;
  for (const row of candidates) {
    if (await apply(row.id, rule, now)) done += 1;
  }
  return done;
}

/**
 * Hourly: expired SMS links → annulee, confirmed orders past the end of their slot's day →
 * non_venu, no-shows past `delaiExpirationJours` → expiree (personal data erased).
 */
export async function runSuiviCommandes(
  options: { now?: Date } = {},
): Promise<SuiviCommandesResult> {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const { delaiExpirationJours } = await loadParametres();

  const liensExpires = await sweep(
    {
      from: "a_confirmer",
      to: "annulee",
      detail: "Lien de confirmation expiré",
      motif: "Commande non confirmée à temps",
      due: (row) => row.jeton_expire_le !== null && row.jeton_expire_le <= now,
    },
    await query<{ id: number }>(
      sql`select id from commandes where statut = 'a_confirmer'
             and jeton_expire_le <= ${nowIso}::timestamptz order by id`,
    ),
    now,
  );

  const nonVenus = await sweep(
    {
      from: "confirmee",
      to: "non_venu",
      detail: "Box non retirée le jour du créneau",
      due: (row) => noShowDeadline(row.creneau_fin) <= now,
    },
    await query<{ id: number }>(
      sql`select id from commandes where statut = 'confirmee'
             and creneau_fin < ${nowIso}::timestamptz order by id`,
    ),
    now,
  );

  const expirees = await sweep(
    {
      from: "non_venu",
      to: "expiree",
      detail: `Non retirée ${delaiExpirationJours} jours après le créneau`,
      due: (row) => expiryDate(row.creneau_fin, delaiExpirationJours) <= now,
    },
    await query<{ id: number }>(
      sql`select id from commandes where statut = 'non_venu'
             and creneau_fin < ${nowIso}::timestamptz order by id`,
    ),
    now,
  );

  return { ok: true, liensExpires, nonVenus, expirees };
}
