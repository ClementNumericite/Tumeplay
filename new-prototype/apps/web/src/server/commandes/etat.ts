import {
  canTransition,
  LIBELLES_STATUT,
  refundsPoints,
  type StatutCommande,
  STATUTS_COMMANDE,
} from "@repo/domain";
import {
  DATE_DU_STATUT,
  EVENEMENT_DU_STATUT,
  personalDataErasure,
  STATUTS_FINAUX,
} from "@/lib/commandes";
import type { Commande } from "@/payload-types";
import { advisoryLock, inTransaction, query, sql, type Tx } from "../db";
import { logEvent } from "../evenements";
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

export { STATUTS_FINAUX };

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

export type StatusChangeOrder = {
  statut: StatutCommande;
  sessionId: number | null;
  pointsDepenses: number | null;
  creneauDebut: Date;
  trancheAge: Commande["trancheAge"];
  origine: Commande["origine"];
  communeId: number | null;
  referentId: number | null;
  boxId: number | null;
  historique: NonNullable<Commande["historique"]>;
};

/**
 * The rules of one allowed status change, shared by `transitionOrder` and the back-office hook:
 * refund, date, cancellation fields, erasure, history entry (returned) and event (logged in `tx`).
 */
export async function applyStatusChange(
  order: StatusChangeOrder,
  to: StatutCommande,
  options: { acteur: Acteur; detail?: string; motif?: string | null; tx: Tx; now: Date },
): Promise<{ data: OrderChanges & Pick<Commande, "statut" | "historique">; pointsRendus: number }> {
  const { acteur, tx, now } = options;
  const nowIso = now.toISOString();
  const points = order.pointsDepenses ?? 0;
  let pointsRendus = 0;
  if (
    to === "annulee" &&
    refundsPoints(order.statut, acteur) &&
    (acteur !== "jeune" || now.getTime() < order.creneauDebut.getTime()) &&
    order.sessionId !== null &&
    points > 0
  ) {
    const refund = await creditPoints(order.sessionId, points, tx);
    if (refund.ok) pointsRendus = points;
  }
  const detail =
    [options.detail, pointsRendus > 0 ? `${pointsRendus} points rendus` : undefined]
      .filter(Boolean)
      .join(" · ") || null;
  const dateField = DATE_DU_STATUT[to];
  const eventType = EVENEMENT_DU_STATUT[to];
  if (eventType) {
    await logEvent(
      eventType,
      {
        session: order.sessionId,
        trancheAge: order.trancheAge,
        origine: order.origine,
        commune: order.communeId,
        referent: order.referentId,
        box: order.boxId,
        valeur: pointsRendus > 0 ? pointsRendus : null,
      },
      { tx },
    );
  }
  return {
    pointsRendus,
    data: {
      statut: to,
      ...(dateField ? { [dateField]: nowIso } : {}),
      ...(to === "annulee" ? { annuleePar: acteur, annulationMotif: options.motif ?? null } : {}),
      ...(STATUTS_FINAUX.includes(to) ? personalDataErasure(nowIso) : {}),
      historique: [...order.historique, { date: nowIso, statut: to, acteur, detail }],
    },
  };
}

/**
 * The only way the application changes a status: row lock, allowed transition, date, history,
 * refund, erasure on final states and event, in `options.tx` or its own transaction.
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

    const payload = await getPayload();
    const current = await payload.findByID({
      collection: "commandes",
      id: orderId,
      depth: 0,
      select: { historique: true },
      req: tx.req,
    });
    const { data, pointsRendus } = await applyStatusChange(
      {
        statut: from,
        sessionId: row.session_id,
        pointsDepenses: row.points_depenses,
        creneauDebut: new Date(row.creneau_debut),
        trancheAge: row.tranche_age,
        origine: row.origine,
        communeId: row.commune_id,
        referentId: row.referent_id,
        boxId: row.box_id,
        historique: current.historique ?? [],
      },
      to,
      { ...options, tx, now },
    );
    const commande = await payload.update({
      collection: "commandes",
      id: orderId,
      data: { ...options.changes, ...data },
      depth: 0,
      req: tx.req,
    });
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
