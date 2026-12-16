"use server";

import { normalizePhone, normalizePrenom, PHONE_ERROR_MESSAGES } from "@repo/domain";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type {
  EtatFormulaire,
  EtatInformations,
  EtatRenvoi,
  EtatValidation,
} from "@/components/commande/types";
import {
  cancelOrderByYouth,
  createOrder,
  loadAccess,
  MESSAGES,
  readPanier,
  resendConfirmation,
  validateChoixBox,
  validateCreneau,
  validateLocalisation,
  writePanier,
} from "@/server/commandes";
import { clientIp } from "@/server/rate-limit";

const id = z.coerce.number().int().positive().max(2_147_483_647);
const ERREUR = "Une erreur est survenue. Réessaie.";

function essai(): number {
  return Date.now();
}

const boxForm = z.object({
  boxId: id,
  langueLivret: z.enum(["fr", "nenge"]).optional().catch(undefined),
});

export async function choisirBoxAction(
  _previous: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acces = await loadAccess();
  if (!acces.ok) return { message: acces.message, essai: essai() };
  const parsed = boxForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: ERREUR, essai: essai() };
  const produitsChoisis: { produitId: number; quantite: number }[] = [];
  for (const [key, value] of formData) {
    const match = /^produit-(\d{1,9})$/.exec(key);
    const quantite = Number(value);
    if (match && Number.isSafeInteger(quantite) && quantite > 0 && quantite <= 50) {
      produitsChoisis.push({ produitId: Number(match[1]), quantite });
    }
  }
  const choix = await validateChoixBox(
    { boxId: parsed.data.boxId, langueLivret: parsed.data.langueLivret ?? null, produitsChoisis },
    acces.session,
  );
  if (!choix.ok) return { message: choix.message, champ: choix.champ, essai: essai() };
  const panier = await readPanier();
  await writePanier({
    ...panier,
    boxId: parsed.data.boxId,
    langueLivret: choix.langueLivret,
    produitsChoisis: choix.produitsChoisis,
  });
  redirect("/commande/retrait");
}

const creneauForm = z.object({
  referentId: id,
  creneauCle: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .optional()
    .catch(undefined),
});

export async function choisirCreneauAction(
  _previous: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const acces = await loadAccess();
  if (!acces.ok) return { message: acces.message, essai: essai() };
  const parsed = creneauForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { message: "Choisis un référent.", champ: "referent", essai: essai() };
  }
  if (!parsed.data.creneauCle) {
    return { message: "Choisis un créneau de retrait.", champ: "creneau", essai: essai() };
  }
  const creneau = await validateCreneau(
    parsed.data.referentId,
    parsed.data.creneauCle,
    acces.parametres,
    new Date(),
  );
  if (!creneau.ok) return { message: creneau.message, champ: creneau.champ, essai: essai() };
  const panier = await readPanier();
  await writePanier({
    ...panier,
    referentId: parsed.data.referentId,
    creneauCle: parsed.data.creneauCle,
  });
  redirect("/commande/informations");
}

const informationsForm = z.object({
  prenom: z.string().max(200).catch(""),
  telephone: z.string().max(40).catch(""),
  communeId: z.string().max(12).catch(""),
  quartierId: z.string().max(12).catch(""),
});

/** Checks the contact details; only the commune and quartier go into the draft cookie. */
export async function informationsAction(
  _previous: EtatInformations,
  formData: FormData,
): Promise<EtatInformations> {
  const acces = await loadAccess();
  if (!acces.ok) redirect("/commande");
  const valeurs = informationsForm.parse(Object.fromEntries(formData));
  const erreurs: EtatInformations["erreurs"] = {};
  const prenom = normalizePrenom(valeurs.prenom);
  if (!prenom.ok) erreurs.prenom = prenom.message;
  const phone = normalizePhone(valeurs.telephone);
  if (!phone.ok) erreurs.telephone = PHONE_ERROR_MESSAGES[phone.reason];
  const communeId = id.safeParse(valeurs.communeId);
  const quartierId = valeurs.quartierId === "autre" ? null : id.safeParse(valeurs.quartierId).data;
  const localisation = await validateLocalisation(
    communeId.success ? communeId.data : undefined,
    quartierId,
  );
  if (!localisation.ok) {
    if (localisation.champ === "commune") erreurs.commune = MESSAGES.commune;
    else erreurs.quartier = MESSAGES.quartier;
  } else if (valeurs.quartierId === "") {
    erreurs.quartier = MESSAGES.quartier;
  }
  if (Object.keys(erreurs).length > 0) return { erreurs, valeurs, essai: essai() };
  const panier = await readPanier();
  await writePanier({
    ...panier,
    communeId: communeId.data,
    quartierId: quartierId ?? null,
  });
  redirect("/commande/recapitulatif");
}

const validationForm = z.object({
  prenom: z.string().max(200).catch(""),
  telephone: z.string().max(40).catch(""),
  consentementSms: z.literal("oui").optional().catch(undefined),
});

const LIENS: Partial<Record<string, EtatValidation["lien"]>> = {
  creneau_complet: { href: "/commande/referent", libelle: "Choisir un autre créneau" },
  creneau_indisponible: { href: "/commande/referent", libelle: "Choisir un autre créneau" },
  referent_invalide: { href: "/commande/referent", libelle: "Choisir un autre référent" },
  box_invalide: { href: "/commande", libelle: "Choisir une autre box" },
  localisation_invalide: { href: "/commande/informations", libelle: "Modifier mes informations" },
  commande_active: { href: "/commande/suivi", libelle: "Voir ma commande en cours" },
};

export async function validerCommandeAction(
  _previous: EtatValidation,
  formData: FormData,
): Promise<EtatValidation> {
  const form = validationForm.parse(Object.fromEntries(formData));
  const panier = await readPanier();
  if (!panier.boxId || !panier.referentId || !panier.creneauCle || !panier.communeId) {
    redirect("/commande");
  }
  const result = await createOrder(
    {
      boxId: panier.boxId,
      langueLivret: panier.langueLivret ?? null,
      produitsChoisis: panier.produitsChoisis ?? [],
      referentId: panier.referentId,
      creneauCle: panier.creneauCle,
      communeId: panier.communeId,
      quartierId: panier.quartierId ?? null,
      prenom: form.prenom,
      telephone: form.telephone,
      consentementSms: form.consentementSms === "oui",
    },
    { ip: await clientIp() },
  );
  if (!result.ok) {
    return {
      message: result.message,
      champ: result.champ,
      lien: LIENS[result.code],
      essai: essai(),
    };
  }
  redirect("/commande/confirmation");
}

export async function renvoyerSmsAction(_previous: EtatRenvoi): Promise<EtatRenvoi> {
  const result = await resendConfirmation({ ip: await clientIp() });
  if (result.ok) return { statut: "envoye", attente: result.prochainRenvoiDans, essai: essai() };
  if (result.code === "introuvable" || result.code === "creneau_complet") {
    redirect("/commande/suivi");
  }
  return {
    statut: "erreur",
    message: result.message,
    attente: result.prochainRenvoiDans ?? 0,
    essai: essai(),
  };
}

export async function modifierNumeroAction(): Promise<void> {
  await cancelOrderByYouth({ seulementAConfirmer: true });
  redirect("/commande/informations");
}

export async function annulerCommandeAction(): Promise<void> {
  const result = await cancelOrderByYouth({});
  if (!result.ok) redirect(`/commande/suivi?erreur=${result.code}`);
  refresh();
  redirect(`/commande/suivi?annulee=${result.pointsRendus > 0 ? "rendus" : "1"}`);
}
