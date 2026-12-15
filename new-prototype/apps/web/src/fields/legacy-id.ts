import type { NumberField } from "payload";
import { nobodyField } from "../access";

export const legacyIdField: NumberField = {
  name: "legacyId",
  type: "number",
  label: "Identifiant historique",
  unique: true,
  access: { create: nobodyField, update: nobodyField },
  admin: {
    readOnly: true,
    position: "sidebar",
    description: "Clé de l'import depuis l'ancienne plateforme.",
  },
};
