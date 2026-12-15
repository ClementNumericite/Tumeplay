import { addDays, endOfLocalDay, localDate, localDateTime } from "./time";

export const STATUTS_COMMANDE = [
  "a_confirmer",
  "confirmee",
  "remise",
  "non_venu",
  "expiree",
  "annulee",
] as const;

export type StatutCommande = (typeof STATUTS_COMMANDE)[number];

export const STATUTS_ACTIFS: readonly StatutCommande[] = ["a_confirmer", "confirmee", "non_venu"];

export const STATUTS_OCCUPANT_UN_CRENEAU: readonly StatutCommande[] = ["a_confirmer", "confirmee"];

export const LIBELLES_STATUT: Record<StatutCommande, string> = {
  a_confirmer: "À confirmer",
  confirmee: "Confirmée",
  remise: "Remise",
  non_venu: "Non venu",
  expiree: "Expirée",
  annulee: "Annulée",
};

const TRANSITIONS: Record<StatutCommande, readonly StatutCommande[]> = {
  a_confirmer: ["confirmee", "annulee"],
  confirmee: ["remise", "non_venu", "annulee"],
  non_venu: ["confirmee", "remise", "expiree", "annulee"],
  remise: [],
  expiree: [],
  annulee: [],
};

export function canTransition(from: StatutCommande, to: StatutCommande): boolean {
  // Statuses also come from stored rows and requests: an unknown one must not reach the prototype.
  return Object.hasOwn(TRANSITIONS, from) && TRANSITIONS[from].includes(to);
}

/** The refusal message only shows dates, so the delay counts Cayenne calendar days: 00:00 of day N. */
export function nextOrderAllowedAt(lastRemiseLe: Date | null, delaiJours: number): Date | null {
  if (lastRemiseLe === null) return null;
  return localDateTime(localDate(addDays(lastRemiseLe, delaiJours)), "00:00");
}

export function isDelayElapsed(lastRemiseLe: Date | null, delaiJours: number, now: Date): boolean {
  const allowedAt = nextOrderAllowedAt(lastRemiseLe, delaiJours);
  return allowedAt === null || now.getTime() >= allowedAt.getTime();
}

export function noShowDeadline(creneauFin: Date): Date {
  return endOfLocalDay(creneauFin);
}

export function expiryDate(creneauFin: Date, delaiExpirationJours: number): Date {
  return addDays(noShowDeadline(creneauFin), delaiExpirationJours);
}

/**
 * A young person is only refunded before the slot: `non_venu` is past it by definition, but for a
 * `confirmee` order the caller still has to check that the slot has not started.
 */
export function refundsPoints(
  previous: StatutCommande,
  par: "jeune" | "referent" | "equipe" | "systeme",
): boolean {
  if (par === "systeme") return false;
  if (par === "jeune") return previous === "confirmee";
  return previous === "confirmee" || previous === "non_venu";
}
