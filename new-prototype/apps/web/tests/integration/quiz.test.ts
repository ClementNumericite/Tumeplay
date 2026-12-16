import { afterEach, describe, expect, it } from "vitest";
import type { Question, Theme } from "@/payload-types";
import { query, sql } from "@/server/db";
import { getPayload } from "@/server/payload";
import {
  answerQuestion,
  getQuizPage,
  MAX_REPONSES_PAR_HEURE,
  startQuiz,
  submitAvis,
} from "@/server/quiz";
import { limitKey } from "@/server/rate-limit";
import { getSession, SESSION_COOKIE, setTrancheAge } from "@/server/session";
import { plainTextToRichText } from "@/seed/lexical";
import { createSession, createTheme, MemoryCookieJar, uid } from "./factories";

type Kind = "bonne" | "mauvaise" | "neutre";

const ANSWERS: Record<Question["type"], Record<Kind, string>> = {
  oui_non: { bonne: "oui", mauvaise: "non", neutre: "ne_sait_pas" },
  choix: { bonne: "choix:0", mauvaise: "choix:1", neutre: "choix:2" },
};

async function player(
  options: { points?: number; trancheAge?: "11-14" | "15-17" | "18-24" | "25-plus" } = {},
) {
  const { session, token } = await createSession(options);
  const jar = new MemoryCookieJar();
  jar.set(SESSION_COOKIE, token);
  return { session, jar };
}

async function runOf(sessionId: number) {
  const [row] = await query<{ quiz_en_cours: { questionIds: number[]; index: number } | null }>(
    sql`select quiz_en_cours from sessions_jeunes where id = ${sessionId}`,
  );
  return row?.quiz_en_cours ?? null;
}

async function sessionRow(sessionId: number) {
  const [row] = await query<{ points: number; quiz_termines: number }>(
    sql`select points::int as points, quiz_termines::int as quiz_termines
          from sessions_jeunes where id = ${sessionId}`,
  );
  return row;
}

function answerFor(questions: Question[], questionId: number, kind: Kind): string {
  const question = questions.find(({ id }) => id === questionId);
  if (!question) throw new Error(`Unknown question ${questionId}`);
  return ANSWERS[question.type][kind];
}

const LEAKY_KEYS = /"(correcte|bonneReponse|neutre|explication|contenuLie|audioReponse)"/;

async function setPointsSettings(values: {
  pointsBonneReponse: number;
  pointsReponseNeutre: number;
  pointsMauvaiseReponse: number;
}) {
  const payload = await getPayload();
  await payload.updateGlobal({
    slug: "parametres",
    data: values,
    context: { disableRevalidate: true },
  });
}

afterEach(async () => {
  await setPointsSettings({
    pointsBonneReponse: 100,
    pointsReponseNeutre: 30,
    pointsMauvaiseReponse: 25,
  });
});

