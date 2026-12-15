import { describe, expect, test } from "vitest";

import { boxLinesFor, validateSurMesureSelection, type BoxLine } from "../../src";

const CONTENU: BoxLine[] = [
  { produitId: 1, quantite: 2, langue: null },
  { produitId: 10, quantite: 1, langue: "fr" },
  { produitId: 2, quantite: 1, langue: null },
  { produitId: 11, quantite: 1, langue: "nenge" },
];

describe("boxLinesFor", () => {
  test("keeps the common rows and the French rows, in order", () => {
    expect(boxLinesFor(CONTENU, "fr")).toEqual([
      { produitId: 1, quantite: 2 },
      { produitId: 10, quantite: 1 },
      { produitId: 2, quantite: 1 },
    ]);
  });

  test("keeps the common rows and the Nenge rows", () => {
    expect(boxLinesFor(CONTENU, "nenge")).toEqual([
      { produitId: 1, quantite: 2 },
      { produitId: 2, quantite: 1 },
      { produitId: 11, quantite: 1 },
    ]);
  });

  test("keeps only the common rows without a language", () => {
    expect(boxLinesFor(CONTENU, null)).toEqual([
      { produitId: 1, quantite: 2 },
      { produitId: 2, quantite: 1 },
    ]);
  });

  test("returns every row of a box without language-specific rows", () => {
    const common: BoxLine[] = [
      { produitId: 3, quantite: 1, langue: null },
      { produitId: 4, quantite: 5, langue: null },
    ];

    for (const langue of ["fr", "nenge", null] as const) {
      expect(boxLinesFor(common, langue)).toEqual([
        { produitId: 3, quantite: 1 },
        { produitId: 4, quantite: 5 },
      ]);
    }
  });

  test("returns nothing for an empty box", () => {
    expect(boxLinesFor([], "fr")).toEqual([]);
  });
});

describe("validateSurMesureSelection", () => {
  const RULES = { nbProduitsAuChoix: 4, maxParProduit: 2, produitsDisponibles: [1, 2, 3, 4, 5] };
  const EXACT = { ok: false, message: "Choisis exactement 4 articles." };
  const MAX = { ok: false, message: "Tu peux prendre au maximum 2 fois le même article." };
  const UNAVAILABLE = { ok: false, message: "Cet article n'est plus disponible." };

  test.each([
    [
      [
        { produitId: 1, quantite: 1 },
        { produitId: 2, quantite: 1 },
        { produitId: 3, quantite: 1 },
        { produitId: 4, quantite: 1 },
      ],
    ],
    [
      [
        { produitId: 1, quantite: 2 },
        { produitId: 2, quantite: 2 },
      ],
    ],
    [
      [
        { produitId: 5, quantite: 2 },
        { produitId: 3, quantite: 1 },
        { produitId: 1, quantite: 1 },
      ],
    ],
  ])("accepts %j", (selection) => {
    expect(validateSurMesureSelection(selection, RULES)).toEqual({ ok: true });
  });

  test.each([
    [[]],
    [[{ produitId: 1, quantite: 2 }]],
    [
      [
        { produitId: 1, quantite: 1 },
        { produitId: 2, quantite: 1 },
        { produitId: 3, quantite: 1 },
      ],
    ],
    [
      [
        { produitId: 1, quantite: 2 },
        { produitId: 2, quantite: 2 },
        { produitId: 3, quantite: 1 },
      ],
    ],
  ])("asks for exactly 4 articles with %j", (selection) => {
    expect(validateSurMesureSelection(selection, RULES)).toEqual(EXACT);
  });

  test.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuses a quantity of %s",
    (quantite) => {
      expect(
        validateSurMesureSelection(
          [
            { produitId: 1, quantite },
            { produitId: 2, quantite: 2 },
            { produitId: 3, quantite: 2 },
          ],
          RULES,
        ),
      ).toEqual(EXACT);
    },
  );

  test("refuses a product split over two lines", () => {
    expect(
      validateSurMesureSelection(
        [
          { produitId: 1, quantite: 2 },
          { produitId: 1, quantite: 1 },
          { produitId: 2, quantite: 1 },
        ],
        RULES,
      ),
    ).toEqual(EXACT);
  });

  test("refuses more than the maximum of one product", () => {
    expect(
      validateSurMesureSelection(
        [
          { produitId: 1, quantite: 3 },
          { produitId: 2, quantite: 1 },
        ],
        RULES,
      ),
    ).toEqual(MAX);
    expect(validateSurMesureSelection([{ produitId: 1, quantite: 4 }], RULES)).toEqual(MAX);
  });

  test.each([99, 0, -1, 1.5, Number.NaN])("refuses the unavailable product %s", (produitId) => {
    expect(
      validateSurMesureSelection(
        [
          { produitId, quantite: 2 },
          { produitId: 2, quantite: 2 },
        ],
        RULES,
      ),
    ).toEqual(UNAVAILABLE);
  });

  test("checks availability before the counts", () => {
    expect(validateSurMesureSelection([{ produitId: 99, quantite: 3 }], RULES)).toEqual(
      UNAVAILABLE,
    );
  });

  test("uses the configured numbers in its messages", () => {
    const rules = { nbProduitsAuChoix: 6, maxParProduit: 3, produitsDisponibles: [1, 2] };

    expect(validateSurMesureSelection([{ produitId: 1, quantite: 3 }], rules)).toEqual({
      ok: false,
      message: "Choisis exactement 6 articles.",
    });
    expect(validateSurMesureSelection([{ produitId: 1, quantite: 4 }], rules)).toEqual({
      ok: false,
      message: "Tu peux prendre au maximum 3 fois le même article.",
    });
    expect(
      validateSurMesureSelection([], {
        nbProduitsAuChoix: 1,
        maxParProduit: 1,
        produitsDisponibles: [1],
      }),
    ).toEqual({ ok: false, message: "Choisis exactement 1 article." });
  });
});
