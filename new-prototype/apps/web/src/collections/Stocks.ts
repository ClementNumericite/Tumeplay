import { type CollectionBeforeValidateHook, type CollectionConfig, ValidationError } from "payload";
import { admin, supervisors } from "../access";

function relationId(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "id" in value && typeof value.id === "number") {
    return value.id;
  }
  return null;
}

const oneLinePerProduct: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const referent = relationId(data?.referent ?? originalDoc?.referent);
  const produit = relationId(data?.produit ?? originalDoc?.produit);
  if (referent === null || produit === null) return data;
  const { totalDocs } = await req.payload.count({
    collection: "stocks",
    where: {
      referent: { equals: referent },
      produit: { equals: produit },
      ...(originalDoc?.id ? { id: { not_equals: originalDoc.id } } : {}),
    },
    req,
  });
  if (totalDocs > 0) {
    throw new ValidationError(
      {
        collection: "stocks",
        errors: [
          { path: "produit", message: "Ce référent a déjà une ligne de stock pour ce produit." },
        ],
        req,
      },
      req.t,
    );
  }
  return data;
};

export const Stocks: CollectionConfig = {
  slug: "stocks",
  labels: { singular: "Stock", plural: "Stocks" },
  admin: {
    group: "Box",
    defaultColumns: ["referent", "produit", "quantite", "seuilAlerte", "updatedAt"],
    description: "Stock déclaré par chaque référent, décrémenté à chaque remise.",
  },
  access: { read: supervisors, create: admin, update: admin, delete: admin },
  hooks: { beforeValidate: [oneLinePerProduct] },
  fields: [
    {
      name: "referent",
      type: "relationship",
      relationTo: "referents",
      label: "Référent",
      required: true,
    },
    {
      name: "produit",
      type: "relationship",
      relationTo: "produits",
      label: "Produit",
      required: true,
    },
    {
      name: "quantite",
      type: "number",
      label: "Quantité",
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: "seuilAlerte",
      type: "number",
      label: "Seuil d'alerte",
      min: 0,
      admin: { description: "Vide : seuil par défaut des paramètres." },
    },
  ],
};
