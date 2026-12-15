import { describe, expect, it } from "vitest";
import {
  buildSurMesureBox,
  mergeBoxItems,
  mergeThematicBoxes,
  parseBoxTitle,
  type LegacyBox,
} from "../../src/extract/boxes";
import type { MediaRef } from "../../src/snapshot";

const image: MediaRef = {
  legacyId: 9,
  url: "/uploads/box.png",
  nom: "box.png",
  alt: null,
  mime: "image/png",
  largeur: 10,
  hauteur: 10,
};

function box(overrides: Partial<LegacyBox> & Pick<LegacyBox, "legacyId" | "title">): LegacyBox {
  return { description: null, number: null, image: null, items: [], ...overrides };
}

describe("parseBoxTitle", () => {
  it.each([
    ["La box : Découvre ton corps (version française)", "Découvre ton corps", "fr"],
    ["La box : Découvre ton corps (version nenge)", "Découvre ton corps", "nenge"],
    ["la BOX: Les premières fois ( version francaise )", "Les premières fois", "fr"],
    ["  La box :   Explore  ta sexualité (version Nengee) ", "Explore ta sexualité", "nenge"],
  ])("%j", (title, famille, langue) => {
    expect(parseBoxTitle(title)).toEqual({ famille, langue });
  });

  it.each(["Découvre ton corps", "La box : Test (version anglaise)", "Box (version française)"])(
    "keeps %j as its own family",
    (title) => {
      expect(parseBoxTitle(title)).toEqual({ famille: title, langue: null });
    },
  );
});

describe("mergeBoxItems", () => {
  it("gives shared pairs no language and single-version pairs their language", () => {
    expect(
      mergeBoxItems([
        {
          langue: "fr",
          items: [
            { produitLegacyId: 1, quantite: 3 },
            { produitLegacyId: 2, quantite: 1 },
          ],
        },
        {
          langue: "nenge",
          items: [
            { produitLegacyId: 3, quantite: 1 },
            { produitLegacyId: 1, quantite: 3 },
          ],
        },
      ]),
    ).toEqual([
      { produitLegacyId: 1, quantite: 3, langue: null },
      { produitLegacyId: 2, quantite: 1, langue: "fr" },
      { produitLegacyId: 3, quantite: 1, langue: "nenge" },
    ]);
  });

  it("gives a pair the language of the versions holding it when a language is repeated", () => {
    expect(
      mergeBoxItems([
        { langue: "fr", items: [{ produitLegacyId: 1, quantite: 1 }] },
        { langue: "fr", items: [{ produitLegacyId: 2, quantite: 1 }] },
        { langue: "nenge", items: [{ produitLegacyId: 1, quantite: 1 }] },
      ]),
    ).toEqual([
      { produitLegacyId: 1, quantite: 1, langue: null },
      { produitLegacyId: 2, quantite: 1, langue: "fr" },
    ]);
  });

  it("keeps both rows when a product has different quantities per version", () => {
    expect(
      mergeBoxItems([
        { langue: "fr", items: [{ produitLegacyId: 1, quantite: 2 }] },
        { langue: "nenge", items: [{ produitLegacyId: 1, quantite: 3 }] },
      ]),
    ).toEqual([
      { produitLegacyId: 1, quantite: 2, langue: "fr" },
      { produitLegacyId: 1, quantite: 3, langue: "nenge" },
    ]);
  });

  it("sums a product listed twice in the same version", () => {
    expect(
      mergeBoxItems([
        {
          langue: "fr",
          items: [
            { produitLegacyId: 1, quantite: 2 },
            { produitLegacyId: 1, quantite: 1 },
          ],
        },
      ]),
    ).toEqual([{ produitLegacyId: 1, quantite: 3, langue: null }]);
  });

  it("returns nothing for empty versions", () => {
    expect(mergeBoxItems([])).toEqual([]);
    expect(mergeBoxItems([{ langue: "fr", items: [] }])).toEqual([]);
  });
});

