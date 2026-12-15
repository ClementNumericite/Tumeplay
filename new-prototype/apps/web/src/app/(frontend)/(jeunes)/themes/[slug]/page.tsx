import "@/components/contenus/contenus.css";
import { EmptyState, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContenuCard } from "@/components/contenus/ContenuCard";
import { FocusFromHash } from "@/components/contenus/FocusFromHash";
import { SoundButton } from "@/components/contenus/SoundButton";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { FormActions } from "@/components/shell/FormActions";
import { PageTitle } from "@/components/shell/PageTitle";
import { getThemePage, visibleContenus } from "@/server/contenus";
import { getSession } from "@/server/session";

const CONTENUS_PAR_PAGE = 100;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ afficher?: string | string[] }>;
};

function shownCount(raw: string | string[] | undefined, total: number): number {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(value) || value <= CONTENUS_PAR_PAGE)
    return Math.min(total, CONTENUS_PAR_PAGE);
  return Math.min(total, Math.ceil(value / CONTENUS_PAR_PAGE) * CONTENUS_PAR_PAGE);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getThemePage((await params).slug);
  return { title: page ? page.theme.titre : "Thème introuvable" };
}

export default async function ThemePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [page, session, { afficher }] = await Promise.all([
    getThemePage(slug),
    getSession(),
    searchParams,
  ]);
  if (!page) notFound();

  const { theme } = page;
  const contenus = visibleContenus(page.contenus, session?.trancheAge ?? null);
  const shown = shownCount(afficher, contenus.length);
  const next = contenus[shown];

  return (
    <ContentColumn width="wide" className="tmp-theme" data-testid="theme">
      <noscript>
        <style>
          {
            ".tmp-expandable__text.is-collapsed{max-height:none;mask-image:none}.tmp-expandable__toggle{display:none!important}"
          }
        </style>
      </noscript>
      {theme.quizDisponible ? (
        <a href="#theme-quiz" className="tmp-skip-link" data-testid="theme-skip-to-quiz">
          Aller directement au quiz
        </a>
      ) : null}
      <PageTitle
        back={{ href: "/", label: "Retour à l'accueil" }}
        title={typo(theme.titre)}
        aside={theme.audio ? <SoundButton src={theme.audio.url} label={theme.titre} /> : undefined}
        intro={theme.description ? typo(theme.description) : undefined}
        data-testid="theme-title"
      />
      {contenus.length > 0 ? (
        <>
          <p className="tmp-theme__count" data-testid="theme-count">
            {contenus.length > shown
              ? `${shown} contenus affichés sur ${contenus.length}`
              : `${contenus.length} contenu${contenus.length > 1 ? "s" : ""}`}
          </p>
          <ul className="tmp-contenus" data-testid="theme-contenus">
            {contenus.slice(0, shown).map((contenu, index) => (
              <li key={contenu.id}>
                <ContenuCard contenu={contenu} index={index} />
              </li>
            ))}
          </ul>
          <FocusFromHash />
          {next ? (
            <div className="tmp-theme__more">
              <LinkButton
                href={`/themes/${theme.slug}?afficher=${shown + CONTENUS_PAR_PAGE}#contenu-${next.id}`}
                linkComponent={Link}
                variant="secondary"
                data-testid="theme-more"
              >
                Voir plus de contenus
              </LinkButton>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState title="Pas encore de contenu" headingLevel={2}>
          {typo(
            "Les contenus de ce thème arrivent bientôt. Tu peux déjà explorer les autres thèmes !",
          )}
        </EmptyState>
      )}
      {theme.quizDisponible ? (
        <FormActions sticky>
          <LinkButton
            href={`/themes/${theme.slug}/quiz`}
            linkComponent={Link}
            id="theme-quiz"
            data-testid="theme-quiz-link"
          >
            Répondre au quiz
          </LinkButton>
        </FormActions>
      ) : null}
    </ContentColumn>
  );
}
