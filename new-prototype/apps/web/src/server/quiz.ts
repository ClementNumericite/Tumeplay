import {
  answerOptions,
  canOrder,
  drawQuestions,
  evaluateAnswer,
  isTrancheAge,
  missingPoints,
  pointsForAnswer,
  type AnswerOutcome,
  type EvaluableQuestion,
  type TrancheAge,
} from "@repo/domain";
import { z } from "zod";
import { containsContactDetails } from "@/lib/texte-libre";
import type { Media, Question } from "@/payload-types";
import { query, sql, withTransaction, type Tx } from "./db";
import { logEvent } from "./evenements";
import { loadParametres } from "./parametres";
import { getPayload } from "./payload";
import { consume, limitKey } from "./rate-limit";
import {
  creditPoints,
  ensureSession,
  getSession,
  type CookieJar,
  type SessionJeune,
} from "./session";

export const MAX_REPONSES_PAR_HEURE = 600;
export const MAX_AVIS_PAR_HEURE = 30;
export const MOTIFS_AVIS = ["pas_compris", "reponse_incorrecte", "faute", "autre"] as const;
export type MotifAvis = (typeof MOTIFS_AVIS)[number];
export const COMMENTAIRE_MAX = 1000;

export function isMotifAvis(value: unknown): value is MotifAvis {
  return MOTIFS_AVIS.some((motif) => motif === value);
}

export type QuizImage = { url: string; alt: string; width: number | null; height: number | null };

/** What the client may see of a question before answering: never the right answer. */
export type QuestionQuiz = {
  id: number;
  enonce: string;
  type: "oui_non" | "choix";
  reponses: { cle: string; libelle: string }[];
  image: QuizImage | null;
  audioUrl: string | null;
};

export type ThemeQuiz = { id: number; titre: string; slug: string };

export type Resultat = {
  solde: number;
  seuil: number;
  manquants: number;
  gagnes: number;
  trancheAge: TrancheAge | null;
  /** "bravo": enough points and an eligible age; "presque": not enough points; "hors_age": 25 and over. */
  issue: "bravo" | "presque" | "hors_age";
};

export type Retour = {
  questionId: number;
  outcome: AnswerOutcome;
  cleChoisie: string;
  reponseChoisie: string;
  bonneReponse: { cle: string; libelle: string };
  explication: string;
  audioReponseUrl: string | null;
  contenuLie: { titre: string; href: string } | null;
  pointsGagnes: number;
  solde: number;
  termine: boolean;
};

export type QuizEnCoursPublic = { index: number; total: number; question: QuestionQuiz };

type Failure<C extends string> = { ok: false; code: C; message: string };

export type StartResult =
  | ({ ok: true } & QuizEnCoursPublic)
  | Failure<"age_requis" | "theme_introuvable" | "quiz_indisponible">;

export type AnswerResult =
  | ({
      ok: true;
      /** The question just answered, as it was shown. */
      repondue: QuizEnCoursPublic;
      suivante: QuizEnCoursPublic | null;
      resultat: Resultat | null;
    } & Retour)
  | Failure<
      | "session_introuvable"
      | "aucun_quiz"
      | "question_pas_en_cours"
      | "reponse_invalide"
      | "trop_de_reponses"
    >;

export type AvisResult =
  | { ok: true }
  | Failure<"session_introuvable" | "question_introuvable" | "avis_invalide" | "trop_d_avis">;

const runSchema = z.object({
  themeId: z.number().int().positive(),
  questionIds: z.array(z.number().int().positive()).min(1),
  index: z.number().int().min(0),
  gagnes: z.number().int().min(0),
});
type Run = z.infer<typeof runSchema>;

function parseRun(value: unknown): Run | null {
  const parsed = runSchema.safeParse(value);
  return parsed.success && parsed.data.index < parsed.data.questionIds.length ? parsed.data : null;
}

function mediaOf(value: number | Media | null | undefined): Media | null {
  return value && typeof value === "object" && value.url ? value : null;
}

function publicQuestion(doc: Question): QuestionQuiz {
  const image = mediaOf(doc.image);
  const audio = mediaOf(doc.audioQuestion);
  return {
    id: doc.id,
    enonce: doc.enonce,
    type: doc.type,
    reponses: answerOptions(doc).map(({ cle, libelle }) => ({ cle, libelle })),
    image: image?.url
      ? {
          url: image.url,
          alt: image.alt ?? "",
          width: image.width ?? null,
          height: image.height ?? null,
        }
      : null,
    audioUrl: audio?.url ?? null,
  };
}

