import type {
  GlobalAfterChangeHook,
  GlobalConfig,
  NumberField,
  NumberFieldSingleValidation,
} from "payload";
import { number } from "payload/shared";
import { admin, staff } from "../access";

export const PARAMETRES_TAG = "global_parametres";

export const revalidateTagOnChange =
  (tag: string): GlobalAfterChangeHook =>
  async ({ doc, req }) => {
    if (req.context.disableRevalidate) return doc;
    try {
      const { revalidateTag } = await import("next/cache");
      revalidateTag(tag, "max");
    } catch (error) {
      req.payload.logger.warn(`revalidateTag(${tag}) skipped: ${(error as Error).message}`);
    }
    return doc;
  };

/** Fingerprints purged before the delay between two boxes has run out would silently end the delay rule. */
export const validateConservationEmpreinte: NumberFieldSingleValidation = (value, options) => {
  const base = number(value, options);
  if (base !== true) return base;
  const delai = Number(
    (options.data as { delaiEntreCommandesJours?: unknown }).delaiEntreCommandesJours,
  );
  if (typeof value === "number" && Number.isFinite(delai) && value < delai) {
    return `La conservation des empreintes doit durer au moins le délai entre deux box (${delai} jours).`;
  }
  return true;
};

const entier = (
  name: string,
  label: string,
  defaultValue: number,
  description: string,
  bounds: { min?: number; max?: number; validate?: NumberFieldSingleValidation } = {},
): NumberField => ({
  name,
  type: "number",
  label,
  required: true,
  defaultValue,
  min: bounds.min ?? 0,
  max: bounds.max,
  ...(bounds.validate ? { validate: bounds.validate } : {}),
  admin: { step: 1, description },
});

export const Parametres: GlobalConfig = {
  slug: "parametres",
  label: "Paramètres",
  admin: {
    group: "Équipe",
    description: "Règles du service, modifiables sans redéploiement.",
  },
  access: { read: staff, update: admin },
  hooks: { afterChange: [revalidateTagOnChange(PARAMETRES_TAG)] },
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: "Commandes",
          fields: [
            {
              name: "commandesOuvertes",
              type: "checkbox",
              label: "Commandes ouvertes",
              defaultValue: true,
            },
            {
              name: "messageCommandesFermees",
              type: "textarea",
              label: "Message quand les commandes sont fermées",
              defaultValue: "Les commandes de box sont momentanément fermées. Reviens bientôt !",
            },
            entier(
              "seuilPointsCommande",
              "Points nécessaires pour commander",
              1000,
              "Points demandés (et dépensés) pour une box.",
              { min: 1 },
            ),
            entier(
              "delaiEntreCommandesJours",
              "Délai entre deux box (jours)",
              7,
              "Délai minimum entre deux box remises au même numéro.",
            ),
            entier(
              "horizonCreneauxJours",
              "Créneaux proposés sur (jours)",
              14,
              "Jusqu'à combien de jours à l'avance les créneaux sont proposés.",
              { min: 1, max: 60 },
            ),
            entier(
              "delaiMinAvantCreneauHeures",
              "Délai minimum avant un créneau (heures)",
              12,
              "Un créneau n'est plus proposé moins de N heures avant son début.",
            ),
            entier(
              "capaciteCreneauParDefaut",
              "Places par créneau par défaut",
              5,
              "Proposé lors de la création d'un créneau.",
              { min: 1, max: 50 },
            ),
            entier(
              "delaiExpirationJours",
              "Expiration d'une commande non retirée (jours)",
              7,
              "Nombre de jours après le créneau avant qu'une commande non retirée expire.",
              { min: 1 },
            ),
          ],
        },
        {
          label: "Quiz et points",
          fields: [
            entier(
              "pointsBonneReponse",
              "Points pour une bonne réponse",
              100,
              "Points gagnés pour une bonne réponse.",
            ),
            entier(
              "pointsReponseNeutre",
              "Points pour « Je ne sais pas »",
              30,
              "Points gagnés pour une réponse « je ne sais pas ».",
            ),
            entier(
              "pointsMauvaiseReponse",
              "Points pour une mauvaise réponse",
              25,
              "La participation est toujours récompensée.",
            ),
            entier(
              "nbQuestionsParQuiz",
              "Questions par quiz",
              10,
              "Nombre de questions tirées au sort pour un quiz.",
              { min: 1, max: 50 },
            ),
          ],
        },
        {
          label: "SMS et sécurité",
          fields: [
            entier(
              "validiteLienSmsMinutes",
              "Validité du lien SMS (minutes)",
              30,
              "Durée de validité du lien de confirmation.",
              { min: 5 },
            ),
            entier(
              "maxSmsParNumeroParJour",
              "SMS de confirmation par numéro et par jour",
              3,
              "Au-delà, l'envoi est refusé jusqu'au lendemain.",
              { min: 1 },
            ),
            entier(
              "maxCommandesParIpParJour",
              "Tentatives de commande par empreinte IP et par jour",
              5,
              "Au-delà, la commande est refusée et signalée.",
              { min: 1 },
            ),
            entier(
              "plafondSmsParJour",
              "SMS de confirmation par jour, tous numéros confondus",
              300,
              "Plafond du service sur 24 heures (premiers envois et renvois du lien). Au-delà, les nouvelles commandes et les renvois sont refusés jusqu'au lendemain.",
              { min: 1 },
            ),
            {
              name: "rappelVeilleActif",
              type: "checkbox",
              label: "Rappel par SMS la veille du créneau",
              defaultValue: true,
            },
            entier(
              "dureeConservationEmpreinteJours",
              "Conservation des empreintes de numéro (jours)",
              365,
              "Durée de conservation des empreintes servant au délai entre deux box. Au moins égale à ce délai.",
              { min: 30, validate: validateConservationEmpreinte },
            ),
          ],
        },
        {
          label: "Alertes",
          fields: [
            entier(
              "seuilStockBasParDefaut",
              "Seuil de stock bas par défaut",
              3,
              "Utilisé quand une ligne de stock n'a pas de seuil.",
            ),
            entier(
              "delaiAlerteCommandeSansReponseJours",
              "Alerte commande sans réponse (jours)",
              2,
              "Alerte quand une commande est encore ouverte N jours après son créneau.",
              { min: 1 },
            ),
            entier(
              "delaiReferentInactifJours",
              "Alerte référent inactif (jours)",
              30,
              "Alerte quand un référent ne s'est pas connecté depuis N jours.",
              { min: 1 },
            ),
          ],
        },
        {
          label: "Contact",
          fields: [
            {
              name: "emailContact",
              type: "email",
              label: "E-mail de contact",
              admin: { description: "Affiché sur la page « Nous contacter »." },
            },
          ],
        },
      ],
    },
  ],
};
