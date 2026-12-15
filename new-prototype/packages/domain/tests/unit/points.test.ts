import { describe, expect, test } from "vitest";

import { missingPoints, pointsForAnswer, type PointsSettings } from "../../src";

const SETTINGS: PointsSettings = {
  pointsBonneReponse: 100,
  pointsMauvaiseReponse: 25,
  pointsReponseNeutre: 30,
};

describe("pointsForAnswer", () => {
  test.each([
    ["correcte", 100],
    ["incorrecte", 25],
    ["neutre", 30],
  ] as const)("gives a %s answer its own setting (%i)", (outcome, points) => {
    expect(pointsForAnswer(outcome, SETTINGS)).toBe(points);
  });

  test("accepts zero", () => {
    expect(pointsForAnswer("incorrecte", { ...SETTINGS, pointsMauvaiseReponse: 0 })).toBe(0);
  });

  test.each([-1, -100, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    "gives 0 for the invalid setting %s",
    (invalid) => {
      expect(pointsForAnswer("correcte", { ...SETTINGS, pointsBonneReponse: invalid })).toBe(0);
      expect(pointsForAnswer("incorrecte", { ...SETTINGS, pointsMauvaiseReponse: invalid })).toBe(
        0,
      );
      expect(pointsForAnswer("neutre", { ...SETTINGS, pointsReponseNeutre: invalid })).toBe(0);
    },
  );

  test("only invalidates the setting that is broken", () => {
    const broken = { ...SETTINGS, pointsReponseNeutre: -5 };

    expect(pointsForAnswer("correcte", broken)).toBe(100);
    expect(pointsForAnswer("neutre", broken)).toBe(0);
  });

  test("gives 0 for a value that is not a number or an unknown outcome", () => {
    const stringly = { ...SETTINGS, pointsBonneReponse: "100" as unknown as number };

    expect(pointsForAnswer("correcte", stringly)).toBe(0);
    expect(pointsForAnswer("toString" as "correcte", SETTINGS)).toBe(0);
  });
});

describe("missingPoints", () => {
  test.each([
    [0, 1000, 1000],
    [900, 1000, 100],
    [999, 1000, 1],
    [1000, 1000, 0],
    [1500, 1000, 0],
    [0, 0, 0],
  ])("with %i points and a threshold of %i, %i are missing", (solde, seuil, missing) => {
    expect(missingPoints(solde, seuil)).toBe(missing);
  });

  test("is never negative nor NaN", () => {
    expect(missingPoints(Number.NaN, 1000)).toBe(0);
    expect(missingPoints(0, Number.NaN)).toBe(0);
    expect(missingPoints(10, -5)).toBe(0);
  });
});
