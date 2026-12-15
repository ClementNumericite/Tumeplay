import "@/components/contenus/contenus.css";
import { EmptyState, LinkButton, typo } from "@repo/ui";
import Link from "next/link";
import { LieuxBanner } from "@/components/contenus/LieuxBanner";
import { ThemeCard } from "@/components/contenus/ThemeCard";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { getAccueil, getThemes } from "@/server/contenus";

export default async function AccueilPage() {
  const [accueil, themes] = await Promise.all([getAccueil(), getThemes()]);
  return (
    <ContentColumn width="wide" data-testid="home">
      <PageTitle
        title={typo(accueil.titre)}
        intro={accueil.intro ? typo(accueil.intro) : undefined}
        data-testid="home-title"
      />
      <section aria-label="Thèmes">
        {themes.length > 0 ? (
          <ul className="tmp-home__themes" data-testid="home-themes">
            {themes.map((theme, index) => (
              <ThemeCard key={theme.id} theme={theme} index={index} />
            ))}
          </ul>
        ) : (
          <EmptyState title="Les thèmes arrivent bientôt">
            {typo("Reviens un peu plus tard : de nouveaux contenus sont en préparation.")}
          </EmptyState>
        )}
      </section>
      <div className="tmp-home__more">
        <LieuxBanner />
        <LinkButton
          href="/bienvenue"
          linkComponent={Link}
          variant="ghost"
          size="md"
          data-testid="home-onboarding-link"
        >
          Revoir la présentation
        </LinkButton>
      </div>
    </ContentColumn>
  );
}
