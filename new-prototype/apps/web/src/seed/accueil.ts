import path from "node:path";
import type { Seeder } from "./helpers";

const ASSETS = path.join(import.meta.dirname, "assets");

const DIAPOSITIVES = [
  {
    titre: "Bienvenue !",
    texte: "L'application qui te permet d'en apprendre plus sur la sexualité.",
    alt: "Néon « Good vibes only »",
  },
  {
    titre: "Informe-toi !",
    texte: "Choisis ta thématique et consulte des contenus pensés pour toi.",
    alt: "Néon en forme de cœur dans une bulle de dialogue",
  },
  {
    titre: "Teste-toi !",
    texte: "Réponds à des quiz pour tester tes connaissances et gagne des points.",
    alt: "Néon « Game on »",
  },
  {
    titre: "Reçois ta box !",
    texte:
      "Grâce à tes points, commande gratuitement une des box remplies de préservatifs et autres accessoires.",
    alt: "Néon en forme de main faisant le signe de la paix",
  },
  {
    titre: "Besoin d'aide ?",
    texte: "Nous sommes aussi là pour t'orienter au bon endroit en cas de besoin.",
    alt: "Néon « Super helpful »",
  },
];

function neverSaved(doc: { updatedAt?: string | null }): boolean {
  return !doc.updatedAt;
}

export async function seedParametres(seeder: Seeder, legacyPoints: Record<string, number>) {
  const { payload } = seeder;
  const current = await payload.findGlobal({ slug: "parametres", depth: 0 });
  if (!neverSaved(current)) return;
  await payload.updateGlobal({
    slug: "parametres",
    data: { ...legacyPoints, emailContact: "contact.tumeplay@example.org" },
    context: { disableRevalidate: true },
  });
  seeder.stats.parametres = { crees: 1, existants: 0 };
}

export async function seedAccueil(seeder: Seeder) {
  const { payload } = seeder;
  const current = await payload.findGlobal({ slug: "accueil", depth: 0 });
  if (!neverSaved(current)) return;
  const diapositives = [];
  for (const [index, diapositive] of DIAPOSITIVES.entries()) {
    const image = await seeder.media(
      path.join(ASSETS, `bienvenue-${index + 1}.jpg`),
      diapositive.alt,
    );
    diapositives.push({ titre: diapositive.titre, texte: diapositive.texte, image });
  }
  await payload.updateGlobal({
    slug: "accueil",
    data: {
      diapositives,
      titreAccueil: "Quel est le thème que tu veux découvrir ?",
      introAccueil:
        "Explore nos thématiques, découvre les questions-réponses associées et réponds aux quiz pour recevoir des box gratuitement !",
      mentionInstitutionnelle:
        "TuMePlay est une initiative du ministère chargé de la Santé, déployée dans l'Ouest guyanais avec ses partenaires locaux.",
    },
    context: { disableRevalidate: true },
  });
  seeder.stats.accueil = { crees: 1, existants: 0 };
}
