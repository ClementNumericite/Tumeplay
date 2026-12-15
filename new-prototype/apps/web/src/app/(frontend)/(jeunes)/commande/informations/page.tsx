import "@/components/commande/commande.css";
import { Stepper, typo } from "@repo/ui";
import type { Metadata } from "next";
import { ETAPES_COMMANDE } from "@/components/commande/format";
import { InformationsForm } from "@/components/commande/InformationsForm";
import { ContentColumn, PageTitle } from "@/components/shell";
import { listCommunes, listQuartiers } from "@/server/commandes";
import { informationsAction } from "../actions";
import { tunnel } from "../contexte";

export const metadata: Metadata = { title: "Tes informations" };

export default async function InformationsPage() {
  const etape = await tunnel("informations");
  if (!("panier" in etape)) return null;
  const [communes, quartiers] = await Promise.all([listCommunes(), listQuartiers()]);
  return (
    <ContentColumn data-testid="commande-informations">
      <div className="tmp-commande-head">
        <Stepper steps={ETAPES_COMMANDE} current={4} />
        <PageTitle
          back={{ href: "/commande/referent", label: "Retour au choix du référent" }}
          title="Complète tes informations"
          intro={typo(
            "Pas d'adresse ni d'e-mail : ton prénom et ton numéro servent seulement au suivi de ta commande. Ils sont effacés après la remise de ta box.",
          )}
        />
      </div>
      <InformationsForm
        communes={communes}
        quartiers={quartiers}
        initial={{ communeId: etape.panier.communeId, quartierId: etape.panier.quartierId }}
        action={informationsAction}
      />
    </ContentColumn>
  );
}
