import type { StatutCommande } from "./orders";
import { addDays } from "./time";

/** An order awaits its hand-over while it is `confirmee` or `non_venu`. */
export function isOrderOverdue(
  o: { statut: StatutCommande; creneauFin: Date },
  now: Date,
  delaiJours: number,
): boolean {
  const awaitsHandOver = o.statut === "confirmee" || o.statut === "non_venu";
  return awaitsHandOver && now.getTime() >= addDays(o.creneauFin, delaiJours).getTime();
}

export function isReferentInactive(
  r: { derniereConnexionLe: Date | null; nbCreneaux: number },
  now: Date,
  delaiJours: number,
): boolean {
  if (r.nbCreneaux <= 0 || r.derniereConnexionLe === null) return true;
  return now.getTime() >= addDays(r.derniereConnexionLe, delaiJours).getTime();
}
