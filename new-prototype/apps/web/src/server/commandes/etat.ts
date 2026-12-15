import {
  canTransition,
  LIBELLES_STATUT,
  refundsPoints,
  type StatutCommande,
  STATUTS_COMMANDE,
} from "@repo/domain";
import type { Commande } from "@/payload-types";
import { advisoryLock, inTransaction, query, sql, type Tx } from "../db";
import { type EvenementType, logEvent } from "../evenements";
import { getPayload } from "../payload";
import { creditPoints } from "../session";

export type Acteur = "jeune" | "referent" | "equipe" | "systeme";

/** Extra fields written in the same update as the status (new slot, `remise` group, points spent…). */
export type OrderChanges = Partial<
  Omit<
    Commande,
    "id" | "code" | "statut" | "historique" | "createdAt" | "updatedAt" | "donneesEffaceesLe"
  >
>;

export type TransitionResult =
  | { ok: true; commande: Commande; from: StatutCommande; pointsRendus: number }
  | { ok: false; code: "introuvable" | "transition_interdite"; message: string };

export const STATUTS_FINAUX: readonly StatutCommande[] = ["remise", "expiree", "annulee"];

const DATE_DU_STATUT: Partial<Record<StatutCommande, keyof Commande>> = {
  confirmee: "confirmeeLe",
  remise: "remiseLe",
  non_venu: "nonVenuLe",
  expiree: "expireeLe",
  annulee: "annuleeLe",
};

const EVENEMENT_DU_STATUT: Partial<Record<StatutCommande, EvenementType>> = {
  confirmee: "commande_confirmee",
  remise: "commande_remise",
  non_venu: "commande_non_venu",
  expiree: "commande_expiree",
  annulee: "commande_annulee",
};

type LockedOrder = {
  statut: StatutCommande;
  session_id: number | null;
  points_depenses: number | null;
  creneau_debut: string | Date;
  tranche_age: Commande["trancheAge"];
  origine: Commande["origine"];
  commune_id: number | null;
  referent_id: number | null;
  box_id: number | null;
};

function personalDataErasure(now: string) {
  return {
    prenom: null,
    telephone: null,
    empreinteIp: null,
    jetonHash: null,
    donneesEffaceesLe: now,
  };
}

/** Erases first name, phone number, IP fingerprint and SMS-link token; the phone fingerprint stays for the delay rule. */
export async function eraseOrderPersonalData(
  orderId: number,
  options: { tx?: Tx; now?: Date } = {},
): Promise<void> {
  const payload = await getPayload();
  await payload.update({
    collection: "commandes",
    id: orderId,
    data: personalDataErasure((options.now ?? new Date()).toISOString()),
    depth: 0,
    req: options.tx?.req,
  });
}

/**
 * The only way the application changes an order's status. Locks the row, enforces the allowed
 * transitions, stamps the status date, appends `historique`, refunds the session's points on a
 * cancellation that allows it, erases personal data on final states and logs the event — all in
 * `options.tx` when given, otherwise in its own transaction.
 */
export async function transitionOrder(
  orderId: number,
  to: StatutCommande,
  options: {
    acteur: Acteur;
    detail?: string;
    motif?: string;
    changes?: OrderChanges;
    tx?: Tx;
    now?: Date;
  },
): Promise<TransitionResult> {
  if (!STATUTS_COMMANDE.includes(to)) throw new RangeError(`Unknown order status ${to}`);
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  return inTransaction(options.tx, async (tx) => {
    const [row] = await query<LockedOrder>(
      sql`select statut::text as statut, session_id, points_depenses::int as points_depenses,
                 creneau_debut, tranche_age::text as tranche_age, origine::text as origine,
                 commune_id, referent_id, box_id
            from commandes where id = ${orderId} for update`,
      tx,
    );
    if (!row) {
      return { ok: false, code: "introuvable", message: "Cette commande est introuvable." };
    }
    const from = row.statut;
    if (!canTransition(from, to)) {
      return {
        ok: false,
        code: "transition_interdite",
        message: `Une commande « ${LIBELLES_STATUT[from]} » ne peut pas passer à « ${LIBELLES_STATUT[to]} ».`,
      };
    }

    let pointsRendus = 0;
    const beforeSlot = now.getTime() < new Date(row.creneau_debut).getTime();
    if (
      to === "annulee" &&
      refundsPoints(from, options.acteur) &&
      (options.acteur !== "jeune" || beforeSlot) &&
      row.session_id !== null &&
      (row.points_depenses ?? 0) > 0
    ) {
      const refund = await creditPoints(row.session_id, row.points_depenses ?? 0, tx);
      if (refund.ok) pointsRendus = row.points_depenses ?? 0;
    }

    const payload = await getPayload();
    const current = await payload.findByID({
      collection: "commandes",
      id: orderId,
      depth: 0,
      select: { historique: true },
      req: tx.req,
    });
    const detail =
      [options.detail, pointsRendus > 0 ? `${pointsRendus} points rendus` : undefined]
        .filter(Boolean)
        .join(" · ") || null;
    const dateField = DATE_DU_STATUT[to];
    const commande = await payload.update({
      collection: "commandes",
      id: orderId,
      data: {
        ...options.changes,
        statut: to,
        ...(dateField ? { [dateField]: nowIso } : {}),
        ...(to === "annulee"
          ? { annuleePar: options.acteur, annulationMotif: options.motif ?? null }
          : {}),
        ...(STATUTS_FINAUX.includes(to) ? personalDataErasure(nowIso) : {}),
        historique: [
          ...(current.historique ?? []),
          { date: nowIso, statut: to, acteur: options.acteur, detail },
        ],
      },
      depth: 0,
      req: tx.req,
    });

    const eventType = EVENEMENT_DU_STATUT[to];
    if (eventType) {
      await logEvent(
        eventType,
        {
          session: row.session_id,
          trancheAge: row.tranche_age,
          origine: row.origine,
          commune: row.commune_id,
          referent: row.referent_id,
          box: row.box_id,
          valeur: pointsRendus > 0 ? pointsRendus : null,
        },
        { tx },
      );
    }
    return { ok: true, commande, from, pointsRendus };
  });
}

/** Serialises writers of one slot (capacity check + insert/move) until the transaction ends. */
export function lockSlot(tx: Tx, referentId: number, creneauDebut: Date): Promise<void> {
  return advisoryLock(tx, "creneau", referentId, creneauDebut.toISOString());
}

/**
 * Places taken in a slot: confirmed orders plus orders awaiting confirmation whose SMS link has
 * not expired. Call it after `lockSlot` in the same transaction to decide on a new order.
 */
export async function countOccupiedPlaces(
  referentId: number,
  creneauDebut: Date,
  options: { tx?: Tx; now?: Date } = {},
): Promise<number> {
  const now = (options.now ?? new Date()).toISOString();
  const [row] = await query<{ total: number }>(
    sql`select count(*)::int as total from commandes
         where referent_id = ${referentId}
           and creneau_debut = ${creneauDebut.toISOString()}::timestamptz
           and (statut = 'confirmee'
                or (statut = 'a_confirmer'
                    and (jeton_expire_le is null or jeton_expire_le > ${now}::timestamptz)))`,
    options.tx,
  );
  return row?.total ?? 0;
}
