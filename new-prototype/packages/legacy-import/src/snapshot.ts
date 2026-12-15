import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const legacyId = z.number().int().positive();

export const mediaRefSchema = z.strictObject({
  legacyId,
  url: z.string().min(1),
  nom: z.string(),
  alt: z.string().nullable(),
  mime: z.string().nullable(),
  largeur: z.number().int().nonnegative().nullable(),
  hauteur: z.number().int().nonnegative().nullable(),
});

const langue = z.enum(["fr", "nenge"]);

export const snapshotThemeSchema = z.strictObject({
  legacyId,
  titre: z.string().min(1),
  slug: z.string().min(1),
  ordre: z.number().int().nonnegative(),
  quizActif: z.boolean(),
  image: mediaRefSchema.nullable(),
  audio: mediaRefSchema.nullable(),
});

export const snapshotContenuSchema = z.strictObject({
  legacyId,
  themeLegacyId: legacyId,
  titre: z.string().min(1),
  texte: z.string().min(1),
  lienExterne: z.url({ protocol: /^https?$/ }).nullable(),
  image: mediaRefSchema.nullable(),
  audio: mediaRefSchema.nullable(),
  ordre: z.number().int().nonnegative(),
});

export const snapshotReponseSchema = z.strictObject({
  libelle: z.string().min(1),
  correcte: z.boolean(),
  neutre: z.boolean(),
});

export const snapshotQuestionSchema = z
  .strictObject({
    legacyId,
    themeLegacyId: legacyId,
    enonce: z.string().min(1),
    type: z.enum(["oui_non", "choix"]),
    bonneReponse: z.enum(["oui", "non"]).nullable(),
    reponses: z.array(snapshotReponseSchema),
    explication: z.string(),
    contenuLieLegacyId: legacyId.nullable(),
    image: mediaRefSchema.nullable(),
    audioQuestion: mediaRefSchema.nullable(),
    audioReponse: mediaRefSchema.nullable(),
  })
  .superRefine((question, ctx) => {
    if (question.type === "oui_non") {
      if (question.bonneReponse === null || question.reponses.length > 0) {
        ctx.addIssue({ code: "custom", message: "oui_non needs bonneReponse and no reponses" });
      }
      return;
    }
    const correctes = question.reponses.filter((reponse) => reponse.correcte).length;
    if (question.bonneReponse !== null || question.reponses.length < 2 || correctes !== 1) {
      ctx.addIssue({
        code: "custom",
        message: "choix needs 2+ reponses, exactly one correcte and no bonneReponse",
      });
    }
  });

export const snapshotProduitSchema = z.strictObject({
  legacyId,
  nom: z.string().min(1),
  description: z.string().nullable(),
  image: mediaRefSchema.nullable(),
  disponibleSurMesure: z.boolean(),
});

export const snapshotBoxSchema = z.strictObject({
  legacyIds: z.array(legacyId).min(1),
  titre: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable(),
  type: z.enum(["thematique", "sur_mesure"]),
  themeLegacyId: legacyId.nullable(),
  languesLivret: z.array(langue),
  nbProduitsAuChoix: z.number().int().positive().nullable(),
  maxParProduit: z.number().int().positive().nullable(),
  contenu: z.array(
    z.strictObject({
      produitLegacyId: legacyId,
      quantite: z.number().int().positive(),
      langue: langue.nullable(),
    }),
  ),
  image: mediaRefSchema.nullable(),
  ordre: z.number().int().nonnegative(),
});

