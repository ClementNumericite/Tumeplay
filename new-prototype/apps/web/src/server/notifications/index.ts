import { formatSlot, maskPhone, normalizePhone } from "@repo/domain";
import { env } from "@/env";
import type { Box, Commande, Message, Referent } from "@/payload-types";
import { query, sql } from "../db";
import { getPayload } from "../payload";
import { getSmsDriver, type SmsDriver } from "./drivers";
import {
  creneauSms,
  renderReferentAlertEmail,
  renderSms,
  type SmsGabarit,
  type SmsVariables,
} from "./templates";

export { consoleSmsDriver, createHttpSmsDriver, getSmsDriver, type SmsDriver } from "./drivers";
export { isGsm7, toGsm7 } from "./gsm";
export {
  creneauSms,
  renderReferentAlertEmail,
  renderSms,
  SMS_MAX_LENGTH,
  type SmsGabarit,
  type SmsVariables,
} from "./templates";

export type SendResult =
  | { ok: true; messageId: number; statut: "envoye" | "simule" }
  | {
      ok: false;
      code: "destinataire_invalide" | "echec_envoi";
      message: string;
      messageId: number;
    };

type OutboxLinks = { commandeId?: number; referentId?: number };

/** "i•••@example.org": enough for the team to recognise a référent's address in the outbox. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}

async function writeOutbox(
  data: Omit<Message, "id" | "createdAt" | "updatedAt" | "commande" | "referent"> & OutboxLinks,
): Promise<number> {
  const { commandeId, referentId, ...fields } = data;
  const payload = await getPayload();
  const doc = await payload.create({
    collection: "messages",
    data: { ...fields, commande: commandeId ?? null, referent: referentId ?? null },
    depth: 0,
  });
  payload.logger.info(`Message ${doc.id} : ${doc.canal} ${doc.gabarit} ${doc.statut}`);
  return doc.id;
}

function errorText(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 200);
}

/**
 * Renders the template, sends it through the configured driver (or `options.driver`) and records
 * the outbox row with the masked number. Call it after the surrounding transaction has committed.
 */
export async function sendSms<G extends SmsGabarit>(
  gabarit: G,
  to: string,
  variables: SmsVariables[G],
  options: OutboxLinks & { driver?: SmsDriver } = {},
): Promise<SendResult> {
  const { driver = getSmsDriver(), ...links } = options;
  const phone = normalizePhone(to);
  if (!phone.ok) {
    const messageId = await writeOutbox({
      canal: "sms",
      gabarit,
      destinataireMasque: maskPhone(""),
      statut: "echec",
      erreur: "Numéro de destinataire invalide",
      ...links,
    });
    return {
      ok: false,
      code: "destinataire_invalide",
      message: "Ce numéro ne peut pas recevoir de SMS.",
      messageId,
    };
  }
  const body = renderSms(gabarit, variables);
  const destinataireMasque = maskPhone(phone.e164);
  try {
    const { id } = await driver.send({ to: phone.e164, body });
    const statut = driver.name === "console" ? "simule" : "envoye";
    const messageId = await writeOutbox({
      canal: "sms",
      gabarit,
      destinataireMasque,
      statut,
      corps: driver.name === "console" ? body : null,
      idFournisseur: id ?? null,
      ...links,
    });
    if (links.commandeId !== undefined && gabarit !== "alerte_referent") {
      await query(
        sql`update commandes set sms_envoyes = coalesce(sms_envoyes, 0) + 1 where id = ${links.commandeId}`,
      );
    }
    return { ok: true, messageId, statut };
  } catch (error) {
    const messageId = await writeOutbox({
      canal: "sms",
      gabarit,
      destinataireMasque,
      statut: "echec",
      erreur: errorText(error),
      ...links,
    });
    return {
      ok: false,
      code: "echec_envoi",
      message: "Le SMS n'a pas pu être envoyé. Réessaie dans quelques minutes.",
      messageId,
    };
  }
}

