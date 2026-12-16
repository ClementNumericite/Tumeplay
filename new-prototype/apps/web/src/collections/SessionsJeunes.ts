import type { CollectionConfig } from "payload";
import { admin, nobody, nobodyField } from "../access";
import { origineOptions, trancheAgeOptions } from "../fields/options";

export const SessionsJeunes: CollectionConfig = {
  slug: "sessions-jeunes",
  labels: { singular: "Session anonyme", plural: "Sessions anonymes" },
  admin: {
    group: "Suivi",
    defaultColumns: ["id", "points", "trancheAge", "origine", "quizTermines", "derniereActiviteLe"],
    description: "Sessions anonymes des jeunes (cookie). Aucune donnée personnelle.",
  },
  access: { read: admin, create: nobody, update: nobody, delete: admin },
  fields: [
    {
      name: "jetonHash",
      type: "text",
      required: true,
      unique: true,
      access: { read: nobodyField },
      admin: { hidden: true },
    },
    { name: "points", type: "number", label: "Points", defaultValue: 0, admin: { readOnly: true } },
    {
      name: "trancheAge",
      type: "select",
      label: "Tranche d'âge",
      options: trancheAgeOptions,
      admin: { readOnly: true },
    },
    {
      name: "origine",
      type: "select",
      label: "Origine",
      defaultValue: "seul",
      options: origineOptions,
      admin: { readOnly: true },
    },
    {
      name: "relais",
      type: "relationship",
      relationTo: "relais",
      label: "Relais",
      admin: { readOnly: true },
    },
    {
      name: "quizTermines",
      type: "number",
      label: "Quiz terminés",
      defaultValue: 0,
      admin: { readOnly: true },
    },
    {
      name: "themesTermines",
      type: "relationship",
      relationTo: "themes",
      hasMany: true,
      label: "Thèmes terminés",
      admin: { readOnly: true },
    },
    { name: "quizEnCours", type: "json", label: "Quiz en cours", admin: { readOnly: true } },
    {
      name: "derniereActiviteLe",
      type: "date",
      label: "Dernière activité",
      index: true,
      admin: {
        readOnly: true,
        date: { pickerAppearance: "dayAndTime", displayFormat: "dd/MM/yyyy HH:mm" },
      },
    },
  ],
};