export const legacySnapshotSchema = z
  .strictObject({
    version: z.literal(1),
    parametres: z.strictObject({
      pointsBonneReponse: z.number().int().nonnegative(),
      pointsMauvaiseReponse: z.number().int().nonnegative(),
      pointsReponseNeutre: z.number().int().nonnegative(),
    }),
    themes: z.array(snapshotThemeSchema),
    contenus: z.array(snapshotContenuSchema),
    questions: z.array(snapshotQuestionSchema),
    produits: z.array(snapshotProduitSchema),
    boxes: z.array(snapshotBoxSchema),
  })
  .superRefine((snapshot, ctx) => {
    const themes = new Set(snapshot.themes.map((theme) => theme.legacyId));
    const contenus = new Set(snapshot.contenus.map((contenu) => contenu.legacyId));
    const produits = new Set(snapshot.produits.map((produit) => produit.legacyId));
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const unique = (label: string, keys: readonly (number | string)[]) => {
      if (new Set(keys).size !== keys.length) fail(`duplicate ${label}`);
    };
    unique(
      "theme legacyId",
      snapshot.themes.map((theme) => theme.legacyId),
    );
    unique(
      "theme slug",
      snapshot.themes.map((theme) => theme.slug),
    );
    unique(
      "contenu legacyId",
      snapshot.contenus.map((contenu) => contenu.legacyId),
    );
    unique(
      "question legacyId",
      snapshot.questions.map((question) => question.legacyId),
    );
    unique(
      "produit legacyId",
      snapshot.produits.map((produit) => produit.legacyId),
    );
    unique(
      "box slug",
      snapshot.boxes.map((box) => box.slug),
    );
    for (const contenu of snapshot.contenus) {
      if (!themes.has(contenu.themeLegacyId)) fail(`contenu ${contenu.legacyId}: unknown theme`);
    }
    for (const question of snapshot.questions) {
      if (!themes.has(question.themeLegacyId)) fail(`question ${question.legacyId}: unknown theme`);
      if (question.contenuLieLegacyId !== null && !contenus.has(question.contenuLieLegacyId)) {
        fail(`question ${question.legacyId}: unknown contenuLie`);
      }
    }
    for (const box of snapshot.boxes) {
      if (box.themeLegacyId !== null && !themes.has(box.themeLegacyId)) {
        fail(`box ${box.slug}: unknown theme`);
      }
      for (const item of box.contenu) {
        if (!produits.has(item.produitLegacyId)) fail(`box ${box.slug}: unknown produit`);
      }
    }
  });

export type MediaRef = z.infer<typeof mediaRefSchema>;
export type SnapshotTheme = z.infer<typeof snapshotThemeSchema>;
export type SnapshotContenu = z.infer<typeof snapshotContenuSchema>;
export type SnapshotReponse = z.infer<typeof snapshotReponseSchema>;
export type SnapshotQuestion = z.infer<typeof snapshotQuestionSchema>;
export type SnapshotProduit = z.infer<typeof snapshotProduitSchema>;
export type SnapshotBox = z.infer<typeof snapshotBoxSchema>;
export type LegacySnapshot = z.infer<typeof legacySnapshotSchema>;

export function parseSnapshot(data: unknown): LegacySnapshot {
  return legacySnapshotSchema.parse(data);
}

const PRINT_WIDTH = 100;

// Mirrors the repository formatter (oxfmt): objects expanded, short primitive arrays on one line.
function formatJson(
  value: unknown,
  indent: string,
  prefixWidth: number,
  suffixWidth: number,
): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const inner = `${indent}  `;
    if (value.every((item) => item === null || typeof item !== "object")) {
      const inline = `[${value.map((item) => JSON.stringify(item)).join(", ")}]`;
      if (prefixWidth + inline.length + suffixWidth <= PRINT_WIDTH) return inline;
    }
    const items = value.map(
      (item, index) =>
        `${inner}${formatJson(item, inner, inner.length, index < value.length - 1 ? 1 : 0)}`,
    );
    return `[\n${items.join(",\n")}\n${indent}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) return "{}";
    const inner = `${indent}  `;
    const lines = entries.map(([key, item], index) => {
      const head = `${inner}${JSON.stringify(key)}: `;
      const suffix = index < entries.length - 1 ? 1 : 0;
      return `${head}${formatJson(item, inner, head.length, suffix)}`;
    });
    return `{\n${lines.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

export function serializeSnapshot(snapshot: LegacySnapshot): string {
  return `${formatJson(legacySnapshotSchema.parse(snapshot), "", 0, 0)}\n`;
}

const SNAPSHOT_RELATIVE_PATH = join("data", "guyane.snapshot.json");

function moduleRelativeCandidate(): string[] {
  try {
    return [join(dirname(fileURLToPath(import.meta.url)), "..", SNAPSHOT_RELATIVE_PATH)];
  } catch {
    return [];
  }
}

// Next.js server bundles move this module, so fall back to the package directory under the cwd.
export function defaultSnapshotPath(): string {
  const candidates = [
    ...moduleRelativeCandidate(),
    join(process.cwd(), SNAPSHOT_RELATIVE_PATH),
    join(process.cwd(), "packages", "legacy-import", SNAPSHOT_RELATIVE_PATH),
    join(process.cwd(), "..", "..", "packages", "legacy-import", SNAPSHOT_RELATIVE_PATH),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (found === undefined) {
    throw new Error(`Legacy snapshot not found (looked in: ${candidates.join(", ")})`);
  }
  return found;
}

export function loadSnapshot(path: string = defaultSnapshotPath()): LegacySnapshot {
  return parseSnapshot(JSON.parse(readFileSync(path, "utf8")));
}
