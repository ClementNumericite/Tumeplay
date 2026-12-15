import type { CollectionConfig } from "payload";
import { editors, staff } from "../access";
import { validateSlug } from "../fields/validators";
import { editor } from "../lib/editor";
import { revalidateCollection } from "../hooks/revalidate-collection";

export const Pages: CollectionConfig = {
  slug: "pages",
  labels: { singular: "Page", plural: "Pages" },
  admin: {
    group: "Contenus",
    useAsTitle: "titre",
    defaultColumns: ["titre", "slug", "updatedAt"],
    description: "Pages annexes du site : mentions-legales, charte, contact.",
  },
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: revalidateCollection,
  fields: [
    {
      name: "slug",
      type: "text",
      label: "Identifiant d'URL",
      required: true,
      unique: true,
      validate: validateSlug,
    },
    { name: "titre", type: "text", label: "Titre", required: true },
    { name: "contenu", type: "richText", label: "Contenu", required: true, editor },
  ],
};
