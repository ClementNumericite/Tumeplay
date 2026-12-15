import { describe, expect, it } from "vitest";
import {
  isDontKnowAnswer,
  mapQuestionAnswers,
  type LegacyResponses,
} from "../../src/extract/questions";

function responses(overrides: Partial<LegacyResponses>): LegacyResponses {
  return {
    responseA: "Oui",
    responseB: "Non",
    responseC: "Je ne sais pas",
    neutralA: false,
    neutralB: false,
    neutralC: true,
    rightAnswer: "A",
    ...overrides,
  };
}

describe("isDontKnowAnswer", () => {
  it.each([
    "Je ne sais pas",
    " je ne sais pas. ",
    "JE NE SAIS PAS !",
    "Je sais pas",
    "Ne sais pas",
  ])("%j is a don't-know answer", (text) => expect(isDontKnowAnswer(text)).toBe(true));

  it.each(["Je sais", "Non", "Je ne sais pas trop"])("%j is not", (text) =>
    expect(isDontKnowAnswer(text)).toBe(false),
  );
});

describe("mapQuestionAnswers", () => {
  it("maps Oui / Non / Je ne sais pas to oui_non", () => {
    expect(mapQuestionAnswers([responses({ rightAnswer: "B" })])).toEqual({
      ok: true,
      type: "oui_non",
      bonneReponse: "non",
      reponses: [],
      warnings: [],
    });
  });

  it("accepts Oui / Non without don't-know, any order, odd spacing and case", () => {
    const mapped = mapQuestionAnswers([
      responses({
        responseA: " NON ",
        responseB: "oui",
        responseC: null,
        neutralC: null,
        rightAnswer: "b",
      }),
    ]);
    expect(mapped).toMatchObject({ ok: true, type: "oui_non", bonneReponse: "oui" });
  });

  it("warns when Oui or Non carries a neutral flag", () => {
    const mapped = mapQuestionAnswers([responses({ neutralA: true })]);
    expect(mapped).toMatchObject({
      ok: true,
      type: "oui_non",
      warnings: ["neutral flag on Oui/Non ignored"],
    });
  });

  it("maps Vrai / Faux to choix with the neutral don't-know answer", () => {
    expect(
      mapQuestionAnswers([responses({ responseA: "Vrai", responseB: "Faux", rightAnswer: "A" })]),
    ).toEqual({
      ok: true,
      type: "choix",
      bonneReponse: null,
      reponses: [
        { libelle: "Vrai", correcte: true, neutre: false },
        { libelle: "Faux", correcte: false, neutre: false },
        { libelle: "Je ne sais pas", correcte: false, neutre: true },
      ],
      warnings: [],
    });
  });

  it("marks a don't-know answer neutral even without the flag", () => {
    const mapped = mapQuestionAnswers([
      responses({
        responseA: "Un mythe",
        responseB: "Une réalité",
        neutralC: false,
        rightAnswer: "B",
      }),
    ]);
    expect(mapped.ok && mapped.reponses[2]).toEqual({
      libelle: "Je ne sais pas",
      correcte: false,
      neutre: true,
    });
  });

  it("keeps neutral flags on other wrong answers", () => {
    const mapped = mapQuestionAnswers([
      responses({
        responseA: "Dimanche 9h",
        responseB: "Samedi 19h",
        responseC: "Jamais",
        neutralA: true,
        neutralC: false,
        rightAnswer: "B",
      }),
    ]);
    expect(mapped.ok && mapped.reponses.map((reponse) => reponse.neutre)).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("never makes the right answer neutral and reports the conflict", () => {
    const mapped = mapQuestionAnswers([
      responses({
        responseA: "10",
        responseB: "20",
        responseC: "30",
        neutralC: true,
        rightAnswer: "C",
      }),
    ]);
    expect(mapped).toMatchObject({
      ok: true,
      type: "choix",
      reponses: [
        { libelle: "10", correcte: false, neutre: false },
        { libelle: "20", correcte: false, neutre: false },
        { libelle: "30", correcte: true, neutre: false },
      ],
      warnings: ["right answer C is also flagged neutral"],
    });
  });

  it("treats Oui / Non with a third real answer as choix", () => {
    const mapped = mapQuestionAnswers([
      responses({
        responseC: "Ça dépend des femmes",
        neutralA: true,
        neutralC: false,
        rightAnswer: "C",
      }),
    ]);
    expect(mapped).toMatchObject({ ok: true, type: "choix" });
  });

  it("treats a don't-know right answer on a yes/no question as choix", () => {
    const mapped = mapQuestionAnswers([responses({ rightAnswer: "C" })]);
    expect(mapped).toMatchObject({ ok: true, type: "choix" });
  });

  it("drops empty answers and keeps A, B, C order", () => {
    const mapped = mapQuestionAnswers([
      responses({
        responseA: "  ",
        responseB: "Un muscle",
        responseC: "Une membrane",
        neutralC: false,
        rightAnswer: "C",
      }),
    ]);
    expect(mapped.ok && mapped.reponses.map((reponse) => reponse.libelle)).toEqual([
      "Un muscle",
      "Une membrane",
    ]);
  });

  it("normalises answer whitespace and entities", () => {
    const mapped = mapQuestionAnswers([
      responses({ responseA: "Un  test&nbsp;rapide", responseB: "Rien", rightAnswer: "A" }),
    ]);
    expect(mapped.ok && mapped.reponses[0]?.libelle).toBe("Un test rapide");
  });

  it("warns about duplicate answers", () => {
    const mapped = mapQuestionAnswers([
      responses({ responseA: "Peut-être", responseB: "peut être", rightAnswer: "A" }),
    ]);
    expect(mapped.ok && mapped.warnings).toContain("duplicate answers");
  });

  it.each([
    [[], "no responses component"],
    [
      [responses({}), responses({ rightAnswer: "B" })],
      "2 usable responses components, expected one",
    ],
    [
      [responses({ rightAnswer: null }), responses({ rightAnswer: "D" })],
      'no usable right_answer (null); no usable right_answer ("D")',
    ],
    [[responses({ rightAnswer: null })], "no usable right_answer (null)"],
    [[responses({ rightAnswer: "D" })], 'no usable right_answer ("D")'],
    [[responses({ rightAnswer: "" })], 'no usable right_answer ("")'],
    [[responses({ responseB: "", rightAnswer: "B" })], "right_answer B points to an empty answer"],
    [[responses({ responseB: null, responseC: null })], "fewer than two non-empty answers"],
  ])("skips unusable components (%#)", (components, reason) => {
    expect(mapQuestionAnswers(components)).toEqual({ ok: false, reason });
  });

  it("uses the only usable component when others are broken", () => {
    const result = mapQuestionAnswers([
      responses({ rightAnswer: null }),
      responses({ rightAnswer: " b " }),
    ]);
    expect(result).toMatchObject({
      ok: true,
      type: "oui_non",
      bonneReponse: "non",
      warnings: ["1 unusable responses component(s) ignored"],
    });
  });

  it("trims stray whitespace and accepts a lower-case right_answer", () => {
    expect(
      mapQuestionAnswers([
        responses({
          responseA: "  4 à 7\u00a0cm ",
          responseB: "\t8-12  cm",
          responseC: "  ",
          neutralC: true,
          rightAnswer: "a\n",
        }),
      ]),
    ).toEqual({
      ok: true,
      type: "choix",
      bonneReponse: null,
      reponses: [
        { libelle: "4 à 7 cm", correcte: true, neutre: false },
        { libelle: "8-12 cm", correcte: false, neutre: false },
      ],
      warnings: [],
    });
  });
});
