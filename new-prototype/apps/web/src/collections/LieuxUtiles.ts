import type { CollectionConfig } from "payload";
import { editors, staff } from "../access";
import { validateHttpUrl } from "../fields/validators";
import { revalidateCollection } from "../hooks/revalidate-collection";

export const LieuxUtiles: CollectionConfig = {
  slug: "lieux-utiles",
  labels: { singular: "Lieu utile", plural: "Lieux utiles" },
  admin: {
    group: "Contenus",
    useAsTitle: "nom",
    defaultColumns: ["nom", "categorie", "commune", "actif"],
    description: "Structures affichées sur la page « Lieux utiles », en plus des référents actifs.",
  },
  defaultSort: "ordre",
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: revalidateCollection,
  fields: [
    { name: "nom", type: "text", label: "Nom", required: true },
    {
      name: "categorie",
      type: "select",
      label: "Catégorie",
      options: [
        { label: "Santé sexuelle", value: "sante_sexuelle" },
        { label: "Dépistage", value: "depistage" },
        { label: "Écoute", value: "ecoute" },
        { label: "Urgence", value: "urgence" },
        { label: "Social", value: "social" },
        { label: "Autre", value: "autre" },
      ],
    },
    { name: "commune", type: "relationship", relationTo: "communes", label: "Commune" },
    { name: "adresse", type: "textarea", label: "Adresse" },
    { name: "telephone", type: "text", label: "Téléphone" },
    { name: "horaires", type: "textarea", label: "Horaires" },
    { name: "description", type: "textarea", label: "Description" },
    { name: "url", type: "text", label: "Site internet", validate: validateHttpUrl },
    { name: "actif", type: "checkbox", label: "Actif", defaultValue: true },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
  ],
};
