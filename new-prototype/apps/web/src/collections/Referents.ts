import {
  type IsoWeekday,
  isValidTime,
  localDate,
  validateClosures,
  validateWeeklySlots,
} from "@repo/domain";
import {
  AuthenticationError,
  type CollectionAfterLoginHook,
  type CollectionBeforeLoginHook,
  type CollectionConfig,
} from "payload";
import { admin, adminField, supervisors } from "../access";
import { env } from "../env";
import { jourOptions } from "../fields/options";
import { enforcePasswordPolicy } from "../hooks/password-policy";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";
import { revalidateCollection } from "../hooks/revalidate-collection";

type SlotRow = {
  jour?: string | null;
  debut?: string | null;
  fin?: string | null;
  capacite?: number | null;
};
type ClosureRow = { du?: string | null; au?: string | null };

function validateTime(value: unknown): true | string {
  return (
    (typeof value === "string" && isValidTime(value)) ||
    "Heure au format HH:MM, entre 08:00 et 23:55, par tranches de 5 minutes."
  );
}

function validateCreneaux(value: unknown): true | string {
  const rows = (Array.isArray(value) ? value : []) as SlotRow[];
  const error = validateWeeklySlots(
    rows.map((row) => ({
      jour: Number(row.jour) as IsoWeekday,
      debut: row.debut ?? "",
      fin: row.fin ?? "",
      capacite: Number(row.capacite),
    })),
  );
  return error ?? true;
}

function validateFermetures(value: unknown): true | string {
  const rows = (Array.isArray(value) ? value : []) as ClosureRow[];
  const error = validateClosures(
    rows.map((row) => ({
      du: row.du ? localDate(new Date(row.du)) : "",
      au: row.au ? localDate(new Date(row.au)) : "",
    })),
  );
  return error ?? true;
}

const recordLogin: CollectionAfterLoginHook = async ({ req, user }) => {
  await req.payload.update({
    collection: "referents",
    id: user.id,
    data: { derniereConnexionLe: new Date().toISOString() },
    req,
  });
  return user;
};

const refuseInactive: CollectionBeforeLoginHook = ({ req, user }) => {
  if (user.actif === false) throw new AuthenticationError(req.t);
  return user;
};

export function resetPasswordUrl(token: string): string {
  return `${env.APP_URL}/referent/mot-de-passe/${encodeURIComponent(token)}`;
}