describe("mergeThematicBoxes", () => {
  const themes = [
    { legacyId: 74, titre: "Découvre ton corps" },
    { legacyId: 78, titre: "Explore ta sexualité " },
  ];

  it("merges language versions into families ordered by legacy display number", () => {
    const merged = mergeThematicBoxes(
      [
        box({
          legacyId: 46,
          title: "La box : Découvre ton corps (version nenge)",
          description: "Nenge",
          number: 6,
          items: [
            { produitLegacyId: 1, quantite: 1 },
            { produitLegacyId: 3, quantite: 1 },
          ],
        }),
        box({
          legacyId: 44,
          title: "La box : Découvre ton corps (version française)",
          description: "  Français\r\n",
          number: 5,
          image,
          items: [
            { produitLegacyId: 1, quantite: 1 },
            { produitLegacyId: 2, quantite: 1 },
          ],
        }),
        box({
          legacyId: 51,
          title: "La box : Explore ta sexualité (version française)",
          number: 2,
        }),
        box({ legacyId: 60, title: "Box spéciale", number: null }),
      ],
      themes,
    );
    expect(merged).toEqual([
      {
        legacyIds: [51],
        titre: "Explore ta sexualité",
        slug: "explore-ta-sexualite",
        description: null,
        type: "thematique",
        themeLegacyId: 78,
        languesLivret: ["fr"],
        nbProduitsAuChoix: null,
        maxParProduit: null,
        contenu: [],
        image: null,
        ordre: 0,
      },
      {
        legacyIds: [44, 46],
        titre: "Découvre ton corps",
        slug: "decouvre-ton-corps",
        description: "Français",
        type: "thematique",
        themeLegacyId: 74,
        languesLivret: ["fr", "nenge"],
        nbProduitsAuChoix: null,
        maxParProduit: null,
        contenu: [
          { produitLegacyId: 1, quantite: 1, langue: null },
          { produitLegacyId: 2, quantite: 1, langue: "fr" },
          { produitLegacyId: 3, quantite: 1, langue: "nenge" },
        ],
        image,
        ordre: 1,
      },
      {
        legacyIds: [60],
        titre: "Box spéciale",
        slug: "box-speciale",
        description: null,
        type: "thematique",
        themeLegacyId: null,
        languesLivret: [],
        nbProduitsAuChoix: null,
        maxParProduit: null,
        contenu: [],
        image: null,
        ordre: 2,
      },
    ]);
  });

  it("keeps unmatched titles apart even when identical and makes slugs unique", () => {
    const merged = mergeThematicBoxes(
      [
        box({ legacyId: 2, title: "Découvre ton corps", number: 1 }),
        box({ legacyId: 3, title: "Découvre ton corps", number: 2 }),
        box({ legacyId: 4, title: "La box : Découvre ton corps (version nenge)", number: 3 }),
        box({ legacyId: 5, title: "!!!", number: 4 }),
      ],
      themes,
    );
    expect(merged.map((entry) => [entry.legacyIds, entry.slug, entry.languesLivret])).toEqual([
      [[2], "decouvre-ton-corps", []],
      [[3], "decouvre-ton-corps-3", []],
      [[4], "decouvre-ton-corps-4", ["nenge"]],
      [[5], "box-5", []],
    ]);
  });

  it("returns nothing for no boxes", () => {
    expect(mergeThematicBoxes([], themes)).toEqual([]);
  });
});

describe("buildSurMesureBox", () => {
  it("builds the sur-mesure box with its fixed rules", () => {
    expect(
      buildSurMesureBox(
        [{ legacyId: 4, title: " Box  sur mesure ", description: "Compose ta box", image }],
        3,
      ),
    ).toEqual({
      legacyIds: [4],
      titre: "Box sur mesure",
      slug: "sur-mesure",
      description: "Compose ta box",
      type: "sur_mesure",
      themeLegacyId: null,
      languesLivret: [],
      nbProduitsAuChoix: 4,
      maxParProduit: 2,
      contenu: [],
      image,
      ordre: 3,
    });
  });

  it("fails without a box", () => {
    expect(() => buildSurMesureBox([], 0)).toThrow("No published sur-mesure box");
  });
});
