import "@/components/contenus/contenus.css";
import { EmptyState, typo } from "@repo/ui";
import type { Metadata } from "next";
import { LieuCard, ReferentCard } from "@/components/contenus/LieuCard";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { Section } from "@/components/shell/Section";
import { getLieuxUtiles } from "@/server/contenus";

export const metadata: Metadata = { title: "Lieux utiles" };

export default async function LieuxUtilesPage() {
  const groupes = await getLieuxUtiles();
  return (
    <ContentColumn width="wide" data-testid="lieux">
      <PageTitle
        back={{ href: "/", label: "Retour à l'accueil" }}
        title="Lieux utiles"
        intro={typo(
          "Trouve près de chez toi un lieu pour poser tes questions, te faire dépister ou être écouté·e. Les points de retrait des box sont aussi là pour t'écouter, en toute confidentialité.",
        )}
      />
      {groupes.length === 0 ? (
        <EmptyState title="Aucun lieu pour le moment" headingLevel={2}>
          {typo("La liste des lieux utiles est en cours de préparation.")}
        </EmptyState>
      ) : (
        groupes.map((groupe) => (
          <Section
            key={groupe.commune?.id ?? "partout"}
            title={groupe.commune ? typo(groupe.commune.nom) : "Partout en Guyane"}
            data-testid="lieux-commune"
          >
            <ul className="tmp-lieux__list">
              {groupe.referents.map((referent) => (
                <ReferentCard key={`r-${referent.id}`} referent={referent} />
              ))}
              {groupe.lieux.map((lieu) => (
                <LieuCard key={`l-${lieu.id}`} lieu={lieu} />
              ))}
            </ul>
          </Section>
        ))
      )}
    </ContentColumn>
  );
}
