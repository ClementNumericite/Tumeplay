import type { StatutCommande } from "@repo/domain";
import type { ChipTone } from "@repo/ui";
import type {
  CANAUX_ALERTE,
  DUREES_ECHANGE,
  ORIENTATIONS,
  ORIGINES_ORIENTATION,
  SUJETS_ABORDES,
  TYPES_REMISE,
} from "./options";

export const LIBELLES_TYPE_REMISE: Record<(typeof TYPES_REMISE)[number], string> = {
  box_commandee: "La box commandée",
  autre_box: "Une autre box",
  kit_partiel: "Un kit partiel",
};

export const LIBELLES_ORIGINE: Record<(typeof ORIGINES_ORIENTATION)[number], string> = {
  seul: "Venu seul",
  pair: "Pair éducateur",
  partenaire: "Partenaire",
  etablissement: "Établissement scolaire",
  autre: "Autre",
};

export const LIBELLES_SUJET: Record<(typeof SUJETS_ABORDES)[number], string> = {
  contraception: "Contraception",
  ist_depistage: "IST et dépistage",
  consentement: "Consentement",
  puberte_corps: "Puberté et corps",
  grossesse: "Grossesse",
  violences: "Violences",
  vie_affective: "Vie affective",
  autre: "Autre",
};

export const LIBELLES_ORIENTATION: Record<(typeof ORIENTATIONS)[number], string> = {
  aucune: "Aucune",
  cegidd: "CeGIDD / centre de santé sexuelle",
  pmi: "PMI",
  medecin_sage_femme: "Médecin / sage-femme",
  psychologue_mda: "Psychologue / Maison des adolescents",
  assistante_sociale: "Assistante sociale",
  association: "Association",
  autre: "Autre",
};

export const LIBELLES_DUREE: Record<(typeof DUREES_ECHANGE)[number], string> = {
  moins_5: "Moins de 5 min",
  "5_15": "5 à 15 min",
  plus_15: "Plus de 15 min",
};

export const LIBELLES_CANAL: Record<(typeof CANAUX_ALERTE)[number], string> = {
  email: "E-mail",
  sms: "SMS",
  email_sms: "E-mail et SMS",
};

export const LIBELLES_ACTEUR: Record<string, string> = {
  jeune: "Jeune",
  referent: "Référent",
  equipe: "Équipe TuMePlay",
  systeme: "Automatique",
};

export const LIBELLES_LANGUE: Record<"fr" | "nenge", string> = {
  fr: "Français",
  nenge: "Nenge tongo",
};

export const JOURS: { value: string; label: string }[] = [
  { value: "1", label: "Lundi" },
  { value: "2", label: "Mardi" },
  { value: "3", label: "Mercredi" },
  { value: "4", label: "Jeudi" },
  { value: "5", label: "Vendredi" },
  { value: "6", label: "Samedi" },
  { value: "7", label: "Dimanche" },
];

/** "À rappeler" is the référent's word for a no-show. */
export const STATUT_CHIP: Record<StatutCommande, { tone: ChipTone; label: string }> = {
  a_confirmer: { tone: "warning", label: "À confirmer" },
  confirmee: { tone: "success", label: "Confirmée" },
  non_venu: { tone: "danger", label: "À rappeler" },
  remise: { tone: "accent", label: "Remise" },
  expiree: { tone: "neutral", label: "Expirée" },
  annulee: { tone: "neutral", label: "Annulée" },
};