export const Referents: CollectionConfig = {
  slug: "referents",
  labels: { singular: "Référent", plural: "Référents" },
  admin: {
    group: "Réseau",
    useAsTitle: "structure",
    defaultColumns: ["structure", "commune", "typeStructure", "actif", "derniereConnexionLe"],
    listSearchableFields: ["structure", "nomContact", "email"],
    description:
      "Points de retrait des box. Les référents se connectent à l'espace référent, jamais au back-office.",
  },
  auth: {
    tokenExpiration: 12 * 60 * 60,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: { sameSite: "Lax", secure: process.env.NODE_ENV === "production" },
    forgotPassword: {
      expiration: 60 * 60 * 1000,
      generateEmailSubject: () => "Réinitialisation de votre mot de passe – TuMePlay",
      generateEmailHTML: (args) =>
        `<p>Pour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) : <a href="${resetPasswordUrl(args?.token ?? "")}">${resetPasswordUrl(args?.token ?? "")}</a></p>`,
    },
  },
  // The espace référent forms (rate-limited, same answer whether the account exists or not)
  // replace Payload's open endpoints, whose lockout message reveals existing addresses.
  endpoints: ["/forgot-password", "/login"].map((path) => ({
    path,
    method: "post" as const,
    handler: () => Response.json({ message: "Utilisez l'espace référent." }, { status: 403 }),
  })),
  access: {
    admin: () => false,
    read: supervisors,
    create: admin,
    update: admin,
    delete: admin,
    unlock: admin,
  },
  hooks: {
    ...revalidateCollection,
    beforeValidate: [enforcePasswordPolicy],
    beforeDelete: [
      preventDeleteWhenReferenced([
        { collection: "commandes", field: "referent", label: "commandes" },
        { collection: "stocks", field: "referent", label: "lignes de stock" },
      ]),
    ],
    beforeLogin: [refuseInactive],
    afterLogin: [recordLogin],
  },
  fields: [
    {
      name: "structure",
      type: "text",
      label: "Structure",
      required: true,
      admin: { description: "Nom public du point de retrait." },
    },
    { name: "nomContact", type: "text", label: "Contact (fonction ou nom public)" },
    {
      name: "typeStructure",
      type: "select",
      label: "Type de structure",
      options: [
        { label: "Santé", value: "sante" },
        { label: "Milieu scolaire", value: "scolaire" },
        { label: "Association", value: "association" },
        { label: "Institution", value: "institution" },
        { label: "Autre", value: "autre" },
      ],
    },
    {
      name: "reserveAuxEleves",
      type: "checkbox",
      label: "Réservé aux élèves de l'établissement",
      defaultValue: false,
    },
    {
      name: "commune",
      type: "relationship",
      relationTo: "communes",
      label: "Commune",
      required: true,
    },
    { name: "adresse", type: "textarea", label: "Adresse" },
    { name: "horaires", type: "textarea", label: "Horaires d'ouverture" },
    {
      name: "telephoneAlerte",
      type: "text",
      label: "Téléphone des alertes",
      access: { read: adminField },
    },
    {
      name: "canalAlerte",
      type: "select",
      label: "Canal des alertes",
      defaultValue: "email",
      options: [
        { label: "E-mail", value: "email" },
        { label: "SMS", value: "sms" },
        { label: "E-mail et SMS", value: "email_sms" },
      ],
    },
    { name: "actif", type: "checkbox", label: "Actif", defaultValue: true },
    {
      name: "creneaux",
      type: "array",
      label: "Créneaux hebdomadaires",
      labels: { singular: "Créneau", plural: "Créneaux" },
      validate: validateCreneaux,
      fields: [
        {
          type: "row",
          fields: [
            { name: "jour", type: "select", label: "Jour", required: true, options: jourOptions },
            {
              name: "debut",
              type: "text",
              label: "Début (HH:MM)",
              required: true,
              validate: validateTime,
            },
            {
              name: "fin",
              type: "text",
              label: "Fin (HH:MM)",
              required: true,
              validate: validateTime,
            },
            { name: "capacite", type: "number", label: "Places", required: true, min: 1, max: 50 },
          ],
        },
      ],
    },
    {
      name: "fermetures",
      type: "array",
      label: "Périodes de fermeture",
      labels: { singular: "Fermeture", plural: "Fermetures" },
      validate: validateFermetures,
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "du",
              type: "date",
              label: "Du",
              required: true,
              admin: { date: { pickerAppearance: "dayOnly", displayFormat: "dd/MM/yyyy" } },
            },
            {
              name: "au",
              type: "date",
              label: "Au",
              required: true,
              admin: { date: { pickerAppearance: "dayOnly", displayFormat: "dd/MM/yyyy" } },
            },
            { name: "motif", type: "text", label: "Motif" },
          ],
        },
      ],
    },
    {
      name: "derniereConnexionLe",
      type: "date",
      label: "Dernière connexion",
      access: { create: () => false, update: () => false },
      admin: {
        readOnly: true,
        position: "sidebar",
        date: { pickerAppearance: "dayAndTime", displayFormat: "dd/MM/yyyy HH:mm" },
      },
    },
    {
      name: "formeLe",
      type: "date",
      label: "Formé le",
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayOnly", displayFormat: "dd/MM/yyyy" },
      },
    },
    {
      name: "notesInternes",
      type: "textarea",
      label: "Notes internes",
      access: { read: adminField },
      admin: { description: "Visible par l'équipe uniquement. Aucune donnée sur les jeunes." },
    },
  ],
};
