export const TYPES_REMISE = ["box_commandee", "autre_box", "kit_partiel"] as const;
export const ORIGINES_ORIENTATION = [
  "seul",
  "pair",
  "partenaire",
  "etablissement",
  "autre",
] as const;
export const SUJETS_ABORDES = [
  "contraception",
  "ist_depistage",
  "consentement",
  "puberte_corps",
  "grossesse",
  "violences",
  "vie_affective",
  "autre",
] as const;
export const ORIENTATIONS = [
  "aucune",
  "cegidd",
  "pmi",
  "medecin_sage_femme",
  "psychologue_mda",
  "assistante_sociale",
  "association",
  "autre",
] as const;
export const DUREES_ECHANGE = ["moins_5", "5_15", "plus_15"] as const;
export const CANAUX_ALERTE = ["email", "sms", "email_sms"] as const;

export const NOTE_MAX_LENGTH = 500;
export const MOTIF_MAX_LENGTH = 200;
