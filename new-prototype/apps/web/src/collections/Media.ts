import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CollectionAfterReadHook, CollectionConfig } from "payload";
import { anyone, editors } from "../access";
import { env } from "../env";
import { revalidateCollection } from "../hooks/revalidate-collection";

const dirname = path.dirname(fileURLToPath(import.meta.url));

function relative(url: unknown): unknown {
  if (typeof url !== "string" || url.startsWith("/")) return url;
  const parsed = URL.parse(url);
  return parsed ? `${parsed.pathname}${parsed.search}` : url;
}

// Payload prefixes file URLs with serverURL; relative URLs match next/image `localPatterns`.
const relativeUrls: CollectionAfterReadHook = ({ doc }) => {
  const sizes = doc.sizes as Record<string, { url?: unknown }> | undefined;
  return {
    ...doc,
    url: relative(doc.url),
    thumbnailURL: relative(doc.thumbnailURL),
    ...(sizes && {
      sizes: Object.fromEntries(
        Object.entries(sizes).map(([name, size]) => [name, { ...size, url: relative(size.url) }]),
      ),
    }),
  };
};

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
  hooks: { ...revalidateCollection, afterRead: [relativeUrls] },
  upload: {
    staticDir: env.MEDIA_DIR ? path.resolve(env.MEDIA_DIR) : path.resolve(dirname, "../../media"),
    // No SVG: files are served from the application origin, where an SVG could run scripts.
    mimeTypes: [
      "image/png",
      "image/jpeg",
      "image/webp",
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
      admin: {
        description: "Décrit l'image pour les lecteurs d'écran. Vide pour une image décorative.",
      },
    },
  ],
};