/** Through Payload's e-mail adapter; without one (console adapter) the e-mail is only recorded as simulated. */
export async function sendEmail(input: {
  gabarit: Message["gabarit"];
  to: string;
  subject: string;
  text: string;
  commandeId?: number;
  referentId?: number;
}): Promise<SendResult> {
  const { gabarit, to, subject, text, ...links } = input;
  const payload = await getPayload();
  const destinataireMasque = maskEmail(to);
  if (payload.email.name === "console") {
    const messageId = await writeOutbox({
      canal: "email",
      gabarit,
      destinataireMasque,
      statut: "simule",
      corps: `${subject}\n\n${text}`,
      ...links,
    });
    return { ok: true, messageId, statut: "simule" };
  }
  try {
    await payload.sendEmail({ to, from: env.EMAIL_FROM, subject, text });
    const messageId = await writeOutbox({
      canal: "email",
      gabarit,
      destinataireMasque,
      statut: "envoye",
      ...links,
    });
    return { ok: true, messageId, statut: "envoye" };
  } catch (error) {
    const messageId = await writeOutbox({
      canal: "email",
      gabarit,
      destinataireMasque,
      statut: "echec",
      erreur: errorText(error),
      ...links,
    });
    return {
      ok: false,
      code: "echec_envoi",
      message: "L'e-mail n'a pas pu être envoyé.",
      messageId,
    };
  }
}

export type ReferentAlertResult =
  | { ok: true; canaux: ("sms" | "email")[]; echecs: ("sms" | "email")[] }
  | { ok: false; code: "introuvable"; message: string };

/**
 * Alerts the order's référent by SMS and/or e-mail according to `canalAlerte` (e-mail when the
 * alert phone is unusable). Carries no personal data of the young person. Stamps `alerteReferentLe`.
 */
export async function sendReferentAlert(
  commandeId: number,
  options: { driver?: SmsDriver; now?: Date } = {},
): Promise<ReferentAlertResult> {
  const payload = await getPayload();
  const commande: Commande | null = await payload.findByID({
    collection: "commandes",
    id: commandeId,
    depth: 1,
    disableErrors: true,
  });
  const referent = commande?.referent as Referent | number | undefined;
  const box = commande?.box as Box | number | undefined;
  if (!commande || typeof referent !== "object" || typeof box !== "object") {
    return { ok: false, code: "introuvable", message: "Cette commande est introuvable." };
  }
  const debut = new Date(commande.creneauDebut);
  const fin = new Date(commande.creneauFin);
  const lien = `${env.APP_URL}/referent/commandes/${encodeURIComponent(commande.code)}`;
  const canal = referent.canalAlerte ?? "email";
  const phone = referent.telephoneAlerte ? normalizePhone(referent.telephoneAlerte) : null;
  const bySms = canal !== "email" && phone?.ok === true;
  const byEmail = canal !== "sms" || !bySms;
  const links = { commandeId: commande.id, referentId: referent.id };
  const canaux: ("sms" | "email")[] = [];
  const echecs: ("sms" | "email")[] = [];

  if (bySms && phone?.ok) {
    const result = await sendSms(
      "alerte_referent",
      phone.e164,
      { code: commande.code, creneau: creneauSms(debut, fin), box: box.titre, lien },
      { ...links, driver: options.driver },
    );
    (result.ok ? canaux : echecs).push("sms");
  }
  if (byEmail) {
    const { subject, text } = renderReferentAlertEmail({
      code: commande.code,
      structure: referent.structure,
      creneau: formatSlot(debut, fin),
      box: box.titre,
      lien,
    });
    const result = await sendEmail({
      gabarit: "alerte_referent",
      to: referent.email,
      subject,
      text,
      ...links,
    });
    (result.ok ? canaux : echecs).push("email");
  }
  if (canaux.length > 0) {
    const now = (options.now ?? new Date()).toISOString();
    await query(
      sql`update commandes set alerte_referent_le = ${now}::timestamptz where id = ${commande.id}`,
    );
  }
  return { ok: true, canaux, echecs };
}
