import type { CollectionConfig } from "payload";
import { admin, nobody, supervisors } from "../access";
import { trancheAgeOptions } from "../fields/options";

export const Avis: CollectionConfig = {
  slug: "avis",
  labels: { singular: "Avis", plural: "Avis" },
  admin: {
    group: "Suivi",
    defaultColumns: ["question", "motif", "commentaire", "createdAt"],
    description: "Retours anonymes des jeunes sur les questions des quiz.",
  },
  access: { read: supervisors, create: nobody, update: nobody, delete: admin },
  fields: [
    {
      name: "question",
      type: "relationship",
      relationTo: "questions",
      label: "Question",
      required: true,
    },
    {
      name: "motif",
      type: "select",
      label: "Remarque",
      required: true,
      options: [
        { label: "Je n'ai pas compris la question", value: "pas_compris" },
        { label: "La réponse ne me semble pas correcte", value: "reponse_incorrecte" },
        { label: "Il y a une faute", value: "faute" },
        { label: "Autre", value: "autre" },
      ],
    },
    { name: "commentaire", type: "textarea", label: "Commentaire" },
    { name: "trancheAge", type: "select", label: "Tranche d'âge", options: trancheAgeOptions },
  ],
};
