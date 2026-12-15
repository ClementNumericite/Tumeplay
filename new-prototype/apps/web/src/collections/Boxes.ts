import { type CollectionBeforeValidateHook, type CollectionConfig, ValidationError } from "payload";
import { editors, staff } from "../access";
import { langueOptions, trancheAgeOptions } from "../fields/options";
import { validateSlug } from "../fields/validators";
import { preventDeleteWhenReferenced } from "../hooks/prevent-delete";

type BoxShape = {
  type?: string | null;
  contenu?: { langue?: string | null }[] | null;
  languesLivret?: string[] | null;
  nbProduitsAuChoix?: number | null;
  maxParProduit?: number | null;
};

function boxRuleError(box: BoxShape): { path: string; message: string } | null {
  const contenu = box.contenu ?? [];
  if (box.type === "sur_mesure") {
    const n = box.nbProduitsAuChoix ?? 0;
    const max = box.maxParProduit ?? 0;
    if (!Number.isInteger(n) || n < 1) {
      return {
        path: "nbProduitsAuChoix",
        message: "Indiquez le nombre d'articles à choisir (au moins 1).",
      };
    }
    if (!Number.isInteger(max) || max < 1 || max > n) {
      return {
        path: "maxParProduit",
        message: `Le maximum par article doit être compris entre 1 et ${n}.`,
      };
    }
    if (contenu.length > 0) {
      return {
        path: "contenu",
        message:
          "Une box sur mesure se compose avec les produits « disponibles dans la box sur mesure » : laissez le contenu vide.",
      };
    }
    return null;
  }
  if (contenu.length === 0) {
    return { path: "contenu", message: "Ajoutez au moins un produit au contenu de la box." };
  }
  const langues = box.languesLivret ?? [];
  if (contenu.some((ligne) => ligne.langue && !langues.includes(ligne.langue))) {
    return {
      path: "contenu",
      message: "Chaque langue utilisée dans le contenu doit figurer dans les langues du livret.",
    };
  }
  return null;
}

const enforceBoxRules: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  const error = boxRuleError({ ...(originalDoc as BoxShape | undefined), ...(data as BoxShape) });
  if (error) throw new ValidationError({ collection: "boxes", errors: [error], req }, req.t);
  return data;
};

export const Boxes: CollectionConfig = {
  slug: "boxes",
  labels: { singular: "Box", plural: "Box" },
  admin: {
    group: "Box",
    useAsTitle: "titre",
    defaultColumns: ["titre", "type", "tranchesAge", "actif", "ordre"],
    description:
      "Box proposées aux jeunes. Les lignes de contenu avec une langue ne sont remises qu'avec le livret de cette langue.",
  },
  defaultSort: "ordre",
  access: { read: staff, create: editors, update: editors, delete: editors },
  hooks: {
    beforeValidate: [enforceBoxRules],
    beforeDelete: [
      preventDeleteWhenReferenced([{ collection: "commandes", field: "box", label: "commandes" }]),
    ],
  },
  fields: [
    { name: "titre", type: "text", label: "Titre", required: true },
    {
      name: "slug",
      type: "text",
      label: "Identifiant",
      required: true,
      unique: true,
      validate: validateSlug,
    },
    { name: "description", type: "textarea", label: "Description" },
    { name: "image", type: "upload", relationTo: "media", label: "Image" },
    {
      name: "type",
      type: "select",
      label: "Type",
      required: true,
      defaultValue: "thematique",
      options: [
        { label: "Thématique", value: "thematique" },
        { label: "Sur mesure", value: "sur_mesure" },
      ],
    },
    { name: "theme", type: "relationship", relationTo: "themes", label: "Thème" },
    {
      name: "contenu",
      type: "array",
      label: "Contenu",
      labels: { singular: "Ligne", plural: "Lignes" },
      admin: { condition: (_, siblingData) => siblingData?.type !== "sur_mesure" },
      fields: [
        {
          type: "row",
          fields: [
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
              defaultValue: 1,
              min: 1,
            },
            {
              name: "langue",
              type: "select",
              label: "Langue du livret",
              options: langueOptions,
              admin: { description: "Vide : dans toutes les versions." },
            },
          ],
        },
      ],
    },
    {
      type: "row",
      admin: { condition: (_, siblingData) => siblingData?.type === "sur_mesure" },
      fields: [
        {
          name: "nbProduitsAuChoix",
          type: "number",
          label: "Nombre d'articles à choisir",
          defaultValue: 4,
          min: 1,
        },
        {
          name: "maxParProduit",
          type: "number",
          label: "Maximum par article",
          defaultValue: 2,
          min: 1,
        },
      ],
    },
    {
      name: "tranchesAge",
      type: "select",
      hasMany: true,
      required: true,
      label: "Tranches d'âge autorisées",
      options: trancheAgeOptions.filter((option) => option.value !== "25-plus"),
    },
    {
      name: "languesLivret",
      type: "select",
      hasMany: true,
      label: "Langues du livret",
      options: langueOptions,
    },
    { name: "actif", type: "checkbox", label: "Active", defaultValue: true },
    { name: "ordre", type: "number", label: "Ordre d'affichage" },
  ],
};
