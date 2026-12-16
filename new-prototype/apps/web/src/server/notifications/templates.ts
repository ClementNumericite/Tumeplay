import { formatSlot } from "@repo/domain";
import { isGsm7, toGsm7 } from "./gsm";

export const SMS_MAX_LENGTH = 320;

export type SmsVariables = {
  lien_confirmation: { minutes: number; lien: string };
  commande_confirmee: { code: string; creneau: string; structure: string; adresse: string };
  rappel_veille: { creneau: string; structure: string; code: string; lien: string };
  commande_annulee: { code: string; lien: string };
  commande_reprogrammee: { creneau: string; structure: string; code: string };
  alerte_referent: { code: string; creneau: string; box: string; lien: string };
};

export type SmsGabarit = keyof SmsVariables;

const TEMPLATES: { [G in SmsGabarit]: (v: Record<keyof SmsVariables[G], string>) => string } = {
  lien_confirmation: (v) =>
    `TuMePlay : ouvre ce lien pour confirmer ta commande de box (valable ${v.minutes} min) : ${v.lien}`,
  commande_confirmee: (v) =>
    `TuMePlay : commande ${v.code} confirmee. Retrait ${v.creneau} : ${v.structure}, ${v.adresse}. Montre ce code a ton referent.`,
  rappel_veille: (v) =>
    `TuMePlay : rappel, ta box t'attend demain ${v.creneau} : ${v.structure}. Code ${v.code}. Un empechement ? ${v.lien}`,
  commande_annulee: (v) =>
    `TuMePlay : ta commande ${v.code} a ete annulee. Tu peux en refaire une sur ${v.lien}`,
  commande_reprogrammee: (v) =>
    `TuMePlay : ton retrait est reprogramme ${v.creneau} : ${v.structure}. Code ${v.code}.`,
  alerte_referent: (v) =>
    `TuMePlay : nouvelle commande ${v.code} pour ${v.creneau} (${v.box}). Details : ${v.lien}`,
};

/** Caps that keep the longest template under SMS_MAX_LENGTH whatever the back-office contains. */
export const SMS_VARIABLE_MAX_LENGTH: Record<string, number> = {
  minutes: 4,
  code: 12,
  creneau: 50,
  structure: 60,
  adresse: 90,
  box: 40,
  lien: 100,
};

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 3).trimEnd()}...`;
}

/** Renders a youth or référent SMS in GSM-7 without accents; throws when a link is too long to fit. */
export function renderSms<G extends SmsGabarit>(gabarit: G, variables: SmsVariables[G]): string {
  const safe: Record<string, string> = {};
  for (const [name, raw] of Object.entries(variables)) {
    const value = toGsm7(String(raw));
    const max = SMS_VARIABLE_MAX_LENGTH[name] ?? 60;
    if (name === "lien" && value.length > max) {
      throw new RangeError(`SMS link longer than ${max} characters: shorten APP_URL`);
    }
    safe[name] = truncate(value, max);
  }
  const body = TEMPLATES[gabarit](safe as Record<keyof SmsVariables[G], string>);
  if (body.length > SMS_MAX_LENGTH || !isGsm7(body)) {
    throw new RangeError(`SMS ${gabarit} does not fit in ${SMS_MAX_LENGTH} GSM-7 characters`);
  }
  return body;
}

/** "mardi 22 decembre, 14 h 00 - 16 h 00" */
export function creneauSms(debut: Date, fin: Date): string {
  return toGsm7(formatSlot(debut, fin));
}

export function renderReferentAlertEmail(variables: {
  code: string;
  structure: string;
  creneau: string;
  box: string;
  lien: string;
}): { subject: string; text: string } {
  return {
    subject: `Nouvelle commande ${variables.code} – TuMePlay`,
    text: [
      "Bonjour,",
      "",
      `Une nouvelle commande (${variables.code}) a été confirmée pour ${variables.structure}.`,
      `Créneau : ${variables.creneau}.`,
      `Box : ${variables.box}.`,
      "",
      `Préparez la box et retrouvez le détail dans votre espace référent : ${variables.lien}`,
      "",
      "L'équipe TuMePlay Guyane",
    ].join("\n"),
  };
}
