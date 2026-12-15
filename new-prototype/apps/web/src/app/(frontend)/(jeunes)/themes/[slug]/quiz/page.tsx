import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { QuizRunner } from "@/components/quiz/QuizRunner";
import { getQuizPage } from "@/server/quiz";
import { avisAction, quizAction } from "./actions";
import { screenOf } from "./screen";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const loadPage = cache((slug: string) => getQuizPage(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await loadPage((await params).slug);
  return { title: page ? `Quiz : ${page.theme.titre}` : "Quiz" };
}

export default async function QuizPage({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = await loadPage(slug);
  if (!page) notFound();
  const modifierAge = query.age === "modifier";
  const initial = screenOf(page, modifierAge);
  return (
    <QuizRunner
      key={modifierAge ? "age" : "quiz"}
      theme={page.theme}
      initial={initial}
      action={quizAction.bind(null, page.theme.slug)}
      avisAction={avisAction}
    />
  );
}
