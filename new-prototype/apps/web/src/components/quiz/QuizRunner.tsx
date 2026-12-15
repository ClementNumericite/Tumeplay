"use client";

import { LIBELLES_TRANCHE_AGE, TRANCHES_AGE, type TrancheAge } from "@repo/domain";
import {
  Alert,
  BackLink,
  Button,
  Chip,
  EmptyState,
  IconCheck,
  IconClose,
  IconInfo,
  LinkButton,
  PointsPill,
  RadioCards,
  Underline,
  VisuallyHidden,
  typo,
} from "@repo/ui";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type MouseEvent } from "react";
import { ContentColumn, usePoints } from "@/components/shell";
import { AvisDialog } from "./AvisDialog";
import type {
  AvisAction,
  QuizAction,
  QuizEnCoursPublic,
  QuizScreen,
  Resultat,
  Retour,
  ThemeQuiz,
} from "./types";
import "./quiz.css";

export const HEADING_ID = "quiz-heading";

export interface QuizRunnerProps {
  theme: ThemeQuiz;
  initial: QuizScreen;
  action: QuizAction;
  avisAction: AvisAction;
}

export function QuizRunner({ theme, initial, action, avisAction }: QuizRunnerProps) {
  const [state, dispatch, pending] = useActionState(action, initial);
  const [local, setLocal] = useState<{ base: QuizScreen; screen: QuizScreen } | null>(null);
  const screen = local && local.base === state ? local.screen : state;
  const { setPoints } = usePoints();
  const shown = useRef(screen);

  useEffect(() => {
    if (screen.ecran === "retour") setPoints(screen.retour.solde);
    else if (screen.ecran === "resultat") setPoints(screen.resultat.solde);
  }, [screen, setPoints]);

  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    const invalid =
      "erreur" in screen && screen.erreur
        ? document.querySelector<HTMLElement>('[data-testid="quiz-root"] [aria-invalid="true"]')
        : null;
    (invalid ?? document.getElementById(HEADING_ID))?.focus();
  }, [screen]);

  const next = (event: MouseEvent<HTMLButtonElement>) => {
    if (screen.ecran !== "retour") return;
    const following: QuizScreen | null = screen.suivante
      ? { ecran: "question", enCours: screen.suivante }
      : screen.resultat
        ? { ecran: "resultat", resultat: screen.resultat }
        : null;
    if (!following) return;
    event.preventDefault();
    setLocal({ base: state, screen: following });
  };

  const quizHref = `/themes/${theme.slug}/quiz`;

  const editAge = (event: MouseEvent<HTMLAnchorElement>) => {
    if (screen.ecran !== "accueil") return;
    event.preventDefault();
    setLocal({
      base: state,
      screen: { ecran: "age", trancheAge: screen.trancheAge, modification: true },
    });
  };

  const cancelAge = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!local) return;
    event.preventDefault();
    setLocal(null);
  };

  return (
    <ContentColumn className="quiz" data-testid="quiz-root" data-screen={screen.ecran}>
      <div className="quiz-top">
        <span data-testid="quiz-back">
          <BackLink
            href={`/themes/${theme.slug}`}
            label={`Retour au thème ${theme.titre}`}
            linkComponent={Link}
          />
        </span>
        <p className="quiz-kicker">
          <span aria-hidden="true">Quiz · </span>
          <VisuallyHidden>Quiz du thème </VisuallyHidden>
          {typo(theme.titre)}
        </p>
      </div>
      {screen.ecran === "age" ? (
        <AgeScreen
          screen={screen}
          quizHref={quizHref}
          dispatch={dispatch}
          pending={pending}
          onCancel={cancelAge}
        />
      ) : screen.ecran === "accueil" ? (
        <StartScreen
          screen={screen}
          quizHref={quizHref}
          dispatch={dispatch}
          pending={pending}
          onEditAge={editAge}
        />
      ) : screen.ecran === "question" ? (
        <QuestionScreen
          key={screen.enCours.question.id}
          enCours={screen.enCours}
          erreur={screen.erreur}
          dispatch={dispatch}
          pending={pending}
        />
      ) : screen.ecran === "retour" ? (
        <FeedbackScreen
          key={screen.retour.questionId}
          enCours={screen.enCours}
          retour={screen.retour}
          last={screen.suivante === null}
          gagnes={screen.resultat?.gagnes ?? 0}
          dispatch={dispatch}
          pending={pending}
          onNext={next}
          avisAction={avisAction}
        />
      ) : (
        <ResultScreen resultat={screen.resultat} dispatch={dispatch} pending={pending} />
      )}
    </ContentColumn>
  );
}

