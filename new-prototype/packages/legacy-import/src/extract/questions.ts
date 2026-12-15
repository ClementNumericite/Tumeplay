import type { SnapshotReponse } from "../snapshot";
import { comparisonKey } from "./slugify";
import { normalizeTitle } from "./text";

export interface LegacyResponses {
  responseA: string | null;
  responseB: string | null;
  responseC: string | null;
  neutralA: boolean | null;
  neutralB: boolean | null;
  neutralC: boolean | null;
  rightAnswer: string | null;
}

export type QuestionAnswersMapping =
  | {
      ok: true;
      type: "oui_non";
      bonneReponse: "oui" | "non";
      reponses: [];
      warnings: string[];
    }
  | {
      ok: true;
      type: "choix";
      bonneReponse: null;
      reponses: SnapshotReponse[];
      warnings: string[];
    }
  | { ok: false; reason: string };

const LETTERS = ["A", "B", "C"] as const;
const DONT_KNOW_KEYS = new Set(["jenesaispas", "jesaispas", "nesaispas"]);

export function isDontKnowAnswer(text: string): boolean {
  return DONT_KNOW_KEYS.has(comparisonKey(text));
}

export function mapQuestionAnswers(components: readonly LegacyResponses[]): QuestionAnswersMapping {
  if (components.length !== 1) {
    return { ok: false, reason: `expected one responses component, found ${components.length}` };
  }
  const [component] = components as [LegacyResponses];
  const answers = LETTERS.map((letter) => ({
    letter,
    libelle: normalizeTitle(component[`response${letter}`]),
    flaggedNeutral: component[`neutral${letter}`] === true,
  })).filter((answer) => answer.libelle !== "");

  const right = (component.rightAnswer ?? "").trim().toUpperCase();
  if (!LETTERS.some((letter) => letter === right)) {
    return {
      ok: false,
      reason: `no usable right_answer (${JSON.stringify(component.rightAnswer)})`,
    };
  }
  const rightAnswer = answers.find((answer) => answer.letter === right);
  if (rightAnswer === undefined) {
    return { ok: false, reason: `right_answer ${right} points to an empty answer` };
  }
  if (answers.length < 2) {
    return { ok: false, reason: "fewer than two non-empty answers" };
  }

  const warnings: string[] = [];
  const keys = answers.map((answer) => comparisonKey(answer.libelle));
  const yesNo = keys.filter((key) => key === "oui" || key === "non");
  const isYesNo =
    yesNo.length === 2 &&
    new Set(yesNo).size === 2 &&
    keys.every((key) => key === "oui" || key === "non" || DONT_KNOW_KEYS.has(key)) &&
    keys.length <= 3;
  const rightKey = comparisonKey(rightAnswer.libelle);
  if (isYesNo && (rightKey === "oui" || rightKey === "non")) {
    if (answers.some((answer) => answer.flaggedNeutral && !isDontKnowAnswer(answer.libelle))) {
      warnings.push("neutral flag on Oui/Non ignored");
    }
    return { ok: true, type: "oui_non", bonneReponse: rightKey, reponses: [], warnings };
  }

  const reponses = answers.map((answer) => {
    const correcte = answer.letter === right;
    const neutral = answer.flaggedNeutral || isDontKnowAnswer(answer.libelle);
    if (neutral && correcte) warnings.push(`right answer ${answer.letter} is also flagged neutral`);
    return { libelle: answer.libelle, correcte, neutre: neutral && !correcte };
  });
  if (new Set(keys).size !== keys.length) warnings.push("duplicate answers");
  return { ok: true, type: "choix", bonneReponse: null, reponses, warnings };
}
