import type { CollectionConfig } from "payload";
import { admin, adminField, nobody, supervisors } from "../access";

export const Messages: CollectionConfig = {
  slug: "messages",
  labels: { singular: "Message envoyé", plural: "Messages envoyés" },
  admin: {
    group: "Suivi",
    defaultColumns: ["gabarit", "canal", "destinataireMasque", "statut", "createdAt"],
    description: "Journal des SMS et e-mails envoyés (destinataire masqué).",
  },
  access: { read: supervisors, create: nobody, update: nobody, delete: admin },
  fields: [
    {
      name: "canal",
      type: "select",
      label: "Canal",
      required: true,
      options: [
        { label: "SMS", value: "sms" },
        { label: "E-mail", value: "email" },
      ],
    },
    {
      name: "gabarit",
      type: "select",
      label: "Gabarit",
      required: true,
      options: [
        { label: "Lien de confirmation", value: "lien_confirmation" },
        { label: "Commande confirmée", value: "commande_confirmee" },
        { label: "Rappel la veille", value: "rappel_veille" },
        { label: "Alerte référent", value: "alerte_referent" },
        { label: "Commande annulée", value: "commande_annulee" },
        { label: "Commande reprogrammée", value: "commande_reprogrammee" },
        { label: "Réinitialisation du mot de passe", value: "reinitialisation_mot_de_passe" },
      ],
    },
    { name: "destinataireMasque", type: "text", label: "Destinataire (masqué)" },
    {
      name: "statut",
      type: "select",
      label: "Statut",
      required: true,
      options: [
        { label: "Envoyé", value: "envoye" },
        { label: "Échec", value: "echec" },
        { label: "Simulé", value: "simule" },
      ],
    },
    { name: "erreur", type: "text", label: "Erreur" },
    { name: "commande", type: "relationship", relationTo: "commandes", label: "Commande" },
    { name: "referent", type: "relationship", relationTo: "referents", label: "Référent" },
    {
      name: "corps",
      type: "textarea",
      label: "Corps (pilote console uniquement)",
      access: { read: adminField },
    },
    { name: "idFournisseur", type: "text", label: "Identifiant fournisseur" },
  ],
};