describe("quiz", () => {
  it("never sends the right answer or the explanation before the answer", async () => {
    const { theme, questions } = await createTheme({ questions: 4 });
    const { jar } = await player();

    const page = await getQuizPage(theme.slug, jar);
    expect(page).toMatchObject({
      theme: { id: theme.id },
      trancheAge: "15-17",
      nbQuestions: 4,
      enCours: null,
    });

    const started = await startQuiz(theme.slug, jar);
    if (!started.ok) throw new Error(started.message);
    const resumed = await getQuizPage(theme.slug, jar);
    for (const payload of [started, resumed]) {
      const json = JSON.stringify(payload);
      expect(json).not.toMatch(LEAKY_KEYS);
      expect(json).not.toContain("Explication.");
    }
    expect(Object.keys(started.question).sort()).toEqual(
      ["audioUrl", "enonce", "id", "image", "reponses", "type"].sort(),
    );
    for (const reponse of started.question.reponses) {
      expect(Object.keys(reponse).sort()).toEqual(["cle", "libelle"]);
    }
    expect(resumed?.enCours).toEqual({ index: 1, total: 4, question: started.question });

    const answered = await answerQuestion(
      started.question.id,
      answerFor(questions, started.question.id, "bonne"),
      jar,
    );
    if (!answered.ok) throw new Error(answered.message);
    expect(answered.explication).toBe("Explication.");
    const next = JSON.stringify(answered.suivante);
    expect(next).not.toMatch(LEAKY_KEYS);
  });

  it("credits the three settings for right, neutral and wrong answers and logs anonymous events", async () => {
    const { theme, questions } = await createTheme({ questions: 3 });
    const { session, jar } = await player({ points: 40 });
    await setPointsSettings({
      pointsBonneReponse: 70,
      pointsReponseNeutre: 20,
      pointsMauvaiseReponse: 10,
    });

    const started = await startQuiz(theme.slug, jar);
    if (!started.ok) throw new Error(started.message);
    expect(started).toMatchObject({ index: 1, total: 3 });

    const kinds: Kind[] = ["bonne", "neutre", "mauvaise"];
    const expected = { bonne: 70, neutre: 20, mauvaise: 10 };
    const outcomes = { bonne: "correcte", neutre: "neutre", mauvaise: "incorrecte" };
    let current = started.question;
    let solde = 40;
    for (const [position, kind] of kinds.entries()) {
      const result = await answerQuestion(current.id, answerFor(questions, current.id, kind), jar);
      if (!result.ok) throw new Error(result.message);
      solde += expected[kind];
      expect(result).toMatchObject({
        outcome: outcomes[kind],
        pointsGagnes: expected[kind],
        solde,
        termine: position === 2,
      });
      expect(result.bonneReponse.cle).toBe(answerFor(questions, current.id, "bonne"));
      if (result.suivante) {
        expect(result.suivante.index).toBe(position + 2);
        current = result.suivante.question;
      }
    }
    expect((await sessionRow(session.id))?.points).toBe(40 + 70 + 20 + 10);

    const events = await query<{
      type: string;
      session: string | null;
      correcte: boolean | null;
      valeur: number | null;
      question_id: number | null;
    }>(
      sql`select type::text as type, session, correcte, valeur::int as valeur, question_id
            from evenements where theme_id = ${theme.id} order by id`,
    );
    expect(events.map(({ type }) => type)).toEqual([
      "quiz_commence",
      "reponse_quiz",
      "reponse_quiz",
      "reponse_quiz",
      "quiz_termine",
    ]);
    const answers = events.filter(({ type }) => type === "reponse_quiz");
    expect(answers.every(({ session: linked }) => linked === null)).toBe(true);
    expect(answers.map(({ correcte, valeur }) => [correcte, valeur])).toEqual([
      [true, 70],
      [false, 20],
      [false, 10],
    ]);
    expect(events[0]?.session).toBe(String(session.id));
    expect(events[4]).toMatchObject({ session: String(session.id), valeur: 100 });
  });

  it("refuses a replayed answer, an answer out of order and an unknown answer key", async () => {
    const { theme, questions } = await createTheme({ questions: 3 });
    const { session, jar } = await player();
    const started = await startQuiz(theme.slug, jar);
    if (!started.ok) throw new Error(started.message);
    const run = await runOf(session.id);
    const secondId = run?.questionIds[1] ?? 0;

    const outOfOrder = await answerQuestion(secondId, answerFor(questions, secondId, "bonne"), jar);
    expect(outOfOrder).toMatchObject({ ok: false, code: "question_pas_en_cours" });

    const unknownKey = await answerQuestion(started.question.id, "choix:9", jar);
    expect(unknownKey).toMatchObject({ ok: false, code: "reponse_invalide" });
    expect((await runOf(session.id))?.index).toBe(0);

    const first = await answerQuestion(
      started.question.id,
      answerFor(questions, started.question.id, "bonne"),
      jar,
    );
    expect(first.ok).toBe(true);
    const replay = await answerQuestion(
      started.question.id,
      answerFor(questions, started.question.id, "bonne"),
      jar,
    );
    expect(replay).toMatchObject({ ok: false, code: "question_pas_en_cours" });
    expect((await sessionRow(session.id))?.points).toBe(100);
  });

  it("credits a concurrent double submit once", async () => {
    const { theme, questions } = await createTheme({ questions: 2 });
    const { session, jar } = await player();
    const started = await startQuiz(theme.slug, jar);
    if (!started.ok) throw new Error(started.message);
    const cle = answerFor(questions, started.question.id, "bonne");

    const results = await Promise.all(
      Array.from({ length: 5 }, () => answerQuestion(started.question.id, cle, jar)),
    );
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
    expect(
      results.filter((result) => !result.ok && result.code === "question_pas_en_cours"),
    ).toHaveLength(4);
    expect((await sessionRow(session.id))?.points).toBe(100);
    expect((await runOf(session.id))?.index).toBe(1);
  });

  it("clears the run at the end and counts the completed quiz and theme", async () => {
    const { theme, questions } = await createTheme({ questions: 2 });
    const { session, jar } = await player({ points: 900 });
    for (let round = 0; round < 2; round += 1) {
      const started = await startQuiz(theme.slug, jar);
      if (!started.ok) throw new Error(started.message);
      let current: typeof started.question | undefined = started.question;
      let last;
      while (current) {
        last = await answerQuestion(current.id, answerFor(questions, current.id, "mauvaise"), jar);
        if (!last.ok) throw new Error(last.message);
        current = last.suivante?.question;
      }
      expect(last).toMatchObject({ termine: true, suivante: null });
    }
    expect(await runOf(session.id)).toBeNull();
    expect(await sessionRow(session.id)).toEqual({ points: 1000, quiz_termines: 2 });
    const themes = await query<{ themes_id: number }>(
      sql`select themes_id from sessions_jeunes_rels where parent_id = ${session.id} and path = 'themesTermines'`,
    );
    expect(themes).toEqual([{ themes_id: theme.id }]);
    const payload = await getPayload();
    const doc = await payload.findByID({ collection: "sessions-jeunes", id: session.id, depth: 0 });
    expect(doc.themesTermines).toEqual([theme.id]);

    const after = await answerQuestion(questions[0]?.id ?? 0, "oui", jar);
    expect(after).toMatchObject({ ok: false, code: "aucun_quiz" });
    expect((await getQuizPage(theme.slug, jar))?.enCours).toBeNull();
  });

  it("returns the result screen: presque, bravo and hors_age", async () => {
    const { theme, questions } = await createTheme({ questions: 1 });
    const cases = [
      { points: 0, trancheAge: "15-17", issue: "presque", manquants: 900 },
      { points: 950, trancheAge: "18-24", issue: "bravo", manquants: 0 },
      { points: 2000, trancheAge: "25-plus", issue: "hors_age", manquants: 0 },
    ] as const;
    for (const { points, trancheAge, issue, manquants } of cases) {
      const { jar } = await player({ points, trancheAge });
      const started = await startQuiz(theme.slug, jar);
      if (!started.ok) throw new Error(started.message);
      const result = await answerQuestion(
        started.question.id,
        answerFor(questions, started.question.id, "bonne"),
        jar,
      );
      if (!result.ok) throw new Error(result.message);
      expect(result.resultat).toEqual({
        solde: points + 100,
        seuil: 1000,
        manquants,
        gagnes: 100,
        trancheAge,
        issue,
      });
    }
  });

  it("asks the age first and draws only the questions of the band, at most nbQuestionsParQuiz", async () => {
    const payload = await getPayload();
    const theme: Theme = (await createTheme({ questions: 0 })).theme;
    const ids: Record<string, number[]> = { all: [], young: [], adult: [] };
    for (let index = 0; index < 14; index += 1) {
      const group = index < 10 ? "all" : index < 12 ? "young" : "adult";
      const question = await payload.create({
        collection: "questions",
        data: {
          enonce: `Question ${uid()}`,
          theme: theme.id,
          type: "oui_non",
          bonneReponse: "non",
          explication: "Parce que.",
          actif: true,
          tranchesAge: group === "all" ? [] : group === "young" ? ["11-14"] : ["18-24", "25-plus"],
        },
        depth: 0,
      });
      ids[group]?.push(question.id);
    }
    await payload.create({
      collection: "questions",
      data: {
        enonce: "Inactive",
        theme: theme.id,
        type: "oui_non",
        bonneReponse: "oui",
        explication: "x",
        actif: false,
      },
      depth: 0,
    });

    const jar = new MemoryCookieJar();
    expect(await startQuiz(theme.slug, jar)).toMatchObject({ ok: false, code: "age_requis" });
    expect(await setTrancheAge("11-14", jar)).toMatchObject({ ok: true });
    const page = await getQuizPage(theme.slug, jar);
    expect(page?.nbQuestions).toBe(10);
    const started = await startQuiz(theme.slug, jar);
    expect(started).toMatchObject({ ok: true, total: 10 });
    const sessionId = (await getSession(jar))?.id;
    const drawn = (await runOf(sessionId ?? 0))?.questionIds ?? [];
    expect(new Set(drawn).size).toBe(10);
    const allowed = new Set([...(ids.all ?? []), ...(ids.young ?? [])]);
    expect(drawn.every((id) => allowed.has(id))).toBe(true);

    const adult = await player({ trancheAge: "25-plus" });
    const adultRun = await startQuiz(theme.slug, adult.jar);
    expect(adultRun.ok).toBe(true);
    const adultIds = (await runOf(adult.session.id))?.questionIds ?? [];
    expect(adultIds.some((id) => (ids.young ?? []).includes(id))).toBe(false);

    expect(await startQuiz("theme-inconnu", jar)).toMatchObject({
      ok: false,
      code: "theme_introuvable",
    });
    const empty = (await createTheme({ questions: 0 })).theme;
    expect(await startQuiz(empty.slug, jar)).toMatchObject({
      ok: false,
      code: "quiz_indisponible",
    });
  });

  it("links the related content after the answer, on a page showing every content of its theme", async () => {
    const payload = await getPayload();
    const { theme } = await createTheme({ questions: 0 });
    const contenu = await payload.create({
      collection: "contenus",
      data: {
        titre: "Le consentement",
        texte: plainTextToRichText("Texte."),
        theme: theme.id,
        publie: true,
      },
      depth: 0,
    });
    await payload.create({
      collection: "questions",
      data: {
        enonce: "Question liée",
        theme: theme.id,
        type: "oui_non",
        bonneReponse: "oui",
        explication: "Voir le contenu.",
        contenuLie: contenu.id,
        actif: true,
      },
      depth: 0,
    });
    const { jar } = await player();
    const started = await startQuiz(theme.slug, jar);
    if (!started.ok) throw new Error(started.message);
    const result = await answerQuestion(started.question.id, "non", jar);
    expect(result).toMatchObject({
      ok: true,
      outcome: "incorrecte",
      cleChoisie: "non",
      reponseChoisie: "Non",
      bonneReponse: { cle: "oui", libelle: "Oui" },
      explication: "Voir le contenu.",
      contenuLie: {
        titre: "Le consentement",
        href: `/themes/${theme.slug}?afficher=1#contenu-${contenu.id}`,
      },
      pointsGagnes: 25,
      repondue: { index: 1, total: 1, question: started.question },
    });
  });

  it("refuses answers beyond 600 per hour per session", async () => {
    const { theme, questions } = await createTheme({ questions: 1 });
    const { session, jar } = await player();
    const started = await startQuiz(theme.slug, jar);
    if (!started.ok) throw new Error(started.message);
    await query(
      sql`insert into limites_debit (cle, fenetre_debut, compteur)
          values (${limitKey("quiz-reponse", "session", String(session.id))}, now(), ${MAX_REPONSES_PAR_HEURE})`,
    );
    const refused = await answerQuestion(
      started.question.id,
      answerFor(questions, started.question.id, "bonne"),
      jar,
    );
    expect(refused).toMatchObject({ ok: false, code: "trop_de_reponses" });
    expect((await sessionRow(session.id))?.points).toBe(0);
    expect((await runOf(session.id))?.index).toBe(0);
  });

  it("refuses to answer without a session", async () => {
    const { questions } = await createTheme({ questions: 1 });
    expect(await answerQuestion(questions[0]?.id ?? 0, "oui", new MemoryCookieJar())).toMatchObject(
      {
        ok: false,
        code: "session_introuvable",
      },
    );
  });

  it("stores feedback anonymously and validates it", async () => {
    const { questions } = await createTheme({ questions: 1 });
    const question = questions[0];
    if (!question) throw new Error("No question");
    const { jar } = await player({ trancheAge: "11-14" });

    expect(await submitAvis(question.id, "pas_compris", "  Pas clair du tout.  ", jar)).toEqual({
      ok: true,
    });
    expect(await submitAvis(question.id, "inconnu", "", jar)).toMatchObject({
      ok: false,
      code: "avis_invalide",
    });
    expect(await submitAvis(question.id, "autre", "x".repeat(1001), jar)).toMatchObject({
      ok: false,
      code: "avis_invalide",
    });
    for (const commentaire of ["Appelle-moi au 06 94 12 34 56", "Écris à camille@example.org"]) {
      expect(await submitAvis(question.id, "autre", commentaire, jar)).toEqual({
        ok: false,
        code: "avis_invalide",
        message: "Ta remarque ne doit contenir ni numéro de téléphone ni adresse e-mail.",
      });
    }
    expect(await submitAvis(999_999_999, "faute", "", jar)).toMatchObject({
      ok: false,
      code: "question_introuvable",
    });
    expect(await submitAvis(question.id, "faute", "", new MemoryCookieJar())).toMatchObject({
      ok: false,
      code: "session_introuvable",
    });

    const rows = await query<Record<string, unknown>>(
      sql`select * from avis where question_id = ${question.id}`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      motif: "pas_compris",
      commentaire: "Pas clair du tout.",
      tranche_age: "11-14",
    });
    expect(Object.keys(rows[0] ?? {}).sort()).toEqual(
      [
        "commentaire",
        "created_at",
        "id",
        "motif",
        "question_id",
        "tranche_age",
        "updated_at",
      ].sort(),
    );
  });
});
