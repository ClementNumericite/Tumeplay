import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CollectionConfig } from "payload";
import { anyone, editors } from "../access";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export const Media: CollectionConfig = {
  slug: "media",
  labels: { singular: "Média", plural: "Médias" },
  admin: {
    group: "Contenus",
    useAsTitle: "filename",
    defaultColumns: ["filename", "alt", "mimeType", "updatedAt"],
    description: "Images et fichiers audio des thèmes, contenus, questions, box et produits.",
  },
  access: { read: anyone, create: editors, update: editors, delete: editors },
  upload: {
    staticDir: path.resolve(dirname, "../../media"),
    mimeTypes: [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/svg+xml",
      "audio/mpeg",
      "audio/mp4",
      "audio/x-m4a",
      "audio/wav",
      "audio/ogg",
    ],
    focalPoint: false,
    crop: false,
    adminThumbnail: "thumbnail",
    imageSizes: [
      { name: "thumbnail", width: 320, height: 320, fit: "cover" },
      { name: "card", width: 720, withoutEnlargement: true },
    ],
  },
  fields: [
    {
      name: "alt",
      type: "text",
      label: "Texte alternatif",
      admin: { description: "Décrit l'image pour les lecteurs d'écran. Vide pour une image décorative." },
    },
  ],
};