function evaluable(doc: Question): EvaluableQuestion | null {
  if (doc.type === "oui_non") {
    return doc.bonneReponse ? { type: "oui_non", bonneReponse: doc.bonneReponse } : null;
  }
  return { type: "choix", reponses: doc.reponses ?? [] };
}

async function findTheme(slug: string, tx?: Tx): Promise<ThemeQuiz | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const rows = await query<{ id: number; titre: string; slug: string }>(
    sql`select id, titre, slug from themes
         where slug = ${slug} and publie is not false and quiz_actif is not false`,
    tx,
  );
  return rows[0] ?? null;
}

/** Active questions of the theme asked to that age band (no band on a question = everyone). */
async function questionPool(themeId: number, tranche: TrancheAge, tx?: Tx): Promise<number[]> {
  const rows = await query<{ id: number }>(
    sql`select q.id from questions q
         where q.theme_id = ${themeId} and q.actif is not false
           and (not exists (select 1 from questions_tranches_age t where t.parent_id = q.id)
                or exists (select 1 from questions_tranches_age t
                            where t.parent_id = q.id and t.value = ${tranche}))
         order by q.id`,
    tx,
  );
  return rows.map(({ id }) => id);
}

async function loadQuestion(id: number, tx?: Tx): Promise<Question | null> {
  const payload = await getPayload();
  return payload.findByID({
    collection: "questions",
    id,
    depth: 1,
    disableErrors: true,
    req: tx?.req,
  });
}

async function publicRun(run: Run, tx?: Tx): Promise<QuizEnCoursPublic | null> {
  const questionId = run.questionIds[run.index];
  const doc = questionId ? await loadQuestion(questionId, tx) : null;
  return doc
    ? { index: run.index + 1, total: run.questionIds.length, question: publicQuestion(doc) }
    : null;
}

async function storedRun(sessionId: number, tx?: Tx): Promise<Run | null> {
  const rows = await query<{ quiz_en_cours: unknown }>(
    sql`select quiz_en_cours from sessions_jeunes where id = ${sessionId}`,
    tx,
  );
  return parseRun(rows[0]?.quiz_en_cours);
}

function resultat(
  session: Pick<SessionJeune, "points" | "trancheAge">,
  seuil: number,
  gagnes: number,
): Resultat {
  const eligible = canOrder(session.trancheAge);
  return {
    solde: session.points,
    seuil,
    manquants: missingPoints(session.points, seuil),
    gagnes,
    trancheAge: session.trancheAge,
    issue:
      !eligible && session.trancheAge === "25-plus"
        ? "hors_age"
        : session.points >= seuil
          ? "bravo"
          : "presque",
  };
}

export type QuizPage = {
  theme: ThemeQuiz;
  trancheAge: TrancheAge | null;
  /** Questions of a new run for the session's age band (0 when the band is unknown). */
  nbQuestions: number;
  enCours: QuizEnCoursPublic | null;
};

/** Read-only state of the quiz page: the run of this theme is resumed at its current question. */
export async function getQuizPage(themeSlug: string, jar?: CookieJar): Promise<QuizPage | null> {
  const theme = await findTheme(themeSlug);
  if (!theme) return null;
  const session = await getSession(jar);
  const run = session ? await storedRun(session.id) : null;
  const enCours = run && run.themeId === theme.id ? await publicRun(run) : null;
  let nbQuestions = 0;
  if (session?.trancheAge) {
    const { nbQuestionsParQuiz } = await loadParametres();
    nbQuestions = Math.min(
      nbQuestionsParQuiz,
      (await questionPool(theme.id, session.trancheAge)).length,
    );
  }
  return { theme, trancheAge: session?.trancheAge ?? null, nbQuestions, enCours };
}

/** Result screen of the session as it stands (after the last answer of a run). */
export async function getResultat(gagnes: number, jar?: CookieJar): Promise<Resultat | null> {
  const session = await getSession(jar);
  if (!session) return null;
  const { seuilPointsCommande } = await loadParametres();
  return resultat(session, seuilPointsCommande, gagnes);
}

