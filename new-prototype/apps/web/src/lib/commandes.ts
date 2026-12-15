import type { StatutCommande } from "@repo/domain";
import type { Commande, Evenement } from "../payload-types";

export const STATUTS_FINAUX: readonly StatutCommande[] = ["remise", "expiree", "annulee"];

export const DATE_DU_STATUT: Partial<Record<StatutCommande, keyof Commande>> = {
  confirmee: "confirmeeLe",
  remise: "remiseLe",
  non_venu: "nonVenuLe",
  expiree: "expireeLe",
  annulee: "annuleeLe",
};

export const EVENEMENT_DU_STATUT: Partial<Record<StatutCommande, Evenement["type"]>> = {
  confirmee: "commande_confirmee",
  remise: "commande_remise",
  non_venu: "commande_non_venu",
  expiree: "commande_expiree",
  annulee: "commande_annulee",
};

/** The phone fingerprint stays: the delay rule between two boxes needs it. */
export function personalDataErasure(nowIso: string) {
  return {
    prenom: null,
    telephone: null,
    empreinteIp: null,
    jetonHash: null,
    donneesEffaceesLe: nowIso,
  };
}
