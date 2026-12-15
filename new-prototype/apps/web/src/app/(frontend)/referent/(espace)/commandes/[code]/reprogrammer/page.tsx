import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RescheduleForm } from "@/components/referent/RescheduleForm";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { getOrder, listFreeSlots, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Reprogrammer" };

type Props = { params: Promise<{ code: string }> };

export default async function ReprogrammerPage({ params }: Props) {
  const referent = await requireReferent();
  const commande = await getOrder(referent.id, decodeURIComponent((await params).code));
  if (!commande) notFound();
  const retour = `/referent/commandes/${encodeURIComponent(commande.code)}`;
  if (!commande.actions.reprogrammer) redirect(retour);
  const creneaux = await listFreeSlots(referent.id);
  return (
    <ContentColumn data-testid="referent-reschedule">
      <PageTitle
        title="Reprogrammer le retrait"
        back={{ href: retour, label: `Commande ${commande.code}` }}
        intro={typo(`Créneau manqué : ${commande.creneau}.`)}
      />
      <RescheduleForm code={commande.code} creneaux={creneaux} />
    </ContentColumn>
  );
}