/** Server Actions only (may create the session cookie). Replaces any run in progress. */
export async function startQuiz(themeSlug: string, jar?: CookieJar): Promise<StartResult> {
  const theme = await findTheme(themeSlug);
  if (!theme) {
    return {
      ok: false,
      code: "theme_introuvable",
      message: "Ce quiz n'existe pas ou n'est plus disponible.",
    };
  }
  const session = await ensureSession(jar);
  if (!session.trancheAge) {
    return { ok: false, code: "age_requis", message: "Dis-nous d'abord quel âge tu as." };
  }
  const { nbQuestionsParQuiz } = await loadParametres();
  const questionIds = drawQuestions(
    await questionPool(theme.id, session.trancheAge),
    nbQuestionsParQuiz,
    Math.random,
  );
  if (questionIds.length === 0) {
    return {
      ok: false,
      code: "quiz_indisponible",
      message:
        "Il n'y a pas encore de questions pour ton âge dans ce thème. Essaie un autre thème !",
    };
  }
  const run: Run = { themeId: theme.id, questionIds, index: 0, gagnes: 0 };
  await query(
    sql`update sessions_jeunes
           set quiz_en_cours = ${JSON.stringify(run)}::jsonb, derniere_activite_le = now(), updated_at = now()
         where id = ${session.id}`,
  );
  await logEvent("quiz_commence", {
    session: session.id,
    theme: theme.id,
    trancheAge: session.trancheAge,
    origine: session.origine,
  });
  const first = await publicRun(run);
  if (!first) throw new Error(`Question ${questionIds[0]} vanished while starting a quiz`);
  return { ok: true, ...first };
}

/** The theme page lists a limited number of contents unless `afficher` covers them all. */
async function linkedContent(id: number | null, tx: Tx): Promise<Retour["contenuLie"]> {
  if (id == null) return null;
  const rows = await query<{ id: number; titre: string; slug: string; total: number }>(
    sql`select c.id, c.titre, t.slug,
               (select count(*)::int from contenus o where o.theme_id = t.id) as total
          from contenus c join themes t on t.id = c.theme_id
         where c.id = ${id} and c.publie is not false and t.publie is not false`,
    tx,
  );
  const row = rows[0];
  return row
    ? { titre: row.titre, href: `/themes/${row.slug}?afficher=${row.total}#contenu-${row.id}` }
    : null;
}

function relationId(value: number | { id: number } | null | undefined): number | null {
  if (value == null) return null;
  return typeof value === "number" ? value : value.id;
}

const PAS_EN_COURS = {
  ok: false,
  code: "question_pas_en_cours",
  message: "Cette question n'est plus en cours : on reprend où tu en étais.",
} as const;

/**
 * Checks that `questionId` is the current question of the session's run, credits the points and
 * advances the run in one transaction holding the session row lock (a double submit counts once).
 */
