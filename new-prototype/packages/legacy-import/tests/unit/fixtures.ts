import type { LegacySnapshot, MediaRef } from "../../src/snapshot";

export function mediaRef(
  legacyId: number,
  url: string,
  mime: string | null = "image/png",
): MediaRef {
  return {
    legacyId,
    url,
    nom: url.split("/").pop() ?? "",
    alt: null,
    mime,
    largeur: null,
    hauteur: null,
  };
}

export function sampleSnapshot(): LegacySnapshot {
  return {
    version: 1,
    parametres: { pointsBonneReponse: 100, pointsMauvaiseReponse: 25, pointsReponseNeutre: 30 },
    themes: [
      {
        legacyId: 1,
        titre: "Découvre ton corps",
        slug: "decouvre-ton-corps",
        ordre: 0,
        quizActif: true,
        image: mediaRef(10, "/uploads/theme.png"),
        audio: null,
      },
    ],
    contenus: [
      {
        legacyId: 2,
        themeLegacyId: 1,
        titre: "Le corps",
        texte: "Texte",
        lienExterne: "https://exemple.org",
        image: mediaRef(10, "/uploads/theme.png"),
        audio: mediaRef(11, "/uploads/son.MP3", "audio/mpeg"),
        ordre: 0,
      },
    ],
    questions: [
      {
        legacyId: 3,
        themeLegacyId: 1,
        enonce: "Question ?",
        type: "oui_non",
        bonneReponse: "oui",
        reponses: [],
        explication: "Parce que.",
        contenuLieLegacyId: 2,
        image: null,
        audioQuestion: null,
        audioReponse: mediaRef(12, "/uploads/sans-extension", "audio/x-m4a"),
      },
      {
        legacyId: 4,
        themeLegacyId: 1,
        enonce: "Choix ?",
        type: "choix",
        bonneReponse: null,
        reponses: [
          { libelle: "A", correcte: true, neutre: false },
          { libelle: "B", correcte: false, neutre: true },
        ],
        explication: "",
        contenuLieLegacyId: null,
        image: null,
        audioQuestion: null,
        audioReponse: null,
      },
    ],
    produits: [
      {
        legacyId: 5,
        nom: "Préservatifs",
        description: null,
        image: mediaRef(13, "/uploads/p.jpg"),
        disponibleSurMesure: true,
      },
    ],
    boxes: [
      {
        legacyIds: [6, 7],
        titre: "Découvre ton corps",
        slug: "decouvre-ton-corps",
        description: null,
        type: "thematique",
        themeLegacyId: 1,
        languesLivret: ["fr", "nenge"],
        nbProduitsAuChoix: null,
        maxParProduit: null,
        contenu: [{ produitLegacyId: 5, quantite: 2, langue: null }],
        image: null,
        ordre: 0,
      },
    ],
  };
}