type Dispatch = (formData: FormData) => void;

function Intent({ value }: { value: string }) {
  return <input type="hidden" name="intent" value={value} />;
}

function ScreenError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div data-testid="quiz-error">
      <Alert tone="warning" announce>
        {typo(message)}
      </Alert>
    </div>
  );
}

function AgeScreen({
  screen,
  quizHref,
  dispatch,
  pending,
  onCancel,
}: {
  screen: Extract<QuizScreen, { ecran: "age" }>;
  quizHref: string;
  dispatch: Dispatch;
  pending: boolean;
  onCancel: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <form action={dispatch} noValidate className="quiz-screen" data-testid="quiz-age-form">
      <Intent value="age" />
      <RadioCards
        name="tranche"
        variant="pill"
        legend={
          <h1 id={HEADING_ID} tabIndex={-1} className="tmp-title-xl quiz-heading quiz-statement">
            {typo("Quel âge as-tu ?")}
          </h1>
        }
        description="Les questions et les box sont adaptées à ton âge. Tu pourras le modifier ensuite."
        defaultValue={screen.trancheAge ?? undefined}
        error={screen.erreur ? typo(screen.erreur) : undefined}
        options={TRANCHES_AGE.map((tranche) => ({
          value: tranche,
          label: LIBELLES_TRANCHE_AGE[tranche],
          description:
            tranche === "25-plus"
              ? "Tu peux jouer, mais les box sont réservées aux 11 – 24 ans."
              : undefined,
        }))}
        id="quiz-age"
        className="quiz-answers"
      />
      <div className="quiz-actions">
        <Button type="submit" block loading={pending} data-testid="quiz-age-submit">
          Commencer le quiz
        </Button>
        {screen.modification ? (
          <LinkButton
            href={quizHref}
            variant="ghost"
            linkComponent={Link}
            onClick={onCancel}
            data-testid="quiz-age-cancel"
          >
            Annuler
          </LinkButton>
        ) : null}
      </div>
    </form>
  );
}

function AgeSummary({
  trancheAge,
  quizHref,
  onEdit,
}: {
  trancheAge: TrancheAge;
  quizHref: string;
  onEdit: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <p className="quiz-age-summary" data-testid="quiz-age-summary">
      {typo("Ton âge : ")}
      <strong>{LIBELLES_TRANCHE_AGE[trancheAge]}</strong>{" "}
      <Link
        href={`${quizHref}?age=modifier`}
        onClick={onEdit}
        className="quiz-link"
        data-testid="quiz-age-change"
      >
        Modifier<VisuallyHidden> ton âge</VisuallyHidden>
      </Link>
    </p>
  );
}

function StartScreen({
  screen,
  quizHref,
  dispatch,
  pending,
  onEditAge,
}: {
  screen: Extract<QuizScreen, { ecran: "accueil" }>;
  quizHref: string;
  dispatch: Dispatch;
  pending: boolean;
  onEditAge: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <div className="quiz-screen" data-testid="quiz-start">
      <div>
        <h1 id={HEADING_ID} tabIndex={-1} className="tmp-title-l quiz-heading">
          {typo("Prêt pour le quiz ?")}
        </h1>
        <Underline />
      </div>
      <ScreenError message={screen.erreur} />
      {screen.nbQuestions > 0 ? (
        <p className="quiz-intro">
          {typo(
            `Réponds à ${screen.nbQuestions} question${screen.nbQuestions > 1 ? "s" : ""} pour tester tes connaissances et gagner des points. Même « Je ne sais pas » te rapporte des points !`,
          )}
        </p>
      ) : (
        <EmptyState title={typo("Pas encore de questions pour ton âge")}>
          {typo("Ce thème n'a pas encore de quiz pour ta tranche d'âge. Essaie un autre thème !")}
        </EmptyState>
      )}
      <AgeSummary trancheAge={screen.trancheAge} quizHref={quizHref} onEdit={onEditAge} />
      <div className="quiz-actions">
        {screen.nbQuestions > 0 ? (
          <form action={dispatch}>
            <Intent value="commencer" />
            <Button type="submit" block loading={pending} data-testid="quiz-start-submit">
              Commencer le quiz
            </Button>
          </form>
        ) : null}
        <LinkButton
          href="/"
          variant="secondary"
          linkComponent={Link}
          block
          data-testid="quiz-other-theme"
        >
          Choisir un autre thème
        </LinkButton>
      </div>
    </div>
  );
}

