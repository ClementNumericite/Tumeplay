import type { AnswerOutcome } from "./points";

export type AnswerKey = "oui" | "non" | "ne_sait_pas" | `choix:${number}`;

export type AnswerOption = { cle: AnswerKey; libelle: string };

/** Shaped like a stored `questions` document, whose unused fields are null or absent. */
export type QuizQuestion = {
  type: "oui_non" | "choix";
  bonneReponse?: "oui" | "non" | null;
  reponses?: readonly { libelle: string; correcte?: boolean | null }[] | null;
};

export type EvaluableQuestion =
  | { type: "oui_non"; bonneReponse: "oui" | "non" }
  | {
      type: "choix";
      reponses: readonly { correcte?: boolean | null; neutre?: boolean | null }[];
    };

export type AnswerEvaluation = { outcome: AnswerOutcome; bonneReponse: AnswerKey };

const OUI_NON_OPTIONS: readonly AnswerOption[] = [
  { cle: "oui", libelle: "Oui" },
  { cle: "non", libelle: "Non" },
  { cle: "ne_sait_pas", libelle: "Je ne sais pas" },
];

const CHOIX_KEY = /^choix:(0|[1-9]\d{0,5})$/;

/** `random()` returns a float in `[0, 1)`, like `Math.random`; the result is in drawing order. */
export function drawQuestions<T>(pool: readonly T[], count: number, random: () => number): T[] {
  const remaining = [...pool];
  const drawn: T[] = [];
  while (drawn.length < count && remaining.length > 0) {
    const index = Math.min(
      Math.max(Math.floor(random() * remaining.length), 0),
      remaining.length - 1,
    );
    drawn.push(...remaining.splice(index, 1));
  }
  return drawn;
}

export function answerOptions(question: QuizQuestion): AnswerOption[] {
  if (question.type === "oui_non") return [...OUI_NON_OPTIONS];
  return (question.reponses ?? []).map(({ libelle }, index) => ({
    cle: `choix:${index}`,
    libelle,
  }));
}

/** `null` when the question defines no right answer. */
export function rightAnswer(question: QuizQuestion): AnswerOption | null {
  const options = answerOptions(question);
  if (question.type === "oui_non") {
    return options.find(({ cle }) => cle === question.bonneReponse) ?? null;
  }
  const index = (question.reponses ?? []).findIndex(({ correcte }) => correcte === true);
  return options[index] ?? null;
}

/** `null` when `cle` is not an answer of that question, or the question has no right answer. */
export function evaluateAnswer(question: EvaluableQuestion, cle: string): AnswerEvaluation | null {
  if (question.type === "oui_non") {
    const { bonneReponse } = question;
    if (bonneReponse !== "oui" && bonneReponse !== "non") return null;
    if (cle === "ne_sait_pas") return { outcome: "neutre", bonneReponse };
    if (cle !== "oui" && cle !== "non") return null;
    return { outcome: cle === bonneReponse ? "correcte" : "incorrecte", bonneReponse };
  }
  const right = question.reponses.findIndex(({ correcte }) => correcte === true);
  const index = Number(CHOIX_KEY.exec(cle)?.[1] ?? Number.NaN);
  const reponse = question.reponses[index];
  if (right === -1 || reponse === undefined) return null;
  const outcome =
    reponse.correcte === true ? "correcte" : reponse.neutre === true ? "neutre" : "incorrecte";
  return { outcome, bonneReponse: `choix:${right}` };
}
