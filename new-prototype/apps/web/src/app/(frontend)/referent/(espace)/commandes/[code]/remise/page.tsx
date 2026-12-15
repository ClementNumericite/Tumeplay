import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HandOverForm } from "@/components/referent/HandOverForm";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { getOrder, handOverOptions, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Remettre la box" };

type Props = { params: Promise<{ code: string }> };

export default async function RemisePage({ params }: Props) {
  const referent = await requireReferent();
  const commande = await getOrder(referent.id, decodeURIComponent((await params).code));
  if (!commande) notFound();
  const retour = `/referent/commandes/${encodeURIComponent(commande.code)}`;
  if (!commande.actions.remettre) redirect(retour);
  const { boxes, produits } = await handOverOptions();
  const resume = commande.produits.map((p) =>
    p.quantite > 1 ? `${p.quantite} × ${p.nom}` : p.nom,
  );
  return (
    <ContentColumn data-testid="referent-handover">
      <PageTitle
        title="Remettre la box"
        back={{ href: retour, label: `Commande ${commande.code}` }}
        intro={`Commande ${commande.code} · ${commande.box.titre}`}
      />
      <HandOverForm
        code={commande.code}
        boxCommandee={`${commande.box.titre} : ${resume.join(", ")}`}
        boxes={boxes}
        produits={produits}
      />
    </ContentColumn>
  );
}
