import "@/components/contenus/contenus.css";
import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { getStatistiques } from "@/server/contenus";

export const metadata: Metadata = { title: "Statistiques" };

const nombre = new Intl.NumberFormat("fr-FR");

function Bloc({
  titre,
  semaine,
  total,
  variant,
  testId,
}: {
  titre: string;
  semaine: number;
  total: number;
  variant: "utilisateurs" | "box";
  testId: string;
}) {
  return (
    <section
      className={`tmp-stats__block tmp-stats__block--${variant}`}
      aria-label={titre}
      data-testid={testId}
    >
      <h2 className="tmp-stats__title">{titre}</h2>
      <dl className="tmp-stats__figures">
        <div className="tmp-stats__figure">
          <dt>cette semaine</dt>
          <dd data-testid={`${testId}-semaine`}>{nombre.format(semaine)}</dd>
        </div>
        <div className="tmp-stats__figure">
          <dt>en tout</dt>
          <dd data-testid={`${testId}-total`}>{nombre.format(total)}</dd>
        </div>
      </dl>
    </section>
  );
}

export default async function StatistiquesPage() {
  const stats = await getStatistiques();
  return (
    <ContentColumn data-testid="statistiques">
      <PageTitle
        back={{ href: "/", label: "Retour à l'accueil" }}
        title={typo("La vie de l'application")}
      />
      <div className="tmp-stats">
        <Bloc
          titre="Utilisateurs"
          semaine={stats.utilisateurs.semaine}
          total={stats.utilisateurs.total}
          variant="utilisateurs"
          testId="stats-utilisateurs"
        />
        <Bloc
          titre="Box remises"
          semaine={stats.boxRemises.semaine}
          total={stats.boxRemises.total}
          variant="box"
          testId="stats-box"
        />
      </div>
      <p className="tmp-stats__note">
        {typo(
          "Chiffres anonymes : nombre de visiteurs ayant commencé à jouer et de box remises par les référents, depuis le lundi pour « cette semaine ». Mis à jour tous les quarts d'heure.",
        )}
      </p>
    </ContentColumn>
  );
}
