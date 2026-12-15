export type ChampInformations = "prenom" | "telephone" | "commune" | "quartier";

export type EtatFormulaire = {
  message?: string;
  champ?: string;
  /** Changes on every refusal so the client can announce and focus it again. */
  essai?: number;
};

export type EtatInformations = {
  erreurs: Partial<Record<ChampInformations, string>>;
  valeurs?: { prenom: string; telephone: string; communeId: string; quartierId: string };
  essai?: number;
};

export type EtatValidation = EtatFormulaire & {
  /** Where the young person can fix the refusal. */
  lien?: { href: string; libelle: string };
};

export type EtatRenvoi = {
  statut: "initial" | "envoye" | "erreur";
  message?: string;
  attente: number;
  essai?: number;
};
