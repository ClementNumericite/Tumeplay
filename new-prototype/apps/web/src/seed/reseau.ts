// Phone numbers below are in the ARCEP range reserved for fiction (06 39 98 xx xx).
// Quartier lists are PROVISIONAL (real locality names, not validated by the town halls): replace
// them with the lists provided by Saint-Laurent-du-Maroni, Mana and Apatou.
import type { RequiredDataFromCollectionSlug } from "payload";
import type { Referent } from "@/payload-types";
import type { Seeder } from "./helpers";

const COMMUNES = [
  {
    nom: "Saint-Laurent-du-Maroni",
    codePostal: "97320",
    quartiers: [
      "Centre-ville",
      "La Charbonnière",
      "Saint-Maurice",
      "Balaté",
      "Paddock",
      "Les Sables Blancs",
      "Terre Rouge",
      "Village chinois",
      "Saint-Jean",
    ],
  },
  {
    nom: "Mana",
    codePostal: "97360",
    quartiers: ["Bourg", "Javouhey", "Charvein", "Acarouany", "Saut Sabbat"],
  },
  {
    nom: "Apatou",
    codePostal: "97317",
    quartiers: ["Bourg", "Maïman", "Moutende", "Patience"],
  },
] as const;

type CommuneName = (typeof COMMUNES)[number]["nom"];
type Creneau = NonNullable<Referent["creneaux"]>[number];

const creneau = (jour: Creneau["jour"], debut: string, fin: string, capacite: number): Creneau => ({
  jour,
  debut,
  fin,
  capacite,
});

const REFERENTS: {
  email: string;
  commune: CommuneName;
  data: Omit<RequiredDataFromCollectionSlug<"referents">, "commune" | "email" | "password">;
}[] = [
  {
    email: "infirmerie.lycee@referents.tumeplay.test",
    commune: "Saint-Laurent-du-Maroni",
    data: {
      structure: "Infirmerie scolaire du lycée (démonstration)",
      nomContact: "Infirmière scolaire",
      typeStructure: "scolaire",
      reserveAuxEleves: true,
      adresse: "Lycée de démonstration, Saint-Laurent-du-Maroni",
      horaires: "Lundi, mardi, jeudi et vendredi de 8 h à 16 h, hors vacances scolaires",
      canalAlerte: "email",
      actif: true,
      creneaux: [
        creneau("1", "10:00", "12:00", 4),
        creneau("2", "13:30", "15:30", 4),
        creneau("4", "10:00", "12:00", 4),
      ],
    },
  },
  {
    email: "centre.sante@referents.tumeplay.test",
    commune: "Saint-Laurent-du-Maroni",
    data: {
      structure: "Centre de santé de Saint-Laurent (démonstration)",
      nomContact: "Accueil santé sexuelle",
      typeStructure: "sante",
      reserveAuxEleves: false,
      adresse: "Adresse de démonstration, Saint-Laurent-du-Maroni",
      horaires: "Du lundi au vendredi de 8 h à 17 h",
      canalAlerte: "email_sms",
      telephoneAlerte: "0639980001",
      actif: true,
      creneaux: [
        creneau("1", "14:00", "17:00", 6),
        creneau("3", "09:00", "12:00", 6),
        creneau("3", "14:00", "17:00", 6),
        creneau("5", "09:00", "12:00", 6),
      ],
    },
  },
  {
    email: "maison.ados@referents.tumeplay.test",
    commune: "Saint-Laurent-du-Maroni",
    data: {
      structure: "Point accueil jeunes de Saint-Laurent (démonstration)",
      nomContact: "Équipe d'accueil",
      typeStructure: "institution",
      reserveAuxEleves: false,
      adresse: "Adresse de démonstration, Saint-Laurent-du-Maroni",
      horaires: "Mercredi et samedi de 9 h à 13 h",
      canalAlerte: "email",
      actif: true,
      creneaux: [creneau("3", "09:00", "13:00", 5), creneau("6", "09:00", "13:00", 5)],
    },
  },
  {
    email: "association.mana@referents.tumeplay.test",
    commune: "Mana",
    data: {
      structure: "Association jeunesse de Mana (démonstration)",
      nomContact: "Animatrice prévention",
      typeStructure: "association",
      reserveAuxEleves: false,
      adresse: "Adresse de démonstration, Mana",
      horaires: "Mardi et jeudi de 14 h à 18 h",
      canalAlerte: "sms",
      telephoneAlerte: "0639980002",
      actif: true,
      creneaux: [creneau("2", "14:00", "18:00", 5), creneau("4", "14:00", "18:00", 5)],
    },
  },
  {
    email: "sante.apatou@referents.tumeplay.test",
    commune: "Apatou",
    data: {
      structure: "Centre de prévention et de soins d'Apatou (démonstration)",
      nomContact: "Infirmier de prévention",
      typeStructure: "sante",
      reserveAuxEleves: false,
      adresse: "Adresse de démonstration, Apatou",
      horaires: "Lundi et vendredi de 8 h à 12 h",
      canalAlerte: "email",
      actif: true,
      creneaux: [creneau("1", "08:00", "12:00", 4), creneau("5", "08:00", "12:00", 4)],
    },
  },
];

