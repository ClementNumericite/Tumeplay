import "@/components/commande/commande.css";
import { LinkButton, Stepper, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { ETAPES_COMMANDE } from "@/components/commande/format";
import { ContentColumn, FormActions, PageTitle } from "@/components/shell";
import { tunnel } from "../contexte";

export const metadata: Metadata = { title: "Mode de retrait" };

export default async function RetraitPage() {
  await tunnel("retrait");
  return (
    <ContentColumn data-testid="commande-retrait">
      <div className="tmp-commande-head">
        <Stepper steps={ETAPES_COMMANDE} current={2} />
        <PageTitle
          back={{ href: "/commande", label: "Retour au choix de la box" }}
          title="Choisis le mode de retrait"
          intro={
            <>
              <p>
                {typo(
                  "Choisis le référent chez qui tu souhaites retirer ta box. Le référent est là pour t'écouter et répondre à tes questions. Il te proposera un petit entretien la première fois que tu iras le voir. Pas de panique, 100% confidentialité, 0% stress !",
                )}
              </p>
              <p className="tmp-mention">
                {typo(
                  "Les référents en milieu scolaire sont uniquement accessibles aux élèves de ces établissements.",
                )}
              </p>
            </>
          }
        />
      </div>
      <FormActions>
        <LinkButton
          href="/commande/referent"
          linkComponent={Link}
          block
          data-testid="commande-retrait-referent"
        >
          Chez un référent
        </LinkButton>
      </FormActions>
    </ContentColumn>
  );
}
