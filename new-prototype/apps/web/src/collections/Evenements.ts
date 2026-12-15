import type { CollectionConfig } from "payload";
import { admin, nobody, supervisors } from "../access";
import { origineOptions, trancheAgeOptions } from "../fields/options";

const LIBELLES_TYPE_EVENEMENT = {
  session_creee: "Session créée",
  age_renseigne: "Âge renseigné",
  quiz_commence: "Quiz commencé",
  reponse_quiz: "Réponse à une question",
  quiz_termine: "Quiz terminé",
  commande_creee: "Commande créée",
  commande_confirmee: "Commande confirmée",
  commande_remise: "Box remise",
  commande_non_venu: "Jeune non venu",
  commande_expiree: "Commande expirée",
  commande_annulee: "Commande annulée",
  referent_connexion: "Connexion d'un référent",
  rappel_effectue: "Rappel effectué",
} as const;

export const Evenements: CollectionConfig = {
  slug: "evenements",
  labels: { singular: "Événement", plural: "Événements" },
  admin: {
    group: "Suivi",
    defaultColumns: ["type", "theme", "trancheAge", "commune", "createdAt"],
    description: "Événements anonymes servant aux statistiques et au pilotage.",
  },
  access: { read: supervisors, create: nobody, update: nobody, delete: admin },
  fields: [
    {
      name: "type",
      type: "select",
      label: "Type",
      required: true,
      options: Object.entries(LIBELLES_TYPE_EVENEMENT).map(([value, label]) => ({ label, value })),
    },
    { name: "session", type: "text", label: "Session" },
    { name: "theme", type: "relationship", relationTo: "themes", label: "Thème" },
    { name: "question", type: "relationship", relationTo: "questions", label: "Question" },
    { name: "correcte", type: "checkbox", label: "Réponse correcte" },
    { name: "trancheAge", type: "select", label: "Tranche d'âge", options: trancheAgeOptions },
    { name: "origine", type: "select", label: "Origine", options: origineOptions },
    { name: "commune", type: "relationship", relationTo: "communes", label: "Commune" },
    { name: "referent", type: "relationship", relationTo: "referents", label: "Référent" },
    { name: "box", type: "relationship", relationTo: "boxes", label: "Box" },
    { name: "valeur", type: "number", label: "Valeur" },
  ],
};
