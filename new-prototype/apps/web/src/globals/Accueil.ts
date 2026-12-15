import type { GlobalConfig } from "payload";
import { editors, staff } from "../access";
import { revalidateTagOnChange } from "./Parametres";

export const ACCUEIL_TAG = "global_accueil";

export const Accueil: GlobalConfig = {
  slug: "accueil",
  label: "Accueil",
  admin: {
    group: "Contenus",
    description: "Diapositives de bienvenue et textes de la page d'accueil.",
  },
  access: { read: staff, update: editors },
  hooks: { afterChange: [revalidateTagOnChange(ACCUEIL_TAG)] },
  fields: [
    {
      name: "diapositives",
      type: "array",
      label: "Diapositives de bienvenue",
      labels: { singular: "Diapositive", plural: "Diapositives" },
      fields: [
        { name: "titre", type: "text", label: "Titre", required: true },
        { name: "texte", type: "textarea", label: "Texte", required: true },
        { name: "image", type: "upload", relationTo: "media", label: "Illustration" },
      ],
    },
    { name: "titreAccueil", type: "text", label: "Titre de l'accueil" },
    { name: "introAccueil", type: "textarea", label: "Introduction de l'accueil" },
    {
      name: "mentionInstitutionnelle",
      type: "textarea",
      label: "Mention institutionnelle (pied de page)",
    },
  ],
};
