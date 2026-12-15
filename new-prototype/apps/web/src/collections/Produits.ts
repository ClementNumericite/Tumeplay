import type { CollectionConfig } from "payload";
import { editors, staff } from "../access";
import { legacyIdField } from "../fields/legacy-id";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";

export const Produits: CollectionConfig = {
  slug: "produits",
  labels: { singular: "Produit", plural: "Produits" },
  admin: {
    group: "Box",
    useAsTitle: "nom",
    defaultColumns: ["nom", "categorie", "disponibleSurMesure", "actif"],
  },
  defaultSort: "ordre",
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: {
    beforeDelete: [
      preventDeleteWhenReferenced([
        { collection: "boxes", field: "contenu.produit", label: "box" },
        { collection: "stocks", field: "produit", label: "lignes de stock" },
        { collection: "commandes", field: "produitsChoisis.produit", label: "commandes" },
      ]),
    ],
  },
  fields: [
    { name: "nom", type: "text", label: "Nom", required: true },
    { name: "description", type: "textarea", label: "Description" },
    { name: "image", type: "upload", relationTo: "media", label: "Image" },
    {
      name: "categorie",
      type: "select",
      label: "Catégorie",
      options: [
        { label: "Préservatif externe", value: "preservatif_externe" },
        { label: "Préservatif interne", value: "preservatif_interne" },
        { label: "Lubrifiant", value: "lubrifiant" },
        { label: "Dépistage", value: "depistage" },
        { label: "Protection menstruelle", value: "protection_menstruelle" },
        { label: "Contraception", value: "contraception" },
        { label: "Information", value: "information" },
        { label: "Autre", value: "autre" },
      ],
    },
    {
      name: "disponibleSurMesure",
      type: "checkbox",
      label: "Disponible dans la box sur mesure",
      defaultValue: false,
    },
    { name: "actif", type: "checkbox", label: "Actif", defaultValue: true },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
    legacyIdField,
  ],
};
