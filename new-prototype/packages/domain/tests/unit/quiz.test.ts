import { describe, expect, test } from "vitest";

import {
  answerOptions,
  drawQuestions,
  evaluateAnswer,
  rightAnswer,
  type EvaluableQuestion,
  type QuizQuestion,
} from "../../src";

function randomFrom(values: number[]): () => number {
  let call = 0;
  return () => values[call++ % values.length] ?? 0;
}

const POOL = ["q1", "q2", "q3", "q4", "q5"] as const;

describe("drawQuestions", () => {
  test("draws without replacement, in drawing order, from what is left", () => {
    // 0.5 × 5 → q3; 0 × 4 → q1; 0.99 × 3 → q5.
    expect(drawQuestions(POOL, 3, randomFrom([0.5, 0, 0.99]))).toEqual(["q3", "q1", "q5"]);
  });

  test("is deterministic for a given random source", () => {
    const first = drawQuestions(POOL, 4, randomFrom([0.3, 0.7, 0.1, 0.9]));
    const second = drawQuestions(POOL, 4, randomFrom([0.3, 0.7, 0.1, 0.9]));

    expect(first).toEqual(second);
  });

  test("returns the whole pool when it is smaller than the count", () => {
    const drawn = drawQuestions(POOL, 10, () => 0);

    expect(drawn).toEqual(["q1", "q2", "q3", "q4", "q5"]);
  });

  test("never draws the same entry twice", () => {
    const drawn = drawQuestions(POOL, 5, randomFrom([0.99, 0.99, 0.5, 0.2, 0.7]));

    expect(new Set(drawn).size).toBe(5);
    expect(drawn.toSorted()).toEqual([...POOL]);
  });

  test.each([0, -1, Number.NaN])("draws nothing for a count of %s", (count) => {
    expect(drawQuestions(POOL, count, () => 0.5)).toEqual([]);
  });

  test("draws nothing from an empty pool", () => {
    expect(drawQuestions([], 10, () => 0.5)).toEqual([]);
  });

  test.each([1, 1.5, -0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "stays inside the pool when the random source returns %s",
    (value) => {
      const drawn = drawQuestions(POOL, 5, () => value);

      expect(drawn.toSorted()).toEqual([...POOL]);
    },
  );

  test("does not mutate the pool", () => {
    const pool = [...POOL];
    drawQuestions(pool, 3, () => 0);

    expect(pool).toEqual([...POOL]);
  });

  test("is roughly uniform with Math.random", () => {
    const firsts = new Map<string, number>();
    for (let run = 0; run < 5000; run++) {
      const [first] = drawQuestions(POOL, 1, Math.random);
      if (first) firsts.set(first, (firsts.get(first) ?? 0) + 1);
    }

    for (const question of POOL) {
      expect(firsts.get(question)).toBeGreaterThan(800);
      expect(firsts.get(question)).toBeLessThan(1200);
    }
  });
});

describe("answerOptions", () => {
  test("offers Oui, Non and Je ne sais pas for a oui_non question", () => {
    expect(answerOptions({ type: "oui_non", bonneReponse: "oui" })).toEqual([
      { cle: "oui", libelle: "Oui" },
      { cle: "non", libelle: "Non" },
      { cle: "ne_sait_pas", libelle: "Je ne sais pas" },
    ]);
  });

  test("numbers the rows of a choix question", () => {
    expect(
      answerOptions({
        type: "choix",
        reponses: [
          { libelle: "Vrai", correcte: true },
          { libelle: "Faux", correcte: false },
          { libelle: "Je ne sais pas", correcte: null },
        ],
      }),
    ).toEqual([
      { cle: "choix:0", libelle: "Vrai" },
      { cle: "choix:1", libelle: "Faux" },
      { cle: "choix:2", libelle: "Je ne sais pas" },
    ]);
  });

  test("offers nothing for a choix question without rows", () => {
    expect(answerOptions({ type: "choix", reponses: null })).toEqual([]);
    expect(answerOptions({ type: "choix" })).toEqual([]);
  });

  test("returns a copy that callers may change", () => {
    const options = answerOptions({ type: "oui_non" });
    options.pop();

    expect(answerOptions({ type: "oui_non" })).toHaveLength(3);
  });
});

describe("rightAnswer", () => {
  test("gives the right option of a oui_non question", () => {
    expect(rightAnswer({ type: "oui_non", bonneReponse: "non" })).toEqual({
      cle: "non",
      libelle: "Non",
    });
  });

  test("gives the first correct row of a choix question", () => {
    const question: QuizQuestion = {
      type: "choix",
      reponses: [
        { libelle: "A", correcte: false },
        { libelle: "B", correcte: true },
        { libelle: "C", correcte: true },
      ],
    };

    expect(rightAnswer(question)).toEqual({ cle: "choix:1", libelle: "B" });
  });

  test("is null when no right answer is defined", () => {
    expect(rightAnswer({ type: "oui_non", bonneReponse: null })).toBeNull();
    expect(rightAnswer({ type: "oui_non" })).toBeNull();
    expect(rightAnswer({ type: "choix", reponses: [{ libelle: "A", correcte: null }] })).toBeNull();
    expect(rightAnswer({ type: "choix", reponses: null })).toBeNull();
  });
});

describe("evaluateAnswer", () => {
  describe("oui_non questions", () => {
    const ouiQuestion: EvaluableQuestion = { type: "oui_non", bonneReponse: "oui" };
    const nonQuestion: EvaluableQuestion = { type: "oui_non", bonneReponse: "non" };

    test.each([
      [ouiQuestion, "oui", "correcte", "oui"],
      [ouiQuestion, "non", "incorrecte", "oui"],
      [ouiQuestion, "ne_sait_pas", "neutre", "oui"],
      [nonQuestion, "non", "correcte", "non"],
      [nonQuestion, "oui", "incorrecte", "non"],
      [nonQuestion, "ne_sait_pas", "neutre", "non"],
    ] as const)("evaluates %j answered %s as %s", (question, cle, outcome, bonneReponse) => {
      expect(evaluateAnswer(question, cle)).toEqual({ outcome, bonneReponse });
    });

    test.each(["choix:0", "choix:1", "OUI", "Oui", " oui", "", "vrai", "constructor", "__proto__"])(
      "returns null for the key %j",
      (cle) => {
        expect(evaluateAnswer(ouiQuestion, cle)).toBeNull();
      },
    );

    test("returns null when the stored right answer is missing", () => {
      const broken = { type: "oui_non", bonneReponse: null } as unknown as EvaluableQuestion;

      expect(evaluateAnswer(broken, "oui")).toBeNull();
      expect(evaluateAnswer(broken, "ne_sait_pas")).toBeNull();
    });
  });

  describe("choix questions", () => {
    const vraiFaux: EvaluableQuestion = {
      type: "choix",
      reponses: [
        { correcte: false, neutre: false },
        { correcte: true, neutre: false },
        { correcte: false, neutre: true },
      ],
    };

    test.each([
      ["choix:0", "incorrecte"],
      ["choix:1", "correcte"],
      ["choix:2", "neutre"],
    ] as const)("evaluates %s as %s and names the right row", (cle, outcome) => {
      expect(evaluateAnswer(vraiFaux, cle)).toEqual({ outcome, bonneReponse: "choix:1" });
    });

    test("prefers correcte when a row is flagged both correct and neutral", () => {
      const question: EvaluableQuestion = {
        type: "choix",
        reponses: [
          { correcte: true, neutre: true },
          { correcte: false, neutre: false },
        ],
      };

      expect(evaluateAnswer(question, "choix:0")).toEqual({
        outcome: "correcte",
        bonneReponse: "choix:0",
      });
    });

    test("counts every correct row as correct and names the first one", () => {
      const question: EvaluableQuestion = {
        type: "choix",
        reponses: [
          { correcte: false, neutre: false },
          { correcte: true, neutre: false },
          { correcte: true, neutre: false },
        ],
      };

      expect(evaluateAnswer(question, "choix:2")).toEqual({
        outcome: "correcte",
        bonneReponse: "choix:1",
      });
    });

    test("treats null flags as false", () => {
      const question: EvaluableQuestion = {
        type: "choix",
        reponses: [{ correcte: null, neutre: null }, { correcte: true }],
      };

      expect(evaluateAnswer(question, "choix:0")).toEqual({
        outcome: "incorrecte",
        bonneReponse: "choix:1",
      });
    });

    test.each([
      "choix:3",
      "choix:-1",
      "choix:01",
      "choix:1.0",
      "choix:1e0",
      "choix: 1",
      "choix:1 ",
      "choix:",
      "choix:0x1",
      "choix:١",
      "choix:9999999999999999999999",
      "choix:NaN",
      "CHOIX:1",
      "1",
      "oui",
      "non",
      "ne_sait_pas",
      "",
    ])("returns null for the key %j", (cle) => {
      expect(evaluateAnswer(vraiFaux, cle)).toBeNull();
    });

    test("returns null when no row is correct", () => {
      const question: EvaluableQuestion = {
        type: "choix",
        reponses: [
          { correcte: false, neutre: false },
          { correcte: false, neutre: true },
        ],
      };

      expect(evaluateAnswer(question, "choix:0")).toBeNull();
      expect(evaluateAnswer(question, "choix:1")).toBeNull();
      expect(evaluateAnswer({ type: "choix", reponses: [] }, "choix:0")).toBeNull();
    });
  });
});
