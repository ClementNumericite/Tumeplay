import type { CollectionConfig } from "payload";
import { admin, staff } from "../access";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";

export const Quartiers: CollectionConfig = {
  slug: "quartiers",
  labels: { singular: "Quartier", plural: "Quartiers" },
  admin: {
    group: "Réseau",
    useAsTitle: "nom",
    defaultColumns: ["nom", "commune", "ordre"],
  },
  defaultSort: "ordre",
  access: { read: staff, create: admin, update: admin, delete: admin },
  hooks: {
    beforeDelete: [
      preventDeleteWhenReferenced([
        { collection: "commandes", field: "quartier", label: "commandes" },
      ]),
    ],
  },
  fields: [
    { name: "nom", type: "text", label: "Nom", required: true },
    {
      name: "commune",
      type: "relationship",
      relationTo: "communes",
      label: "Commune",
      required: true,
    },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
  ],
};
