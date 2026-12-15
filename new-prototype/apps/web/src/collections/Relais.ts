import type { CollectionBeforeValidateHook, CollectionConfig } from "payload";
import { admin, staff } from "../access";

const RELAIS_CODE = /^[A-Z0-9]{3,12}$/;

const normalizeCode: CollectionBeforeValidateHook = ({ data }) =>
  typeof data?.code === "string" ? { ...data, code: data.code.trim().toUpperCase() } : data;

export const Relais: CollectionConfig = {
  slug: "relais",
  labels: { singular: "Relais", plural: "Relais" },
  admin: {
    group: "Réseau",
    useAsTitle: "nom",
    defaultColumns: ["nom", "type", "code", "actif"],
    description:
      "Pairs éducateurs et partenaires. Le lien /?via=CODE (QR code) enregistre l'origine des visites.",
  },
  access: { read: staff, create: admin, update: admin, delete: admin },
  hooks: { beforeValidate: [normalizeCode] },
  fields: [
    { name: "nom", type: "text", label: "Nom", required: true },
    {
      name: "type",
      type: "select",
      label: "Type",
      required: true,
      options: [
        { label: "Pair éducateur", value: "pair" },
        { label: "Partenaire", value: "partenaire" },
      ],
    },
    {
      name: "code",
      type: "text",
      label: "Code",
      required: true,
      unique: true,
      validate: (value: unknown) =>
        (typeof value === "string" && RELAIS_CODE.test(value)) ||
        "De 3 à 12 lettres majuscules (A–Z) ou chiffres.",
      admin: { description: "Lettres majuscules et chiffres, 3 à 12 caractères." },
    },
    { name: "actif", type: "checkbox", label: "Actif", defaultValue: true },
  ],
};
