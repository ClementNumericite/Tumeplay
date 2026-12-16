import { unstable_cache } from "next/cache";
import { cache } from "react";
import { PARAMETRES_TAG } from "@/globals/Parametres";
import type { Parametre } from "@/payload-types";
import type { Tx } from "./db";
import { getPayload } from "./payload";

export type Parametres = {
  commandesOuvertes: boolean;
  messageCommandesFermees: string;
  seuilPointsCommande: number;
  delaiEntreCommandesJours: number;
  horizonCreneauxJours: number;
  delaiMinAvantCreneauHeures: number;
  capaciteCreneauParDefaut: number;
  delaiExpirationJours: number;
  pointsBonneReponse: number;
  pointsReponseNeutre: number;
  pointsMauvaiseReponse: number;
  nbQuestionsParQuiz: number;
  validiteLienSmsMinutes: number;
  maxSmsParNumeroParJour: number;
  maxCommandesParIpParJour: number;
  plafondSmsParJour: number;
  rappelVeilleActif: boolean;
  dureeConservationEmpreinteJours: number;
  seuilStockBasParDefaut: number;
  delaiAlerteCommandeSansReponseJours: number;
  delaiReferentInactifJours: number;
  emailContact: string | null;
};

export const PARAMETRES_PAR_DEFAUT: Parametres = {
  commandesOuvertes: true,
  messageCommandesFermees: "Les commandes de box sont momentanément fermées. Reviens bientôt !",
  seuilPointsCommande: 1000,
  delaiEntreCommandesJours: 7,
  horizonCreneauxJours: 14,
  delaiMinAvantCreneauHeures: 12,
  capaciteCreneauParDefaut: 5,
  delaiExpirationJours: 7,
  pointsBonneReponse: 100,
  pointsReponseNeutre: 30,
  pointsMauvaiseReponse: 25,
  nbQuestionsParQuiz: 10,
  validiteLienSmsMinutes: 30,
  maxSmsParNumeroParJour: 3,
  maxCommandesParIpParJour: 5,
  plafondSmsParJour: 300,
  rappelVeilleActif: true,
  dureeConservationEmpreinteJours: 365,
  seuilStockBasParDefaut: 3,
  delaiAlerteCommandeSansReponseJours: 2,
  delaiReferentInactifJours: 30,
  emailContact: null,
};

function withDefaults(doc: Partial<Parametre>): Parametres {
  const result = { ...PARAMETRES_PAR_DEFAUT };
  for (const key of Object.keys(PARAMETRES_PAR_DEFAUT) as (keyof Parametres)[]) {
    const value = doc[key];
    if (value !== null && value !== undefined) Object.assign(result, { [key]: value });
  }
  return result;
}

/** Uncached read: business rules (orders, quiz points) must see the latest saved values. */
export async function loadParametres(tx?: Tx): Promise<Parametres> {
  const payload = await getPayload();
  const doc = await payload.findGlobal({ slug: "parametres", depth: 0, req: tx?.req });
  return withDefaults(doc);
}

/**
 * Display-only read, deduplicated per request and cached across requests until the global's
 * afterChange hook revalidates the tag (the first request after a save may still be stale).
 */
export const getParametres: () => Promise<Parametres> = cache(
  unstable_cache(() => loadParametres(), ["parametres"], {
    tags: [PARAMETRES_TAG],
    revalidate: 3600,
  }),
);
