import type { CollectionConfig } from "payload";
import { admin, nobody } from "../access";

export const LimitesDebit: CollectionConfig = {
  slug: "limites-debit",
  labels: { singular: "Limite de débit", plural: "Limites de débit" },
  admin: { group: "Suivi", hidden: true },
  access: { read: admin, create: nobody, update: nobody, delete: admin },
  fields: [
    { name: "cle", type: "text", required: true, unique: true },
    { name: "fenetreDebut", type: "date", required: true },
    { name: "compteur", type: "number", required: true, defaultValue: 0 },
  ],
};
