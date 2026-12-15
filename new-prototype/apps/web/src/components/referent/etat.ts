/** State returned by the espace référent Server Actions to their forms. */
export type EtatAction = {
  statut?: "erreur" | "succes";
  message?: string;
  /** Name of the field the error belongs to. */
  champ?: string;
  /** Values to put back in the form after an error. */
  valeurs?: Record<string, string>;
  /** Increases at each submission, so the same message is announced and focused again. */
  essai?: number;
};

export const ETAT_INITIAL: EtatAction = {};