const RELAIS = [
  { nom: "Pairs éducateurs de Saint-Laurent (démonstration)", type: "pair", code: "PAIRSLM" },
  { nom: "Association partenaire de Mana (démonstration)", type: "partenaire", code: "ASSOMANA" },
] as const;

const LIEUX_UTILES = [
  {
    nom: "CeGIDD de l'Ouest guyanais (démonstration)",
    categorie: "depistage",
    commune: "Saint-Laurent-du-Maroni",
    description:
      "Dépistage gratuit et anonyme du VIH, des hépatites et des IST, contraception d'urgence.",
  },
  {
    nom: "Centre de PMI de Saint-Laurent-du-Maroni (démonstration)",
    categorie: "sante_sexuelle",
    commune: "Saint-Laurent-du-Maroni",
    description: "Consultations de contraception, suivi de grossesse et conseils gratuits.",
  },
  {
    nom: "Centre de PMI de Mana (démonstration)",
    categorie: "sante_sexuelle",
    commune: "Mana",
    description: "Consultations de contraception, suivi de grossesse et conseils gratuits.",
  },
  {
    nom: "Fil Santé Jeunes",
    categorie: "ecoute",
    commune: null,
    telephone: "0 800 235 236",
    url: "https://www.filsantejeunes.com",
    description: "Écoute gratuite et anonyme pour les 12–25 ans, tous les jours de 9 h à 23 h.",
  },
  {
    nom: "Allô enfance en danger",
    categorie: "urgence",
    commune: null,
    telephone: "119",
    description:
      "Numéro gratuit, 24 h/24, pour les enfants et adolescents en danger ou en risque de l'être.",
  },
] as const;

export async function seedReseau(seeder: Seeder, password: string, produitIds: readonly number[]) {
  const communes = new Map<string, number>();
  for (const [ordre, commune] of COMMUNES.entries()) {
    const doc = await seeder.findOrCreate("communes", { nom: { equals: commune.nom } }, () => ({
      nom: commune.nom,
      codePostal: commune.codePostal,
      ordre: ordre + 1,
      ouverteAuxCommandes: true,
    }));
    communes.set(commune.nom, doc.id);
    for (const [index, nom] of commune.quartiers.entries()) {
      await seeder.findOrCreate(
        "quartiers",
        { and: [{ nom: { equals: nom } }, { commune: { equals: doc.id } }] },
        () => ({ nom, commune: doc.id, ordre: index + 1 }),
      );
    }
  }
  const communeId = (nom: string) => {
    const id = communes.get(nom);
    if (id === undefined) throw new Error(`Seed: commune ${nom} is missing`);
    return id;
  };

  for (const relais of RELAIS) {
    await seeder.findOrCreate("relais", { code: { equals: relais.code } }, () => ({
      ...relais,
      actif: true,
    }));
  }

  for (const [index, lieu] of LIEUX_UTILES.entries()) {
    await seeder.findOrCreate("lieux-utiles", { nom: { equals: lieu.nom } }, () => ({
      ...lieu,
      commune: lieu.commune === null ? null : communeId(lieu.commune),
      actif: true,
      ordre: index + 1,
    }));
  }

  for (const [index, referent] of REFERENTS.entries()) {
    const doc = await seeder.findOrCreate(
      "referents",
      { email: { equals: referent.email } },
      () => ({
        ...referent.data,
        email: referent.email,
        password,
        commune: communeId(referent.commune),
        formeLe: "2026-11-02T12:00:00.000Z",
      }),
    );
    for (const [rang, produit] of produitIds.entries()) {
      await seeder.findOrCreate(
        "stocks",
        { and: [{ referent: { equals: doc.id } }, { produit: { equals: produit } }] },
        () => ({
          referent: doc.id,
          produit,
          quantite: index === 1 && rang === 0 ? 2 : 10 + ((index + rang) % 4) * 10,
        }),
      );
    }
  }
}
