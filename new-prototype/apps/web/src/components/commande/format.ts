import { formatSlot, formatTime } from "@repo/domain";
import { typo } from "@repo/ui";

export const ETAPES_COMMANDE = [
  "Choix de la box",
  "Mode de retrait",
  "Référent et créneau",
  "Informations",
  "Récapitulatif",
] as const;

export const LIBELLES_LANGUE = { fr: "Français", nenge: "Nenge tongo" } as const;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Mardi 22 décembre, 14 h 00 – 16 h 00", typographic spaces included. */
export function creneauLibelle(debut: string, fin: string): string {
  return typo(capitalize(formatSlot(new Date(debut), new Date(fin))));
}

export function heureLibelle(iso: string): string {
  return typo(formatTime(new Date(iso)));
}

export function articleLibelle({ nom, quantite }: { nom: string; quantite: number }): string {
  return typo(quantite > 1 ? `${quantite} × ${nom}` : nom);
}

/** Live formatting of a French national number while typing: "06 94 12 34 56". */
export function formatPhoneInput(value: string): string {
  if (!/^[\d\s.-]*$/.test(value)) return value;
  const digits = value.replace(/\D/g, "").slice(0, 10);
  return digits.replace(/(\d{2})(?=\d)/g, "$1 ");
}
