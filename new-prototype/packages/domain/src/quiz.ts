export type AnswerKey = "oui" | "non" | "ne_sait_pas" | `choix:${number}`;

export type AnswerOption = { cle: AnswerKey; libelle: string };

/** Shaped like a stored `questions` document, whose unused fields are null or absent. */
export type QuizQuestion = {
  type: "oui_non" | "choix";
  bonneReponse?: "oui" | "non" | null;
  reponses?: readonly { libelle: string; correcte?: boolean | null }[] | null;
};

const OUI_NON_OPTIONS: readonly AnswerOption[] = [
  { cle: "oui", libelle: "Oui" },
  { cle: "non", libelle: "Non" },
  { cle: "ne_sait_pas", libelle: "Je ne sais pas" },
];

/** `random()` returns a float in `[0, 1)`, like `Math.random`; the result is in drawing order. */
export function drawQuestions<T>(pool: readonly T[], count: number, random: () => number): T[] {
  const remaining = [...pool];
  const drawn: T[] = [];
  while (drawn.length < count && remaining.length > 0) {
    const index = Math.min(Math.floor(random() * remaining.length), remaining.length - 1);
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

export function isAnswerCorrect(question: QuizQuestion, cle: AnswerKey): boolean {
  return rightAnswer(question)?.cle === cle;
}
