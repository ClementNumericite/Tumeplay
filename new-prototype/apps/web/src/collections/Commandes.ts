import type { PostgresAdapter } from "@payloadcms/db-postgres";
import { canTransition, LIBELLES_STATUT } from "@repo/domain";
import {
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type Field,
  ValidationError,
} from "payload";
import type { Commande } from "../payload-types";
import { admin, adminField, nobody, nobodyField, supervisors } from "../access";
import {
  acteurOptions,
  langueOptions,
  origineOptions,
  statutCommandeOptions,
  trancheAgeOptions,
} from "../fields/options";

type RelationValue = number | { id: number } | null | undefined;

function relationId(value: RelationValue): number | null {
  if (value == null) return null;
  return typeof value === "number" ? value : value.id;
}

/**
 * Staff status changes go through the order state core (`applyStatusChange`, shared with
 * `transitionOrder`) inside the request's transaction; server code calls `transitionOrder` itself.
 */
const trackStatusChange: CollectionBeforeChangeHook<Commande> = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (operation !== "update" || !originalDoc) return data;
  const from = originalDoc.statut;
  const to = data.statut ?? from;
  if (to === from) return data;
  if (!canTransition(from, to)) {
    throw new ValidationError(
      {
        collection: "commandes",
        errors: [
          {
            path: "statut",
            message: `Une commande « ${LIBELLES_STATUT[from]} » ne peut pas passer à « ${LIBELLES_STATUT[to]} ».`,
          },
        ],
        req,
      },
      req.t,
    );
  }
  if (req.user?.collection !== "users") return data;
  const transactionID = await req.transactionID;
  const adapter = req.payload.db as unknown as PostgresAdapter;
  const session = transactionID === undefined ? undefined : adapter.sessions[transactionID];
  if (transactionID === undefined || !session) {
    throw new Error("A back-office status change needs the request transaction");
  }
  // Imported at run time: the state core reaches the Payload instance, which imports this file.
  const { applyStatusChange } = await import("../server/commandes/etat");
  const { data: changes } = await applyStatusChange(
    {
      statut: from,
      sessionId: relationId(originalDoc.session),
      pointsDepenses: originalDoc.pointsDepenses ?? null,
      creneauDebut: new Date(originalDoc.creneauDebut),
      trancheAge: originalDoc.trancheAge,
      origine: originalDoc.origine,
      communeId: relationId(originalDoc.commune),
      referentId: relationId(originalDoc.referent),
      boxId: relationId(originalDoc.box),
      historique: originalDoc.historique ?? [],
    },
    to,
    {
      acteur: "equipe",
      detail: "Modifié depuis le back-office",
      motif: data.annulationMotif ?? originalDoc.annulationMotif ?? null,
      tx: { req: { transactionID }, db: session.db },
      now: new Date(),
    },
  );
  return { ...data, ...changes };
};

const locked = { access: { update: nobodyField }, admin: { readOnly: true } } as const;
const secret = {
  access: { read: nobodyField, update: nobodyField },
  admin: { hidden: true },
} as const;
const sidebarDate = (name: string, label: string): Field => ({
  name,
  type: "date",
  label,
  ...locked,
  admin: {
    ...locked.admin,
    position: "sidebar",
    date: { pickerAppearance: "dayAndTime", displayFormat: "dd/MM/yyyy HH:mm" },
  },
});

