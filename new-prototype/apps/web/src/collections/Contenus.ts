import type { CollectionConfig } from "payload";
import { editors, staff } from "../access";
import { legacyIdField } from "../fields/legacy-id";
import { trancheAgeOptions } from "../fields/options";
import { validateHttpUrl } from "../fields/validators";
import { editor } from "../lib/editor";
import { revalidateCollection } from "../hooks/revalidate-collection";

export const Contenus: CollectionConfig = {
  slug: "contenus",
  labels: { singular: "Contenu", plural: "Contenus" },
  admin: {
    group: "Contenus",
    useAsTitle: "titre",
    defaultColumns: ["titre", "theme", "ordre", "publie"],
  },
  defaultSort: "ordre",
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: revalidateCollection,
  fields: [
    { name: "titre", type: "text", label: "Titre", required: true },
    { name: "texte", type: "richText", label: "Texte", required: true, editor },
    {
      name: "lienExterne",
      type: "text",
      label: "Lien « En savoir plus »",
      validate: validateHttpUrl,
    },
    { name: "image", type: "upload", relationTo: "media", label: "Image" },
    { name: "audio", type: "upload", relationTo: "media", label: "Audio" },
    { name: "theme", type: "relationship", relationTo: "themes", label: "Thème", required: true },
    {
      name: "tranchesAge",
      type: "select",
      hasMany: true,
      label: "Tranches d'âge",
      options: trancheAgeOptions,
      admin: { description: "Vide : visible par tout le monde." },
    },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
    { name: "publie", type: "checkbox", label: "Publié", defaultValue: true },
    legacyIdField,
  ],
};
