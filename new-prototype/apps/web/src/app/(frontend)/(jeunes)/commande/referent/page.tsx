import "@/components/commande/commande.css";
import { Stepper } from "@repo/ui";
import type { Metadata } from "next";
import { ETAPES_COMMANDE } from "@/components/commande/format";
import { ReferentPicker } from "@/components/commande/ReferentPicker";
import { ContentColumn, PageTitle } from "@/components/shell";
import { listCommunes, listReferents } from "@/server/commandes";
import { choisirCreneauAction } from "../actions";
import { tunnel } from "../contexte";

export const metadata: Metadata = { title: "Choisis ton référent" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ReferentPage({ searchParams }: Props) {
  const etape = await tunnel("referent");
  if (!("panier" in etape)) return null;
  const { acces, panier } = etape;
  const [referents, communes, query] = await Promise.all([
    listReferents(acces.parametres),
    listCommunes(),
    searchParams,
  ]);
  const demande = Number(query.referent);
  const referentId = referents.some((r) => r.id === demande) ? demande : panier.referentId;
  return (
    <ContentColumn data-testid="commande-referent">
      <div className="tmp-commande-head">
        <Stepper steps={ETAPES_COMMANDE} current={3} />
        <PageTitle
          back={{ href: "/commande/retrait", label: "Retour au mode de retrait" }}
          title="Choisis ton référent"
          intro="Choisis le lieu où tu iras chercher ta box, puis le créneau qui te convient."
        />
      </div>
      <ReferentPicker
        referents={referents}
        communes={communes}
        horizonJours={acces.parametres.horizonCreneauxJours}
        initial={{
          communeId: panier.communeId,
          referentId,
          creneauCle: referentId === panier.referentId ? panier.creneauCle : undefined,
        }}
        action={choisirCreneauAction}
      />
    </ContentColumn>
  );
}