export const Commandes: CollectionConfig = {
  slug: "commandes",
  labels: { singular: "Commande", plural: "Commandes" },
  admin: {
    group: "Suivi",
    useAsTitle: "code",
    defaultColumns: ["code", "statut", "box", "referent", "creneauGuyane", "commune", "trancheAge"],
    listSearchableFields: ["code"],
    description:
      "Commandes de box. Le prénom et le téléphone sont effacés après la remise, l'expiration ou l'annulation.",
  },
  defaultSort: "-createdAt",
  access: { read: supervisors, create: nobody, update: admin, delete: nobody },
  hooks: { beforeChange: [trackStatusChange] },
  fields: [
    { name: "code", type: "text", label: "Code", required: true, unique: true, ...locked },
    {
      name: "statut",
      type: "select",
      label: "Statut",
      required: true,
      defaultValue: "a_confirmer",
      index: true,
      options: statutCommandeOptions,
      admin: { position: "sidebar" },
    },
    {
      name: "box",
      type: "relationship",
      relationTo: "boxes",
      label: "Box",
      required: true,
      ...locked,
    },
    {
      name: "langueLivret",
      type: "select",
      label: "Langue du livret",
      options: langueOptions,
      ...locked,
    },
    {
      name: "produitsChoisis",
      type: "array",
      label: "Produits choisis (box sur mesure)",
      ...locked,
      fields: [
        {
          name: "produit",
          type: "relationship",
          relationTo: "produits",
          label: "Produit",
          required: true,
        },
        { name: "quantite", type: "number", label: "Quantité", required: true, min: 1 },
      ],
    },
    {
      name: "referent",
      type: "relationship",
      relationTo: "referents",
      label: "Référent",
      required: true,
      ...locked,
    },
    {
      type: "row",
      fields: [
        {
          name: "creneauDebut",
          type: "date",
          label: "Début du créneau",
          required: true,
          ...locked,
          admin: {
            ...locked.admin,
            date: { pickerAppearance: "dayAndTime", displayFormat: "dd/MM/yyyy HH:mm" },
          },
        },
        {
          name: "creneauFin",
          type: "date",
          label: "Fin du créneau",
          required: true,
          ...locked,
          admin: {
            ...locked.admin,
            date: { pickerAppearance: "dayAndTime", displayFormat: "dd/MM/yyyy HH:mm" },
          },
        },
      ],
    },
    {
      name: "creneauGuyane",
      type: "ui",
      label: "Créneau (heure de Guyane)",
      admin: {
        components: {
          Field: "/components/admin/CreneauGuyane#CreneauGuyaneField",
          Cell: "/components/admin/CreneauGuyane#CreneauGuyaneCell",
        },
      },
    },
    {
      name: "datesGuyane",
      type: "ui",
      label: "Dates clés (heure de Guyane)",
      admin: {
        position: "sidebar",
        disableListColumn: true,
        components: { Field: "/components/admin/CreneauGuyane#DatesGuyaneField" },
      },
    },
    {
      name: "prenom",
      type: "text",
      label: "Prénom",
      access: { read: adminField, update: nobodyField },
      admin: { readOnly: true },
    },
    {
      name: "telephone",
      type: "text",
      label: "Téléphone",
      access: { read: adminField, update: nobodyField },
      admin: { readOnly: true },
    },
    { name: "telephoneHash", type: "text", required: true, index: true, ...secret },
    {
      name: "trancheAge",
      type: "select",
      label: "Tranche d'âge",
      required: true,
      options: trancheAgeOptions,
      ...locked,
    },
    {
      type: "row",
      fields: [
        {
          name: "commune",
          type: "relationship",
          relationTo: "communes",
          label: "Commune",
          required: true,
          ...locked,
        },
        {
          name: "quartier",
          type: "relationship",
          relationTo: "quartiers",
          label: "Quartier",
          ...locked,
        },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "origine", type: "select", label: "Origine", options: origineOptions, ...locked },
        { name: "relais", type: "relationship", relationTo: "relais", label: "Relais", ...locked },
      ],
    },
    {
      name: "session",
      type: "relationship",
      relationTo: "sessions-jeunes",
      label: "Session",
      access: { read: adminField, update: nobodyField },
      admin: { readOnly: true },
    },
    { name: "pointsDepenses", type: "number", label: "Points dépensés", ...locked },
    { name: "consentementSms", type: "checkbox", label: "Consentement SMS", ...locked },
    { name: "jetonHash", type: "text", index: true, ...secret },
    { name: "jetonExpireLe", type: "date", ...secret },
    { name: "smsEnvoyes", type: "number", label: "SMS envoyés", defaultValue: 0, ...locked },
    sidebarDate("confirmeeLe", "Confirmée le"),
    sidebarDate("alerteReferentLe", "Référent alerté le"),
    sidebarDate("rappelEnvoyeLe", "Rappel envoyé le"),
    sidebarDate("remiseLe", "Remise le"),
    sidebarDate("nonVenuLe", "Non venu le"),
    sidebarDate("expireeLe", "Expirée le"),
    sidebarDate("annuleeLe", "Annulée le"),
    {
      name: "annuleePar",
      type: "select",
      label: "Annulée par",
      options: acteurOptions,
      ...locked,
      admin: { ...locked.admin, position: "sidebar" },
    },
    { name: "annulationMotif", type: "text", label: "Motif d'annulation" },
    { name: "nbRappels", type: "number", label: "Rappels effectués", defaultValue: 0, ...locked },
    sidebarDate("dernierRappelLe", "Dernier rappel le"),
    { name: "empreinteIp", type: "text", ...secret },
    {
      name: "signalee",
      type: "checkbox",
      label: "Commande inhabituelle",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "motifsSignalement",
      type: "select",
      hasMany: true,
      label: "Motifs du signalement",
      options: [
        { label: "Adresse IP répétée", value: "ip_repetee" },
        { label: "Numéro insistant", value: "numero_insistant" },
        { label: "Session répétée", value: "session_repetee" },
      ],
      admin: { position: "sidebar" },
    },
    sidebarDate("donneesEffaceesLe", "Données effacées le"),
    {
      name: "remise",
      type: "group",
      label: "Remise",
      ...locked,
      fields: [
        {
          name: "type",
          type: "select",
          label: "Ce qui a été remis",
          options: [
            { label: "La box commandée", value: "box_commandee" },
            { label: "Une autre box", value: "autre_box" },
            { label: "Un kit partiel", value: "kit_partiel" },
          ],
        },
        { name: "boxRemise", type: "relationship", relationTo: "boxes", label: "Box remise" },
        {
          name: "produitsRemis",
          type: "array",
          label: "Produits remis",
          fields: [
            {
              name: "produit",
              type: "relationship",
              relationTo: "produits",
              label: "Produit",
              required: true,
            },
            { name: "quantite", type: "number", label: "Quantité", required: true, min: 1 },
          ],
        },
        {
          name: "origineOrientation",
          type: "select",
          label: "Origine de l'orientation",
          options: [
            { label: "Venu seul", value: "seul" },
            { label: "Pair éducateur", value: "pair" },
            { label: "Partenaire", value: "partenaire" },
            { label: "Établissement scolaire", value: "etablissement" },
            { label: "Autre", value: "autre" },
          ],
        },
        {
          name: "sujetsAbordes",
          type: "select",
          hasMany: true,
          label: "Sujets abordés",
          options: [
            { label: "Contraception", value: "contraception" },
            { label: "IST et dépistage", value: "ist_depistage" },
            { label: "Consentement", value: "consentement" },
            { label: "Puberté et corps", value: "puberte_corps" },
            { label: "Grossesse", value: "grossesse" },
            { label: "Violences", value: "violences" },
            { label: "Vie affective", value: "vie_affective" },
            { label: "Autre", value: "autre" },
          ],
        },
        {
          name: "orientations",
          type: "select",
          hasMany: true,
          label: "Orientation proposée",
          options: [
            { label: "Aucune", value: "aucune" },
            { label: "CeGIDD / centre de santé sexuelle", value: "cegidd" },
            { label: "PMI", value: "pmi" },
            { label: "Médecin / sage-femme", value: "medecin_sage_femme" },
            { label: "Psychologue / Maison des adolescents", value: "psychologue_mda" },
            { label: "Assistante sociale", value: "assistante_sociale" },
            { label: "Association", value: "association" },
            { label: "Autre", value: "autre" },
          ],
        },
        {
          name: "dureeEchange",
          type: "select",
          label: "Durée de l'échange",
          options: [
            { label: "Moins de 5 min", value: "moins_5" },
            { label: "5 à 15 min", value: "5_15" },
            { label: "Plus de 15 min", value: "plus_15" },
          ],
        },
        { name: "note", type: "textarea", label: "Note" },
      ],
    },
    {
      name: "historique",
      type: "array",
      label: "Historique",
      ...locked,
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "date",
              type: "date",
              label: "Date",
              required: true,
              admin: {
                date: { pickerAppearance: "dayAndTime", displayFormat: "dd/MM/yyyy HH:mm" },
              },
            },
            {
              name: "statut",
              type: "select",
              label: "Statut",
              required: true,
              options: statutCommandeOptions,
            },
            {
              name: "acteur",
              type: "select",
              label: "Acteur",
              required: true,
              options: acteurOptions,
            },
            { name: "detail", type: "text", label: "Détail" },
          ],
        },
      ],
    },
  ],
};
