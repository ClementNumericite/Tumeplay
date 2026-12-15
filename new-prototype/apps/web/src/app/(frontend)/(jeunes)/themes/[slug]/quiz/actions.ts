"use server";

import { TRANCHES_AGE } from "@repo/domain";
import { z } from "zod";
import type { AvisState, QuizScreen } from "@/components/quiz/types";
import {
  answerQuestion,
  COMMENTAIRE_MAX,
  getQuizPage,
  getResultat,
  MOTIFS_AVIS,
  startQuiz,
  submitAvis,
} from "@/server/quiz";
import { setTrancheAge } from "@/server/session";
import { screenOf } from "./screen";

const id = z.coerce.number().int().positive().max(2_147_483_647);

const quizForm = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("age"), tranche: z.enum(TRANCHES_AGE).optional().catch(undefined) }),
  z.object({ intent: z.literal("commencer") }),
  z.object({
    intent: z.literal("repondre"),
    questionId: id,
    cle: z
      .string()
      .regex(/^(oui|non|ne_sait_pas|choix:\d{1,2})$/)
      .optional()
      .catch(undefined),
  }),
  z.object({
    intent: z.literal("suivant"),
    gagnes: z.coerce.number().int().min(0).max(1_000_000).catch(0),
  }),
]);

const avisForm = z.object({
  questionId: id,
  motif: z.enum(MOTIFS_AVIS).optional().catch(undefined),
  commentaire: z
    .string()
    .max(COMMENTAIRE_MAX * 2)
    .catch(""),
});

async function current(themeSlug: string, erreur?: string): Promise<QuizScreen> {
  const page = await getQuizPage(themeSlug);
  if (!page) return { ecran: "age", trancheAge: null, modification: false, erreur };
  return { ...screenOf(page, false), ...(erreur ? { erreur } : {}) };
}

async function start(themeSlug: string): Promise<QuizScreen> {
  const started = await startQuiz(themeSlug);
  if (started.ok) {
    const { index, total, question } = started;
    return { ecran: "question", enCours: { index, total, question } };
  }
  return current(themeSlug, started.message);
}

export async function quizAction(
  themeSlug: string,
  _previous: QuizScreen,
  formData: FormData,
): Promise<QuizScreen> {
  const parsed = quizForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return current(themeSlug, "Une erreur est survenue. Réessaie.");
  const form = parsed.data;

  switch (form.intent) {
    case "age": {
      const saved = await setTrancheAge(form.tranche);
      if (!saved.ok) {
        const page = await getQuizPage(themeSlug);
        return {
          ecran: "age",
          trancheAge: page?.trancheAge ?? null,
          modification: page?.trancheAge != null,
          erreur: "Choisis ta tranche d'âge pour commencer.",
        };
      }
      return start(themeSlug);
    }
    case "commencer":
      return start(themeSlug);
    case "repondre": {
      if (!form.cle) return current(themeSlug, "Choisis une réponse avant de valider.");
      const result = await answerQuestion(form.questionId, form.cle);
      if (!result.ok) return current(themeSlug, result.message);
      return {
        ecran: "retour",
        enCours: result.repondue,
        retour: {
          questionId: result.questionId,
          outcome: result.outcome,
          cleChoisie: result.cleChoisie,
          reponseChoisie: result.reponseChoisie,
          bonneReponse: result.bonneReponse,
          explication: result.explication,
          audioReponseUrl: result.audioReponseUrl,
          contenuLie: result.contenuLie,
          pointsGagnes: result.pointsGagnes,
          solde: result.solde,
          termine: result.termine,
        },
        suivante: result.suivante,
        resultat: result.resultat,
      };
    }
    case "suivant": {
      const page = await getQuizPage(themeSlug);
      if (page?.enCours || !page) return current(themeSlug);
      const resultat = await getResultat(form.gagnes);
      return resultat ? { ecran: "resultat", resultat } : current(themeSlug);
    }
  }
}

export async function avisAction(_previous: AvisState, formData: FormData): Promise<AvisState> {
  const parsed = avisForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { statut: "erreur", message: "Une erreur est survenue. Réessaie." };
  const { questionId, motif, commentaire } = parsed.data;
  if (!motif) return { statut: "erreur", message: "Choisis ta remarque.", champ: "motif" };
  const result = await submitAvis(questionId, motif, commentaire);
  if (result.ok) return { statut: "envoye" };
  return {
    statut: "erreur",
    message: result.message,
    champ: result.code === "avis_invalide" ? "commentaire" : undefined,
  };
}
