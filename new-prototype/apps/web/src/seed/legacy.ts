import path from "node:path";
import {
  defaultSnapshotPath,
  type LegacySnapshot,
  type MediaRef,
  mediaFileName,
} from "@repo/legacy-import";
import type { Produit } from "@/payload-types";
import type { Seeder } from "./helpers";
import { plainTextToRichText } from "./lexical";

const ASSETS = path.join(import.meta.dirname, "assets");

type Categorie = NonNullable<Produit["categorie"]>;

const CATEGORIES: [RegExp, Categorie][] = [
  [/préservatifs? féminins?/i, "preservatif_interne"],
  [/préservatif/i, "preservatif_externe"],
  [/lubrifiant/i, "lubrifiant"],
  [/auto-test|test de grossesse/i, "depistage"],
  [/serviettes?/i, "protection_menstruelle"],
  [/contraception/i, "contraception"],
  [/livret|jeu de cartes|carte d'orientation/i, "information"],
];

function categorie(nom: string): Categorie {
  return CATEGORIES.find(([pattern]) => pattern.test(nom))?.[1] ?? "autre";
}

function requireId(map: Map<number, number>, legacyId: number, label: string): number {
  const id = map.get(legacyId);
  if (id === undefined) throw new Error(`Seed: ${label} ${legacyId} is missing`);
  return id;
}

export async function seedLegacy(seeder: Seeder, snapshot: LegacySnapshot) {
  const mediaDir = path.join(path.dirname(defaultSnapshotPath()), "media");
  const media = (ref: MediaRef | null, alt: string | null) =>
    ref ? seeder.media(path.join(mediaDir, mediaFileName(ref)), ref.alt ?? alt) : null;

  const themes = new Map<number, number>();
  for (const theme of snapshot.themes) {
    const doc = await seeder.findOrCreate(
      "themes",
      { legacyId: { equals: theme.legacyId } },
      async () => ({
        titre: theme.titre,
        slug: theme.slug,
        ordre: theme.ordre,
        quizActif: theme.quizActif,
        publie: true,
        legacyId: theme.legacyId,
        image:
          (await media(theme.image, null)) ??
          (await seeder.media(path.join(ASSETS, `theme-${theme.slug}.png`), null)),
        audio: await media(theme.audio, null),
      }),
    );
    themes.set(theme.legacyId, doc.id);
  }

  const contenus = new Map<number, number>();
  for (const contenu of snapshot.contenus) {
    const doc = await seeder.findOrCreate(
      "contenus",
      { legacyId: { equals: contenu.legacyId } },
      async () => ({
        titre: contenu.titre,
        texte: plainTextToRichText(contenu.texte),
        lienExterne: contenu.lienExterne,
        theme: requireId(themes, contenu.themeLegacyId, "theme"),
        ordre: contenu.ordre,
        publie: true,
        legacyId: contenu.legacyId,
        image: await media(contenu.image, null),
        audio: await media(contenu.audio, null),
      }),
    );
    contenus.set(contenu.legacyId, doc.id);
  }

  for (const question of snapshot.questions) {
    await seeder.findOrCreate(
      "questions",
      { legacyId: { equals: question.legacyId } },
      async () => ({
        enonce: question.enonce,
        theme: requireId(themes, question.themeLegacyId, "theme"),
        type: question.type,
        bonneReponse: question.bonneReponse,
        reponses: question.reponses.map(({ libelle, correcte, neutre }) => ({
          libelle,
          correcte,
          neutre,
        })),
        explication: question.explication,
        contenuLie:
          question.contenuLieLegacyId === null
            ? null
            : (contenus.get(question.contenuLieLegacyId) ?? null),
        actif: true,
        legacyId: question.legacyId,
        image: await media(question.image, null),
        audioQuestion: await media(question.audioQuestion, null),
        audioReponse: await media(question.audioReponse, null),
      }),
    );
  }

  const produits = new Map<number, number>();
  for (const [ordre, produit] of snapshot.produits.entries()) {
    const doc = await seeder.findOrCreate(
      "produits",
      { legacyId: { equals: produit.legacyId } },
      async () => ({
        nom: produit.nom,
        description: produit.description,
        categorie: categorie(produit.nom),
        disponibleSurMesure: produit.disponibleSurMesure,
        actif: true,
        ordre,
        legacyId: produit.legacyId,
        image: await media(produit.image, produit.nom),
      }),
    );
    produits.set(produit.legacyId, doc.id);
  }

  for (const box of snapshot.boxes) {
    await seeder.findOrCreate("boxes", { slug: { equals: box.slug } }, async () => ({
      titre: box.titre,
      slug: box.slug,
      description: box.description,
      type: box.type,
      theme: box.themeLegacyId === null ? null : requireId(themes, box.themeLegacyId, "theme"),
      contenu: box.contenu.map((ligne) => ({
        produit: requireId(produits, ligne.produitLegacyId, "produit"),
        quantite: ligne.quantite,
        langue: ligne.langue,
      })),
      nbProduitsAuChoix: box.nbProduitsAuChoix ?? 4,
      maxParProduit: box.maxParProduit ?? 2,
      tranchesAge: ["11-14", "15-17", "18-24"],
      languesLivret: box.languesLivret,
      actif: true,
      ordre: box.ordre,
      image: await media(box.image, box.titre),
    }));
  }

  return { produits: [...produits.values()] };
}
