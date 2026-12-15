import { EmptyState, LinkButton } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { Section } from "@/components/shell/Section";

export const metadata: Metadata = { title: "Tableau de bord" };

export default function TableauDeBordPage() {
  return (
    <ContentColumn width="wide" data-testid="referent-dashboard-placeholder">
      <PageTitle
        title="Tableau de bord"
        intro="Page temporaire : les commandes de votre structure apparaîtront ici."
      />
      <Section title="Aujourd'hui" description="Retraits prévus aujourd'hui.">
        <EmptyState title="Aucun retrait prévu aujourd'hui" headingLevel={3}>
          Les commandes confirmées pour vos créneaux du jour s'afficheront ici.
        </EmptyState>
      </Section>
      <Section
        title="À venir"
        actions={
          <LinkButton href="/referent/creneaux" linkComponent={Link} variant="secondary" size="md">
            Gérer mes créneaux
          </LinkButton>
        }
      >
        <EmptyState title="Aucune commande à venir" headingLevel={3} />
      </Section>
    </ContentColumn>
  );
}
