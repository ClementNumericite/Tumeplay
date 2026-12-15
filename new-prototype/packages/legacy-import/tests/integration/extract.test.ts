import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { extractSnapshot } from "../../src/extract/extract";
import { quoteIdent } from "../../src/sql";
import { legacySnapshotSchema, type LegacySnapshot } from "../../src/snapshot";
import type { ExtractionReport } from "../../src/extract/extract";
import { databaseAvailable, fixture, TEST_DATABASE_URI, uniqueName } from "./database";

const available = await databaseAvailable("integration:legacy-import extract");

describe.skipIf(!available)("extractSnapshot on invented legacy rows", () => {
  const schema = uniqueName("legacy_extract");
  const client = new pg.Client({ connectionString: TEST_DATABASE_URI });
  let snapshot: LegacySnapshot;
  let report: ExtractionReport;

  beforeAll(async () => {
    await client.connect();
    await client.query(`create schema ${quoteIdent(schema)}`);
    await client.query(`set search_path to ${quoteIdent(schema)}`);
    await client.query(fixture("legacy-schema.sql"));
    await client.query(fixture("legacy-sample.sql"));
    ({ snapshot, report } = await extractSnapshot(client));
  });

  afterAll(async () => {
    await client.query(`drop schema if exists ${quoteIdent(schema)} cascade`);
    await client.end();
  });

  it("produces a snapshot that satisfies the schema and is deterministic", async () => {
    expect(legacySnapshotSchema.safeParse(snapshot).success).toBe(true);
    const again = await extractSnapshot(client);
    expect(JSON.stringify(again.snapshot)).toBe(JSON.stringify(snapshot));
  });

  it("reads the points settings", () => {
    expect(snapshot.parametres).toEqual({
      pointsBonneReponse: 100,
      pointsMauvaiseReponse: 25,
      pointsReponseNeutre: 30,
    });
  });

  it("keeps the published themes of the zone in home order", () => {
    expect(
      snapshot.themes.map((theme) => [theme.legacyId, theme.slug, theme.ordre, theme.quizActif]),
    ).toEqual([
      [10, "decouvre-ton-corps", 0, true],
      [12, "explore-ta-sexualite", 1, true],
      [11, "les-premieres-fois", 2, true],
      [13, "sos-a-qui-tadresser", 3, false],
    ]);
    expect(snapshot.themes[0]?.image).toEqual({
      legacyId: 1000,
      url: "/uploads/theme_abc.png",
      nom: "theme.png",
      alt: "Un corps",
      mime: "image/png",
      largeur: 800,
      hauteur: 600,
    });
    expect(snapshot.themes[0]?.audio).toMatchObject({
      legacyId: 1001,
      alt: null,
      mime: "audio/mpeg",
    });
  });

  it("keeps published contenus of kept themes as plain text", () => {
    expect(snapshot.contenus.map((contenu) => contenu.legacyId)).toEqual([
      100, 101, 104, 105, 108, 110,
    ]);
    const [clitoris, regles] = snapshot.contenus;
    expect(clitoris).toMatchObject({
      titre: "Le clitoris",
      texte: "Le clitoris sert au plaisir.\n\nVoir ce site (https://exemple.org/clito).",
      lienExterne: "https://exemple.org/clitoris",
      ordre: 0,
    });
    expect(clitoris?.image?.legacyId).toBe(1002);
    expect(regles).toMatchObject({
      texte: "Les règles :\n• durent 3 à 7 jours\n• c'est normal",
      lienExterne: null,
      ordre: 1,
    });
    expect(snapshot.contenus.find((contenu) => contenu.legacyId === 105)?.texte).toBe(
      "Urgences\nAppelle le 15",
    );
    expect(snapshot.contenus.find((contenu) => contenu.legacyId === 108)?.ordre).toBe(2);
    const long = snapshot.contenus.find((contenu) => contenu.legacyId === 110);
    expect(long?.ordre).toBe(0);
    expect(long?.texte).toHaveLength("Un texte très long. ".length * 3000 - 1 + "\n\nFin.".length);
    expect(long?.texte.endsWith("long.\n\nFin.")).toBe(true);
  });

  it("maps questions and skips unusable ones with a reason", () => {
    expect(
      snapshot.questions.map((question) => [
        question.legacyId,
        question.type,
        question.bonneReponse,
      ]),
    ).toEqual([
      [200, "oui_non", "oui"],
      [201, "choix", null],
      [202, "choix", null],
      [204, "choix", null],
      [208, "oui_non", "non"],
      [209, "oui_non", "non"],
    ]);
    const byId = new Map(snapshot.questions.map((question) => [question.legacyId, question]));
    expect(byId.get(200)).toMatchObject({
      contenuLieLegacyId: 100,
      audioQuestion: { legacyId: 1004 },
      audioReponse: { legacyId: 1005 },
      image: null,
    });
    expect(byId.get(201)?.reponses).toEqual([
      { libelle: "Vrai", correcte: false, neutre: false },
      { libelle: "Faux", correcte: true, neutre: false },
      { libelle: "Je ne sais pas", correcte: false, neutre: true },
    ]);
    expect(byId.get(201)?.contenuLieLegacyId).toBeNull();
    expect(byId.get(202)?.reponses.map((reponse) => reponse.neutre)).toEqual([true, false, false]);
    expect(byId.get(202)?.explication).toBe("Ça dépend.");
    expect(byId.get(204)).toMatchObject({ contenuLieLegacyId: 108, explication: "" });
    expect(byId.get(204)?.reponses).toHaveLength(2);
    expect(byId.get(209)?.contenuLieLegacyId).toBeNull();
    expect(report.skipped).toEqual([
      { entity: "contenu", legacyId: 103, message: "empty text after normalisation" },
      { entity: "question", legacyId: 203, message: "no usable right_answer (null)" },
      { entity: "question", legacyId: 207, message: "no responses component" },
    ]);
    expect(report.warnings).toEqual(
      expect.arrayContaining([
        {
          entity: "contenu",
          legacyId: 101,
          message: 'invalid external_link dropped: "www.exemple.org"',
        },
        { entity: "question", legacyId: 201, message: "related content 102 not in the snapshot" },
        {
          entity: "question",
          legacyId: 204,
          message: "related content 107 (other zone) remapped to 108 by title",
        },
        { entity: "question", legacyId: 204, message: "empty explanation" },
        { entity: "box", legacyId: 45, message: "no theme matches Box mystère" },
        {
          entity: "question",
          legacyId: 209,
          message: "1 unusable responses component(s) ignored",
        },
        { entity: "question", legacyId: 209, message: "related content 9999 not in the snapshot" },
      ]),
    );
  });

  it("merges the language versions of the zone's available boxes and appends sur-mesure", () => {
    expect(snapshot.boxes).toEqual([
      {
        legacyIds: [45],
        titre: "Box mystère",
        slug: "box-mystere",
        description: null,
        type: "thematique",
        themeLegacyId: null,
        languesLivret: [],
        nbProduitsAuChoix: null,
        maxParProduit: null,
        contenu: [{ produitLegacyId: 300, quantite: 1, langue: null }],
        image: null,
        ordre: 0,
      },
      {
        legacyIds: [40, 41],
        titre: "Découvre ton corps",
        slug: "decouvre-ton-corps",
        description: "Pour toi !",
        type: "thematique",
        themeLegacyId: 10,
        languesLivret: ["fr", "nenge"],
        nbProduitsAuChoix: null,
        maxParProduit: null,
        contenu: [
          { produitLegacyId: 300, quantite: 3, langue: null },
          { produitLegacyId: 301, quantite: 1, langue: "fr" },
          { produitLegacyId: 304, quantite: 1, langue: "fr" },
          { produitLegacyId: 302, quantite: 1, langue: "nenge" },
          { produitLegacyId: 304, quantite: 2, langue: "nenge" },
        ],
        image: expect.objectContaining({ legacyId: 1006 }),
        ordre: 1,
      },
      {
        legacyIds: [5],
        titre: "Box sur mesure",
        slug: "sur-mesure",
        description: "Compose ta box avec 4 articles.",
        type: "sur_mesure",
        themeLegacyId: null,
        languesLivret: [],
        nbProduitsAuChoix: 4,
        maxParProduit: 2,
        contenu: [],
        image: expect.objectContaining({ legacyId: 1007 }),
        ordre: 2,
      },
    ]);
  });

  it("keeps only the products of kept boxes and flags the sur-mesure ones", () => {
    expect(
      snapshot.produits.map((produit) => [produit.legacyId, produit.disponibleSurMesure]),
    ).toEqual([
      [300, false],
      [301, false],
      [302, false],
      [303, true],
      [304, true],
    ]);
    expect(snapshot.produits[0]).toMatchObject({
      nom: "Préservatifs",
      description: "Taille standard",
    });
    expect(snapshot.produits[2]?.description).toBeNull();
  });

  it("reports counts and privacy-lint findings", () => {
    expect(report.counts).toEqual({
      themes: 4,
      contenus: 6,
      questions: 6,
      produits: 5,
      boxes: 3,
      media: 8,
    });
    expect(report.privacy).toEqual([
      { kind: "email", value: "ecoute@exemple.org", location: "contenu 104 texte" },
      { kind: "phone", value: "06 94 00 00 00", location: "contenu 104 texte" },
    ]);
  });

  it("fails naming the table when a required table is empty", async () => {
    await client.query("begin");
    try {
      await client.query('delete from "responses"');
      await client.query('delete from "settings"');
      await expect(extractSnapshot(client)).rejects.toThrow(/responses, settings/);
    } finally {
      await client.query("rollback");
    }
  });

  it("fails on an unknown zone", async () => {
    await expect(extractSnapshot(client, { zone: "atlantide" })).rejects.toThrow(
      "Zone atlantide not found",
    );
  });
});
