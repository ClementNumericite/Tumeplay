import type { QuizScreen } from "@/components/quiz/types";
import type { QuizPage } from "@/server/quiz";

/** The screen a visitor lands on: the run in progress, else the age question or the start screen. */
export function screenOf(page: QuizPage, modifierAge: boolean): QuizScreen {
  if (modifierAge || !page.trancheAge) {
    return { ecran: "age", trancheAge: page.trancheAge, modification: page.trancheAge !== null };
  }
  if (page.enCours) return { ecran: "question", enCours: page.enCours };
  return { ecran: "accueil", trancheAge: page.trancheAge, nbQuestions: page.nbQuestions };
}
