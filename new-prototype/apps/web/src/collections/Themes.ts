import type { CollectionConfig } from "payload";
import { editors, staff } from "../access";
import { legacyIdField } from "../fields/legacy-id";
import { validateSlug } from "../fields/validators";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";
import { revalidateCollection } from "../hooks/revalidate-collection";

export const Themes: CollectionConfig = {
  slug: "themes",
  labels: { singular: "Thème", plural: "Thèmes" },
  admin: {
    group: "Contenus",
    useAsTitle: "titre",
    defaultColumns: ["titre", "slug", "ordre", "quizActif", "publie"],
  },
  defaultSort: "ordre",
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: {
    ...revalidateCollection,
    beforeDelete: [
      preventDeleteWhenReferenced([
        { collection: "contenus", field: "theme", label: "contenus" },
        { collection: "questions", field: "theme", label: "questions" },
        { collection: "boxes", field: "theme", label: "box" },
      ]),
    ],
  },
  fields: [
    { name: "titre", type: "text", label: "Titre", required: true },
    {
      name: "slug",
      type: "text",
      label: "Identifiant d'URL",
      required: true,
      unique: true,
      validate: validateSlug,
      admin: { description: "Utilisé dans l'adresse /themes/… (ex. decouvre-ton-corps)." },
    },
    { name: "description", type: "textarea", label: "Description" },
    { name: "image", type: "upload", relationTo: "media", label: "Image" },
    { name: "audio", type: "upload", relationTo: "media", label: "Audio" },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
    { name: "quizActif", type: "checkbox", label: "Quiz actif", defaultValue: true },
    { name: "publie", type: "checkbox", label: "Publié", defaultValue: true },
    legacyIdField,
  ],
};
