"use server";

import { normalizeOrderCode } from "@repo/domain";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { EtatAction } from "@/components/referent/etat";
import { clientIp } from "@/server/rate-limit";
import {
  CANAUX_ALERTE,
  cancelByReferent,
  changePassword,
  DUREES_ECHANGE,
  getOrder,
  handOver,
  logCallback,
  LOGIN_PATH,
  loginReferent,
  logoutReferent,
  markNoShow,
  ORIENTATIONS,
  ORIGINES_ORIENTATION,
  requestPasswordReset,
  requireReferent,
  reschedule,
  resetReferentPassword,
  saveProfile,
  saveSlots,
  saveStock,
  SUJETS_ABORDES,
  TYPES_REMISE,
} from "@/server/referent";

const text = (max: number) =>
  z
    .string()
    .max(max)
    .catch("")
    .transform((value) => value.trim());

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function erreur(previous: EtatAction, message: string, champ?: string): EtatAction {
  return { statut: "erreur", message, champ, essai: (previous.essai ?? 0) + 1 };
}

function succes(previous: EtatAction, message: string): EtatAction {
  return { statut: "succes", message, essai: (previous.essai ?? 0) + 1 };
}

function orderPath(code: string, ok?: string): string {
  return `/referent/commandes/${encodeURIComponent(code)}${ok ? `?ok=${ok}` : ""}`;
}

function codeOf(formData: FormData): string {
  return normalizeOrderCode(field(formData, "code")) ?? "";
}

export async function loginAction(previous: EtatAction, formData: FormData): Promise<EtatAction> {
  const parsed = z
    .object({ email: z.string().trim().min(1).max(254), password: z.string().min(1).max(200) })
    .safeParse({ email: field(formData, "email"), password: field(formData, "password") });
  if (!parsed.success) {
    return {
      ...erreur(previous, "Indiquez votre adresse e-mail et votre mot de passe."),
      valeurs: { email: field(formData, "email") },
    };
  }
  const result = await loginReferent(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    return { ...erreur(previous, result.message), valeurs: { email: parsed.data.email } };
  }
  redirect("/referent");
}

export async function logoutAction(): Promise<void> {
  await logoutReferent();
  redirect(`${LOGIN_PATH}?deconnecte=1`);
}

export async function requestResetAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const email = z.email().max(254).safeParse(field(formData, "email").trim());
  if (!email.success) {
    return erreur(
      previous,
      "Indiquez une adresse e-mail valide, par exemple nom@example.org.",
      "email",
    );
  }
  const result = await requestPasswordReset(email.data, { ip: await clientIp() });
  return succes(previous, result.message);
}

export async function resetPasswordAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const result = await resetReferentPassword(
    field(formData, "token"),
    field(formData, "password"),
    field(formData, "confirmation"),
  );
  if (!result.ok) {
    return erreur(
      previous,
      result.message,
      result.code === "lien_invalide" ? undefined : "password",
    );
  }
  redirect(`${LOGIN_PATH}?reinitialise=1`);
}

export async function searchOrderAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const saisie = field(formData, "code").slice(0, 40);
  const code = normalizeOrderCode(saisie);
  if (!code) {
    return {
      ...erreur(previous, "Ce code n'est pas valide. Exemple : TMP-7K3F.", "code"),
      valeurs: { code: saisie },
    };
  }
  if (!(await getOrder(referent.id, code))) {
    return {
      ...erreur(previous, `Aucune commande de votre structure ne porte le code ${code}.`, "code"),
      valeurs: { code: saisie },
    };
  }
  redirect(orderPath(code));
}

const remiseSchema = z.object({
  type: z.enum(TYPES_REMISE, { error: "Indiquez ce qui a été remis." }),
  boxRemiseId: z.coerce.number().int().positive().nullable().catch(null),
  origineOrientation: z.enum(ORIGINES_ORIENTATION, {
    error: "Indiquez l'origine de l'orientation.",
  }),
  sujetsAbordes: z.array(z.enum(SUJETS_ABORDES)).max(SUJETS_ABORDES.length).catch([]),
  orientations: z.array(z.enum(ORIENTATIONS)).max(ORIENTATIONS.length).catch([]),
  dureeEchange: z.enum(DUREES_ECHANGE, { error: "Indiquez la durée de l'échange." }),
  note: text(2000),
});

const CHAMP_REMISE: Record<string, string> = {
  type: "type",
  origineOrientation: "origineOrientation",
  dureeEchange: "dureeEchange",
};