function Progress({ enCours }: { enCours: QuizEnCoursPublic }) {
  return (
    <div className="quiz-progress" data-testid="quiz-progress">
      <p className="quiz-progress__text">
        <span aria-hidden="true">
          {enCours.index} / {enCours.total}
        </span>
        <VisuallyHidden>
          Question {enCours.index} sur {enCours.total}
        </VisuallyHidden>
      </p>
      <div className="quiz-progress__bar" aria-hidden="true">
        <span style={{ width: `${(enCours.index / enCours.total) * 100}%` }} />
      </div>
    </div>
  );
}

function QuestionMedia({ question }: { question: QuizEnCoursPublic["question"] }) {
  return (
    <>
      {question.image ? (
        <img
          src={question.image.url}
          alt={question.image.alt}
          width={question.image.width ?? undefined}
          height={question.image.height ?? undefined}
          className="quiz-image"
          loading="lazy"
          data-testid="quiz-question-image"
        />
      ) : null}
      {question.audioUrl ? (
        <audio
          controls
          preload="none"
          src={question.audioUrl}
          aria-label="Écouter la question"
          className="quiz-audio"
          data-testid="quiz-question-audio"
        />
      ) : null}
    </>
  );
}

function QuestionScreen({
  enCours,
  erreur,
  dispatch,
  pending,
}: {
  enCours: QuizEnCoursPublic;
  erreur?: string;
  dispatch: Dispatch;
  pending: boolean;
}) {
  const { question } = enCours;
  return (
    <form action={dispatch} noValidate className="quiz-screen" data-testid="quiz-question-form">
      <Intent value="repondre" />
      <input type="hidden" name="questionId" value={question.id} />
      <Progress enCours={enCours} />
      <QuestionMedia question={question} />
      <RadioCards
        name="cle"
        variant="pill"
        legend={
          <h1
            id={HEADING_ID}
            tabIndex={-1}
            className="tmp-title-l quiz-heading quiz-statement"
            data-testid="quiz-question-statement"
          >
            {typo(question.enonce)}
          </h1>
        }
        error={erreur ? typo(erreur) : undefined}
        options={question.reponses.map(({ cle, libelle }) => ({
          value: cle,
          label: typo(libelle),
        }))}
        id="quiz-answers"
        className="quiz-answers"
      />
      <div className="quiz-actions">
        <Button type="submit" block loading={pending} data-testid="quiz-answer-submit">
          Valider
        </Button>
      </div>
    </form>
  );
}

const OUTCOME = {
  correcte: { titre: "Bonne réponse !", Icon: IconCheck },
  incorrecte: { titre: "Mauvaise réponse", Icon: IconClose },
  neutre: { titre: "Maintenant, tu sais !", Icon: IconInfo },
} as const;

