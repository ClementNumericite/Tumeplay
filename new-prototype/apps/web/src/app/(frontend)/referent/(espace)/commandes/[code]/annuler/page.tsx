import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CancelForm } from "@/components/referent/CancelForm";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { getOrder, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Annuler la commande" };

type Props = { params: Promise<{ code: string }> };

export default async function AnnulerPage({ params }: Props) {
  const referent = await requireReferent();
  const commande = await getOrder(referent.id, decodeURIComponent((await params).code));
  if (!commande) notFound();
  const retour = `/referent/commandes/${encodeURIComponent(commande.code)}`;
  if (!commande.actions.annuler) redirect(retour);
  return (
    <ContentColumn data-testid="referent-cancel">
      <PageTitle
        title="Annuler la commande"
        back={{ href: retour, label: `Commande ${commande.code}` }}
        intro={typo(
          `Commande ${commande.code} · ${commande.creneau}. Le jeune recevra un SMS. S'il avait dépensé des points, ils lui seront rendus.`,
        )}
      />
      <CancelForm code={commande.code} />
    </ContentColumn>
  );
}
