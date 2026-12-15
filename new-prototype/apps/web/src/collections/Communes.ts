import type { CollectionConfig } from "payload";
import { admin, staff } from "../access";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";
import { revalidateCollection } from "../hooks/revalidate-collection";

export const Communes: CollectionConfig = {
  slug: "communes",
  labels: { singular: "Commune", plural: "Communes" },
  admin: {
    group: "Réseau",
    useAsTitle: "nom",
    defaultColumns: ["nom", "codePostal", "ordre", "ouverteAuxCommandes"],
  },
  defaultSort: "ordre",
  access: { read: staff, create: admin, update: admin, delete: admin },
  hooks: {
    ...revalidateCollection,
    beforeDelete: [
      preventDeleteWhenReferenced([
        { collection: "quartiers", field: "commune", label: "quartiers" },
        { collection: "referents", field: "commune", label: "référents" },
        { collection: "commandes", field: "commune", label: "commandes" },
      ]),
    ],
  },
  fields: [
    { name: "nom", type: "text", label: "Nom", required: true, unique: true },
    { name: "codePostal", type: "text", label: "Code postal" },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
    {
      name: "ouverteAuxCommandes",
      type: "checkbox",
      label: "Ouverte aux commandes",
      defaultValue: true,
    },
  ],
};