function FeedbackScreen({
  enCours,
  retour,
  last,
  gagnes,
  dispatch,
  pending,
  onNext,
  avisAction,
}: {
  enCours: QuizEnCoursPublic;
  retour: Retour;
  last: boolean;
  gagnes: number;
  dispatch: Dispatch;
  pending: boolean;
  onNext: (event: MouseEvent<HTMLButtonElement>) => void;
  avisAction: AvisAction;
}) {
  const { titre, Icon } = OUTCOME[retour.outcome];
  const [avisOpen, setAvisOpen] = useState(false);
  const [avisSent, setAvisSent] = useState(false);
  const sentRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (avisSent) sentRef.current?.focus();
  }, [avisSent]);
  const showChoice = retour.cleChoisie !== retour.bonneReponse.cle;
  return (
    <div className="quiz-screen" data-testid="quiz-feedback">
      <Progress enCours={enCours} />
      <h1 className="tmp-title-m quiz-heading quiz-statement">{typo(enCours.question.enonce)}</h1>
      <section
        className={`quiz-feedback quiz-feedback--${retour.outcome}`}
        data-surface="light"
        aria-labelledby={HEADING_ID}
        data-testid="quiz-feedback-panel"
        data-outcome={retour.outcome}
      >
        <Chip
          tone="accent"
          className="quiz-chip"
          aria-hidden="true"
          data-testid="quiz-points-earned"
        >
          + {retour.pointsGagnes}
        </Chip>
        <h2 id={HEADING_ID} tabIndex={-1} className="quiz-feedback__title">
          <Icon className="quiz-feedback__icon" />
          {typo(titre)}
          <VisuallyHidden>{` + ${retour.pointsGagnes} points`}</VisuallyHidden>
        </h2>
        <p className="quiz-feedback__answer" data-testid="quiz-right-answer">
          {typo("La bonne réponse : ")}
          <strong>{typo(retour.bonneReponse.libelle)}</strong>
        </p>
        {showChoice ? (
          <p className="quiz-feedback__choice" data-testid="quiz-chosen-answer">
            {typo("Ta réponse : ")}
            {typo(retour.reponseChoisie)}
          </p>
        ) : null}
        <p className="quiz-feedback__explanation" data-testid="quiz-explanation">
          {typo(retour.explication)}
        </p>
        {retour.audioReponseUrl ? (
          <audio
            controls
            preload="none"
            src={retour.audioReponseUrl}
            aria-label="Écouter l'explication"
            className="quiz-audio"
          />
        ) : null}
        {retour.contenuLie ? (
          <Link href={retour.contenuLie.href} className="quiz-link" data-testid="quiz-read-more">
            En lire plus<VisuallyHidden>{typo(` : ${retour.contenuLie.titre}`)}</VisuallyHidden>
          </Link>
        ) : null}
      </section>
      <div className="quiz-avis">
        {avisSent ? (
          <p
            ref={sentRef}
            role="status"
            tabIndex={-1}
            className="quiz-avis__sent"
            data-testid="quiz-feedback-sent"
          >
            Merci, ton avis a bien été envoyé !
          </p>
        ) : (
          <Button
            variant="ghost"
            size="md"
            onClick={() => setAvisOpen(true)}
            aria-haspopup="dialog"
            data-testid="quiz-feedback-open"
          >
            Donner son avis
          </Button>
        )}
      </div>
      <form action={dispatch} className="quiz-actions">
        <Intent value="suivant" />
        <input type="hidden" name="gagnes" value={last ? gagnes : 0} />
        <Button type="submit" block loading={pending} onClick={onNext} data-testid="quiz-next">
          {last ? "Voir mon résultat" : "Suivant"}
        </Button>
      </form>
      <AvisDialog
        open={avisOpen}
        questionId={retour.questionId}
        action={avisAction}
        onClose={() => setAvisOpen(false)}
        onSent={() => {
          setAvisOpen(false);
          setAvisSent(true);
        }}
      />
    </div>
  );
}

function ResultScreen({
  resultat,
  dispatch,
  pending,
}: {
  resultat: Resultat;
  dispatch: Dispatch;
  pending: boolean;
}) {
  const bravo = resultat.issue !== "presque";
  return (
    <div className="quiz-screen quiz-result" data-testid="quiz-result" data-issue={resultat.issue}>
      <div className="quiz-result__head">
        <h1 id={HEADING_ID} tabIndex={-1} className="tmp-title-xl quiz-heading">
          {typo(bravo ? "Bravo !" : "Presque !")}
        </h1>
        <Underline align="center" />
      </div>
      <p className="quiz-result__message" data-testid="quiz-result-message">
        {resultat.issue === "bravo"
          ? typo("Tu as gagné assez de points pour recevoir ta box gratuitement !")
          : resultat.issue === "presque"
            ? typo(
                `Il te manque encore ${resultat.manquants} points pour pouvoir recevoir ta box gratuite.`,
              )
            : typo("Ton score s'élève à")}
      </p>
      <div className="quiz-result__points" data-testid="quiz-result-points">
        <PointsPill points={resultat.solde} size="lg" />
      </div>
      {resultat.gagnes > 0 ? (
        <p className="quiz-result__gain">
          {typo(`Tu as gagné ${resultat.gagnes} points pendant ce quiz.`)}
        </p>
      ) : null}
      {resultat.issue === "hors_age" ? (
        <div data-testid="quiz-result-age">
          <Alert tone="info">Les box sont réservées aux 11 – 24 ans.</Alert>
        </div>
      ) : null}
      <div className="quiz-actions">
        {resultat.issue === "bravo" ? (
          <LinkButton href="/commande" linkComponent={Link} block data-testid="quiz-order">
            Commander
          </LinkButton>
        ) : (
          <form action={dispatch}>
            <Intent value="commencer" />
            <Button type="submit" block loading={pending} data-testid="quiz-restart">
              Recommencer
            </Button>
          </form>
        )}
        <LinkButton
          href="/"
          variant={resultat.issue === "bravo" ? "ghost" : "secondary"}
          linkComponent={Link}
          block
          data-testid="quiz-other-theme"
        >
          Choisir un autre thème
        </LinkButton>
      </div>
    </div>
  );
}