export async function answerQuestion(
  questionId: number,
  cle: string,
  jar?: CookieJar,
): Promise<AnswerResult> {
  const session = await getSession(jar);
  if (!session) {
    return {
      ok: false,
      code: "session_introuvable",
      message: "Ta session a expiré. Recharge la page pour continuer.",
    };
  }
  const limit = await consume(
    limitKey("quiz-reponse", "session", String(session.id)),
    MAX_REPONSES_PAR_HEURE,
    3600,
  );
  if (!limit.allowed) {
    return {
      ok: false,
      code: "trop_de_reponses",
      message: "Tu as répondu à beaucoup de questions : fais une pause et reviens dans un moment.",
    };
  }

  return withTransaction(async (tx): Promise<AnswerResult> => {
    const rows = await query<{
      quiz_en_cours: unknown;
      points: number;
      tranche_age: string | null;
    }>(
      sql`select quiz_en_cours, points::int as points, tranche_age::text as tranche_age
            from sessions_jeunes where id = ${session.id} for update`,
      tx,
    );
    const row = rows[0];
    if (!row) {
      return {
        ok: false,
        code: "session_introuvable",
        message: "Ta session a expiré. Recharge la page pour continuer.",
      };
    }
    const run = parseRun(row.quiz_en_cours);
    if (!run)
      return {
        ok: false,
        code: "aucun_quiz",
        message: "Aucun quiz n'est en cours : lance-en un nouveau.",
      };
    if (run.questionIds[run.index] !== questionId) return PAS_EN_COURS;

    const doc = await loadQuestion(questionId, tx);
    const question = doc ? evaluable(doc) : null;
    const evaluation = question ? evaluateAnswer(question, cle) : null;
    if (!doc || !evaluation) {
      return {
        ok: false,
        code: "reponse_invalide",
        message: "Choisis une des réponses proposées.",
      };
    }
    const options = answerOptions(doc);
    const bonne = options.find((option) => option.cle === evaluation.bonneReponse);
    const choisie = options.find((option) => option.cle === cle);
    if (!bonne || !choisie) {
      return {
        ok: false,
        code: "reponse_invalide",
        message: "Choisis une des réponses proposées.",
      };
    }

    const parametres = await loadParametres(tx);
    const pointsGagnes = pointsForAnswer(evaluation.outcome, parametres);
    let solde = row.points;
    if (pointsGagnes > 0) {
      const credited = await creditPoints(session.id, pointsGagnes, tx);
      if (!credited.ok) throw new Error("Session row vanished while locked");
      solde = credited.solde;
    }

    const next: Run = { ...run, index: run.index + 1, gagnes: run.gagnes + pointsGagnes };
    const termine = next.index >= next.questionIds.length;
    const trancheAge = isTrancheAge(row.tranche_age) ? row.tranche_age : null;
    await logEvent(
      "reponse_quiz",
      {
        theme: run.themeId,
        question: questionId,
        correcte: evaluation.outcome === "correcte",
        trancheAge,
        valeur: pointsGagnes,
      },
      { tx },
    );
    if (termine) {
      await query(
        sql`update sessions_jeunes
               set quiz_en_cours = null, quiz_termines = coalesce(quiz_termines, 0) + 1,
                   derniere_activite_le = now(), updated_at = now()
             where id = ${session.id}`,
        tx,
      );
      await query(
        sql`insert into sessions_jeunes_rels ("order", parent_id, path, themes_id)
            select (select coalesce(max("order"), 0) + 1 from sessions_jeunes_rels
                     where parent_id = ${session.id} and path = 'themesTermines'),
                   ${session.id}, 'themesTermines', ${run.themeId}
             where not exists (select 1 from sessions_jeunes_rels
                                where parent_id = ${session.id} and path = 'themesTermines'
                                  and themes_id = ${run.themeId})`,
        tx,
      );
      await logEvent(
        "quiz_termine",
        {
          session: session.id,
          theme: run.themeId,
          trancheAge,
          origine: session.origine,
          valeur: next.gagnes,
        },
        { tx },
      );
    } else {
      await query(
        sql`update sessions_jeunes
               set quiz_en_cours = ${JSON.stringify(next)}::jsonb, derniere_activite_le = now(), updated_at = now()
             where id = ${session.id}`,
        tx,
      );
    }
    const audioReponse = mediaOf(doc.audioReponse);
    return {
      ok: true,
      repondue: {
        index: run.index + 1,
        total: run.questionIds.length,
        question: publicQuestion(doc),
      },
      questionId,
      outcome: evaluation.outcome,
      cleChoisie: choisie.cle,
      reponseChoisie: choisie.libelle,
      bonneReponse: { cle: bonne.cle, libelle: bonne.libelle },
      explication: doc.explication,
      audioReponseUrl: audioReponse?.url ?? null,
      contenuLie: await linkedContent(relationId(doc.contenuLie), tx),
      pointsGagnes,
      solde,
      termine,
      suivante: termine ? null : await publicRun(next, tx),
      resultat: termine
        ? resultat({ points: solde, trancheAge }, parametres.seuilPointsCommande, next.gagnes)
        : null,
    };
  });
}

/** Anonymous feedback on a question: only the reason, the comment and the age band are stored. */
export async function submitAvis(
  questionId: number,
  motif: string,
  commentaire: string,
  jar?: CookieJar,
): Promise<AvisResult> {
  const session = await getSession(jar);
  if (!session) {
    return {
      ok: false,
      code: "session_introuvable",
      message: "Ta session a expiré. Recharge la page pour continuer.",
    };
  }
  if (!isMotifAvis(motif)) {
    return { ok: false, code: "avis_invalide", message: "Choisis ta remarque." };
  }
  const texte = commentaire.trim();
  if (texte.length > COMMENTAIRE_MAX) {
    return {
      ok: false,
      code: "avis_invalide",
      message: `Ta remarque est trop longue (${COMMENTAIRE_MAX} caractères au maximum).`,
    };
  }
  if (containsContactDetails(texte)) {
    return {
      ok: false,
      code: "avis_invalide",
      message: "Ta remarque ne doit contenir ni numéro de téléphone ni adresse e-mail.",
    };
  }
  const limit = await consume(
    limitKey("quiz-avis", "session", String(session.id)),
    MAX_AVIS_PAR_HEURE,
    3600,
  );
  if (!limit.allowed) {
    return {
      ok: false,
      code: "trop_d_avis",
      message: "Merci pour tous tes retours ! Réessaie un peu plus tard.",
    };
  }
  const exists = await query<{ id: number }>(
    sql`select id from questions where id = ${questionId}`,
  );
  if (!exists[0]) {
    return { ok: false, code: "question_introuvable", message: "Cette question n'existe plus." };
  }
  const payload = await getPayload();
  await payload.create({
    collection: "avis",
    data: {
      question: questionId,
      motif,
      commentaire: texte || null,
      trancheAge: session.trancheAge,
    },
    depth: 0,
  });
  return { ok: true };
}
