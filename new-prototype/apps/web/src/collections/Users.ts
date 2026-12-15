import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { admin, adminField, adminOrSelf, staffPanel } from "../access";
import { enforcePasswordPolicy } from "../hooks/password-policy";

const firstUserIsAdmin: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create") return data;
  const { totalDocs } = await req.payload.count({ collection: "users", req });
  return totalDocs === 0 ? { ...data, role: "admin" } : data;
};

export const Users: CollectionConfig = {
  slug: "users",
  labels: { singular: "Membre de l'équipe", plural: "Équipe" },
  admin: {
    group: "Équipe",
    useAsTitle: "nom",
    defaultColumns: ["nom", "email", "role", "updatedAt"],
    description: "Comptes du back-office : administration, contenus et pilotage.",
  },
  auth: {
    tokenExpiration: 8 * 60 * 60,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: { sameSite: "Lax", secure: process.env.NODE_ENV === "production" },
  },
  access: {
    admin: staffPanel,
    read: adminOrSelf,
    create: admin,
    update: adminOrSelf,
    delete: admin,
    unlock: admin,
  },
  hooks: {
    beforeValidate: [enforcePasswordPolicy],
    beforeChange: [firstUserIsAdmin],
  },
  fields: [
    { name: "nom", type: "text", label: "Nom", required: true },
    {
      name: "role",
      type: "select",
      label: "Rôle",
      required: true,
      defaultValue: "pilotage",
      saveToJWT: true,
      access: { create: adminField, update: adminField },
      options: [
        { label: "Administration", value: "admin" },
        { label: "Contenus", value: "contenu" },
        { label: "Pilotage (lecture seule)", value: "pilotage" },
      ],
      admin: {
        description:
          "Administration : tout. Contenus : thèmes, contenus, quiz, box, pages. Pilotage : consultation.",
      },
    },
  ],
};
