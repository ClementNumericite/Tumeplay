import {
  LIBELLES_STATUT,
  LIBELLES_TRANCHE_AGE,
  STATUTS_COMMANDE,
  TRANCHES_AGE,
} from "@repo/domain";

type Option = { label: string; value: string };

export const trancheAgeOptions: Option[] = TRANCHES_AGE.map((value) => ({
  value,
  label: LIBELLES_TRANCHE_AGE[value],
}));

export const statutCommandeOptions: Option[] = STATUTS_COMMANDE.map((value) => ({
  value,
  label: LIBELLES_STATUT[value],
}));

export const langueOptions: Option[] = [
  { value: "fr", label: "Français" },
  { value: "nenge", label: "Nenge tongo" },
];

export const origineOptions: Option[] = [
  { value: "seul", label: "Seul·e" },
  { value: "pair", label: "Pair éducateur" },
  { value: "partenaire", label: "Partenaire" },
];

export const acteurOptions: Option[] = [
  { value: "jeune", label: "Jeune" },
  { value: "referent", label: "Référent" },
  { value: "equipe", label: "Équipe" },
  { value: "systeme", label: "Système" },
];

export const jourOptions: Option[] = [
  { value: "1", label: "Lundi" },
  { value: "2", label: "Mardi" },
  { value: "3", label: "Mercredi" },
  { value: "4", label: "Jeudi" },
  { value: "5", label: "Vendredi" },
  { value: "6", label: "Samedi" },
  { value: "7", label: "Dimanche" },
];