export async function handOverAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const code = codeOf(formData);
  const parsed = remiseSchema.safeParse({
    type: field(formData, "type"),
    boxRemiseId: field(formData, "boxRemiseId") || null,
    origineOrientation: field(formData, "origineOrientation"),
    sujetsAbordes: formData.getAll("sujetsAbordes"),
    orientations: formData.getAll("orientations"),
    dureeEchange: field(formData, "dureeEchange"),
    note: field(formData, "note"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const champ = String(issue?.path[0] ?? "");
    return erreur(previous, issue?.message ?? "Vérifiez le formulaire.", CHAMP_REMISE[champ]);
  }
  const produitsRemis: { produitId: number; quantite: number }[] = [];
  if (parsed.data.type === "kit_partiel") {
    for (const value of formData.getAll("produits")) {
      const produitId = Number(value);
      const quantite = Number(field(formData, `quantite-${produitId}`) || "1");
      if (Number.isInteger(produitId) && produitId > 0) produitsRemis.push({ produitId, quantite });
    }
  }
  const result = await handOver(referent.id, code, {
    ...parsed.data,
    produitsRemis,
    note: parsed.data.note || null,
  });
  if (!result.ok) {
    return erreur(previous, result.message, "champ" in result ? result.champ : undefined);
  }
  redirect(orderPath(code, result.stockInsuffisant.length > 0 ? "remise-stock" : "remise"));
}

export async function noShowAction(previous: EtatAction, formData: FormData): Promise<EtatAction> {
  const referent = await requireReferent();
  const code = codeOf(formData);
  const result = await markNoShow(referent.id, code);
  if (!result.ok) return erreur(previous, result.message);
  redirect(orderPath(code, "non-venu"));
}

export async function callbackAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const code = codeOf(formData);
  const result = await logCallback(referent.id, code);
  if (!result.ok) return erreur(previous, result.message);
  redirect(orderPath(code, "rappel"));
}

export async function rescheduleAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const code = codeOf(formData);
  const creneau = field(formData, "creneau");
  if (!creneau) return erreur(previous, "Choisissez un nouveau créneau.", "creneau");
  const result = await reschedule(referent.id, code, creneau.slice(0, 20));
  if (!result.ok) {
    return erreur(
      previous,
      result.message,
      result.code.startsWith("creneau") ? "creneau" : undefined,
    );
  }
  redirect(orderPath(code, "reprogrammee"));
}

export async function cancelAction(previous: EtatAction, formData: FormData): Promise<EtatAction> {
  const referent = await requireReferent();
  const code = codeOf(formData);
  const result = await cancelByReferent(referent.id, code, field(formData, "motif").slice(0, 400));
  if (!result.ok) {
    return erreur(previous, result.message, result.code === "motif_invalide" ? "motif" : undefined);
  }
  redirect(orderPath(code, "annulee"));
}

/** Rows posted as `prefix-<n>-<name>`; rows left entirely blank are ignored. */
function rows(formData: FormData, prefix: string, names: readonly string[]) {
  const indexes = new Set<string>();
  for (const key of formData.keys()) {
    const match = new RegExp(`^${prefix}-(\\d{1,2})-`).exec(key);
    if (match?.[1]) indexes.add(match[1]);
  }
  return [...indexes]
    .toSorted((a, b) => Number(a) - Number(b))
    .map((index) =>
      Object.fromEntries(
        names.map((name) => [name, field(formData, `${prefix}-${index}-${name}`).trim()]),
      ),
    )
    .filter((row) => Object.values(row).some((value) => value !== ""));
}

export async function saveSlotsAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const creneaux = rows(formData, "creneau", ["jour", "debut", "fin", "capacite"]).map((row) => ({
    jour: Number(row.jour),
    debut: row.debut ?? "",
    fin: row.fin ?? "",
    capacite: Number(row.capacite),
  }));
  const fermetures = rows(formData, "fermeture", ["du", "au", "motif"]).map((row) => ({
    du: row.du ?? "",
    au: row.au ?? "",
    motif: (row.motif ?? "").slice(0, 200),
  }));
  const result = await saveSlots(referent.id, creneaux, fermetures);
  if (!result.ok) {
    return erreur(
      previous,
      result.message,
      result.code === "creneaux_invalides" ? "creneaux" : "fermetures",
    );
  }
  return succes(previous, "Vos créneaux et fermetures ont été enregistrés.");
}

export async function saveStockAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const lignes: { produitId: number; quantite: number; seuilAlerte: number | null }[] = [];
  for (const value of formData.getAll("produit")) {
    const produitId = Number(value);
    if (!Number.isInteger(produitId) || produitId <= 0) continue;
    const seuil = field(formData, `seuil-${produitId}`).trim();
    lignes.push({
      produitId,
      quantite: Number(field(formData, `quantite-${produitId}`).trim() || "0"),
      seuilAlerte: seuil === "" ? null : Number(seuil),
    });
  }
  const result = await saveStock(referent.id, lignes);
  if (!result.ok) return erreur(previous, result.message);
  return succes(previous, "Votre stock a été mis à jour.");
}

export async function saveProfileAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const canal = z.enum(CANAUX_ALERTE).catch("email").parse(field(formData, "canalAlerte"));
  const result = await saveProfile(referent.id, {
    structure: field(formData, "structure").slice(0, 200),
    adresse: field(formData, "adresse").slice(0, 1000),
    horaires: field(formData, "horaires").slice(0, 1000),
    canalAlerte: canal,
    telephoneAlerte: field(formData, "telephoneAlerte").slice(0, 40),
  });
  if (!result.ok) return erreur(previous, result.message, result.champ);
  return succes(previous, "Vos informations ont été enregistrées.");
}

export async function changePasswordAction(
  previous: EtatAction,
  formData: FormData,
): Promise<EtatAction> {
  const referent = await requireReferent();
  const result = await changePassword(referent.id, {
    actuel: field(formData, "actuel").slice(0, 200),
    nouveau: field(formData, "nouveau").slice(0, 200),
    confirmation: field(formData, "confirmation").slice(0, 200),
  });
  if (!result.ok) {
    return erreur(
      previous,
      result.message,
      result.code === "mot_de_passe_invalide" ? "nouveau" : "actuel",
    );
  }
  return succes(previous, "Votre mot de passe a été modifié.");
}
