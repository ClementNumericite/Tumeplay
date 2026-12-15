import type { TrancheAge } from "@repo/domain";
import type { QuizEnCoursPublic, Resultat, Retour, ThemeQuiz } from "@/server/quiz";

export type { QuizEnCoursPublic, Resultat, Retour, ThemeQuiz };

export type QuizScreen =
  | { ecran: "age"; trancheAge: TrancheAge | null; modification: boolean; erreur?: string }
  | { ecran: "accueil"; trancheAge: TrancheAge; nbQuestions: number; erreur?: string }
  | { ecran: "question"; enCours: QuizEnCoursPublic; erreur?: string }
  | {
      ecran: "retour";
      enCours: QuizEnCoursPublic;
      retour: Retour;
      suivante: QuizEnCoursPublic | null;
      resultat: Resultat | null;
    }
  | { ecran: "resultat"; resultat: Resultat };

export type QuizAction = (previous: QuizScreen, formData: FormData) => Promise<QuizScreen>;

export type AvisState =
  | { statut: "initial" }
  | { statut: "envoye" }
  | { statut: "erreur"; message: string; champ?: "motif" | "commentaire" };

export type AvisAction = (previous: AvisState, formData: FormData) => Promise<AvisState>;
