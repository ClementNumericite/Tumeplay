import "@/components/commande/commande.css";
import { EmptyState, PointsPill, Stepper, formatPoints, typo } from "@repo/ui";
import type { Metadata } from "next";
import { AccesRefuse } from "@/components/commande/AccesRefuse";
import { BoxChooser } from "@/components/commande/BoxChooser";
import { ETAPES_COMMANDE } from "@/components/commande/format";
import { ContentColumn, PageTitle } from "@/components/shell";
import { listBoxes } from "@/server/commandes";
import { choisirBoxAction } from "./actions";
import { tunnel } from "./contexte";

export const metadata: Metadata = { title: "Commande ta box" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CommandePage({ searchParams }: Props) {
  const etape = await tunnel("box");
  if (!("panier" in etape)) {
    const { titre, message, code } = etape.acces;
    return (
      <ContentColumn>
        <AccesRefuse titre={titre} message={message} code={code} />
      </ContentColumn>
    );
  }
  const { acces, panier } = etape;
  const boxes = await listBoxes(acces.session.trancheAge);
  const ouverte = Number((await searchParams).box) || undefined;
  return (
    <ContentColumn width="wide" data-testid="commande-choix">
      <div className="tmp-commande-head">
        <Stepper steps={ETAPES_COMMANDE} current={1} />
        <PageTitle
          back={{ href: "/", label: typo("Retour à l'accueil") }}
          title={typo("Commande ta box gratuitement !")}
          intro={
            <>
              <p>
                {typo(
                  `Super ! Tu as ${formatPoints(acces.session.points)} points, choisis une de nos box pour en apprendre plus et passer à l'action en toute sécurité !`,
                )}
              </p>
              <PointsPill points={acces.session.points} size="lg" className="tmp-commande-pill" />
            </>
          }
        />
      </div>
      {boxes.length === 0 ? (
        <EmptyState title="Aucune box disponible" headingLevel={2}>
          {typo("Il n'y a pas de box à commander pour le moment. Reviens bientôt !")}
        </EmptyState>
      ) : (
        <BoxChooser boxes={boxes} action={choisirBoxAction} initial={panier} ouverte={ouverte} />
      )}
    </ContentColumn>
  );
}
