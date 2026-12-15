import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { editors, staff } from "../access";
import { legacyIdField } from "../fields/legacy-id";
import { trancheAgeOptions } from "../fields/options";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";
import { revalidateCollection } from "../hooks/revalidate-collection";

type Reponse = { libelle?: string | null; correcte?: boolean | null; neutre?: boolean | null };
type QuestionShape = { type?: string | null; bonneReponse?: string | null };

function questionType(siblingData: unknown): string | null | undefined {
  return (siblingData as QuestionShape | undefined)?.type;
}

function validateBonneReponse(value: unknown, { siblingData }: { siblingData: unknown }) {
  if (questionType(siblingData) !== "oui_non") return true;
  return value === "oui" || value === "non" || "Indiquez la bonne réponse (Oui ou Non).";
}

function validateReponses(value: unknown, { siblingData }: { siblingData: unknown }) {
  if (questionType(siblingData) !== "choix") return true;
  const reponses = (Array.isArray(value) ? value : []) as Reponse[];
  if (reponses.length < 2 || reponses.length > 4) {
    return "Une question à choix propose de 2 à 4 réponses.";
  }
  if (reponses.some((reponse) => reponse.correcte && reponse.neutre)) {
    return "Une réponse ne peut pas être à la fois correcte et « je ne sais pas ».";
  }
  const correctes = reponses.filter((reponse) => reponse.correcte).length;
  return correctes === 1 || "Cochez exactement une réponse correcte.";
}

const keepRelevantAnswers: CollectionBeforeChangeHook = ({ data }) => {
  if (data.type === "oui_non") return { ...data, reponses: [] };
  if (data.type === "choix") return { ...data, bonneReponse: null };
  return data;
};

export const Questions: CollectionConfig = {
  slug: "questions",
  labels: { singular: "Question", plural: "Questions" },
  admin: {
    group: "Contenus",
    useAsTitle: "enonce",
    defaultColumns: ["enonce", "theme", "type", "actif"],
    description:
      "Questions des quiz. « Oui / Non » propose toujours aussi « Je ne sais pas ». « Choix » : 2 à 4 réponses dont une seule correcte.",
  },
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: {
    ...revalidateCollection,
    beforeChange: [keepRelevantAnswers],
    beforeDelete: [
      preventDeleteWhenReferenced([{ collection: "avis", field: "question", label: "avis" }]),
    ],
  },
  fields: [
    { name: "enonce", type: "textarea", label: "Énoncé", required: true },
    { name: "theme", type: "relationship", relationTo: "themes", label: "Thème", required: true },
    {
      name: "type",
      type: "select",
      label: "Type",
      required: true,
      defaultValue: "oui_non",
      options: [
        { label: "Oui / Non / Je ne sais pas", value: "oui_non" },
        { label: "Choix (2 à 4 réponses)", value: "choix" },
      ],
    },
    {
      name: "bonneReponse",
      type: "select",
      label: "Bonne réponse",
      options: [
        { label: "Oui", value: "oui" },
        { label: "Non", value: "non" },
      ],
      validate: validateBonneReponse,
      admin: { condition: (_, siblingData) => siblingData?.type === "oui_non" },
    },
    {
      name: "reponses",
      type: "array",
      label: "Réponses",
      labels: { singular: "Réponse", plural: "Réponses" },
      validate: validateReponses,
      admin: { condition: (_, siblingData) => siblingData?.type === "choix" },
      fields: [
        { name: "libelle", type: "text", label: "Libellé", required: true },
        {
          type: "row",
          fields: [
            { name: "correcte", type: "checkbox", label: "Correcte", defaultValue: false },
            {
              name: "neutre",
              type: "checkbox",
              label: "« Je ne sais pas »",
              defaultValue: false,
            },
          ],
        },
      ],
    },
    { name: "explication", type: "textarea", label: "Explication", required: true },
    { name: "contenuLie", type: "relationship", relationTo: "contenus", label: "Contenu lié" },
    {
      name: "tranchesAge",
      type: "select",
      hasMany: true,
      label: "Tranches d'âge",
      options: trancheAgeOptions,
      admin: { description: "Vide : posée à tout le monde." },
    },
    { name: "image", type: "upload", relationTo: "media", label: "Image" },
    { name: "audioQuestion", type: "upload", relationTo: "media", label: "Audio de la question" },
    { name: "audioReponse", type: "upload", relationTo: "media", label: "Audio de la réponse" },
    { name: "actif", type: "checkbox", label: "Active", defaultValue: true },
    legacyIdField,
  ],
};
