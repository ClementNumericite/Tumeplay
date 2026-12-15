import { Alert, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { OrderList } from "@/components/referent/OrderList";
import { OrderSearch } from "@/components/referent/OrderSearch";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { Section } from "@/components/shell/Section";
import { getDashboard, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function TableauDeBordPage() {
  const referent = await requireReferent();
  const tableau = await getDashboard(referent.id);
  const compteurs = [
    { id: "aujourdhui", label: typo("Aujourd'hui"), value: tableau.aujourdhui.length },
    { id: "a-venir", label: "À venir", value: tableau.aVenir.length },
    { id: "a-rappeler", label: "À rappeler", value: tableau.aRappeler.length },
    { id: "remises", label: "Remises (30 jours)", value: tableau.remisesRecentes.length },
  ];
  return (
    <ContentColumn width="wide" data-testid="referent-dashboard">
      <PageTitle title="Tableau de bord" intro="Les commandes à retirer dans votre structure." />

      <ul className="ref-counters" aria-label="Résumé" data-testid="referent-counters">
        {compteurs.map((compteur) => (
          <li key={compteur.id}>
            <a
              href={`#${compteur.id}`}
              className="ref-counter"
              data-testid={`referent-counter-${compteur.id}`}
            >
              <span className="ref-counter__value">{compteur.value}</span>
              <span className="ref-counter__label">{typo(compteur.label)}</span>
            </a>
          </li>
        ))}
      </ul>

      {tableau.stockBas.length > 0 ? (
        <div className="mt-6" data-testid="referent-low-stock">
          <Alert
            tone="warning"
            title="Stock bas"
            action={
              <LinkButton href="/referent/stock" linkComponent={Link} size="md" variant="secondary">
                Mettre à jour le stock
              </LinkButton>
            }
          >
            <ul className="ref-bullets">
              {tableau.stockBas.map((ligne) => (
                <li key={ligne.produit}>
                  {typo(`${ligne.produit} : ${ligne.quantite} (seuil ${ligne.seuil})`)}
                </li>
              ))}
            </ul>
          </Alert>
        </div>
      ) : null}

      <Section title="Rechercher une commande" className="mt-10">
        <OrderSearch />
      </Section>

      <Section
        id="aujourdhui"
        title={typo("Aujourd'hui")}
        description={typo(
          "Retraits prévus aujourd'hui, et ceux des jours passés non encore traités.",
        )}
      >
        <OrderList
          commandes={tableau.aujourdhui}
          vide="Aucun retrait prévu aujourd'hui."
          testId="referent-today"
        />
      </Section>

      <Section
        id="a-venir"
        title="À venir"
        actions={
          <LinkButton href="/referent/creneaux" linkComponent={Link} variant="secondary" size="md">
            Gérer mes créneaux
          </LinkButton>
        }
      >
        <OrderList
          commandes={tableau.aVenir}
          vide="Aucune commande à venir."
          testId="referent-upcoming"
        />
      </Section>

      <Section
        id="a-rappeler"
        title="À rappeler"
        description={typo(
          "Les jeunes qui ne sont pas venus : appelez-les pour proposer un nouveau créneau.",
        )}
      >
        <OrderList
          commandes={tableau.aRappeler}
          vide="Personne à rappeler."
          testId="referent-callbacks"
        />
      </Section>

      <Section
        id="remises"
        title="Remises récentes"
        description="Les 10 dernières remises des 30 derniers jours."
      >
        <OrderList
          commandes={tableau.remisesRecentes}
          vide="Aucune remise ces 30 derniers jours."
          testId="referent-handed-over"
          date="remise"
        />
      </Section>
    </ContentColumn>
  );
}
