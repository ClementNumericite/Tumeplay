import { Card, typo } from "@repo/ui";
import { FormActions, PageTitle } from "@/components/shell";
import type { CommandeVue } from "@/server/commandes/service";
import { BoutonConfirmer } from "./BoutonConfirmer";
import { creneauLibelle, LIBELLES_LANGUE } from "./format";

export interface CommandeAConfirmerProps {
  commande: CommandeVue;
  confirmer: () => Promise<void>;
}

/** The SMS link's page before confirmation: a short recap and one explicit button (a POST). */
export function CommandeAConfirmer({ commande, confirmer }: CommandeAConfirmerProps) {
  return (
    <div className="tmp-commande-ok" data-testid="commande-a-confirmer">
      <PageTitle
        align="center"
        title={typo("Confirme ta commande")}
        intro={typo(
          "Vérifie ta box, le lieu et le créneau, puis confirme. Ton code de retrait s'affichera juste après.",
        )}
      />
      <Card className="tmp-commande-ok__details" data-testid="commande-a-confirmer-details">
        <dl className="tmp-commande-recap__list">
          <div>
            <dt>Ta box</dt>
            <dd>
              <strong>{typo(commande.box.titre)}</strong>
              {commande.langueLivret ? (
                <span>{typo(`Livret : ${LIBELLES_LANGUE[commande.langueLivret]}`)}</span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt>Où</dt>
            <dd>
              <strong>{typo(commande.referent.structure)}</strong>
              {commande.referent.adresse ? <span>{typo(commande.referent.adresse)}</span> : null}
            </dd>
          </div>
          <div>
            <dt>Quand</dt>
            <dd>{creneauLibelle(commande.creneau.debut, commande.creneau.fin)}</dd>
          </div>
        </dl>
      </Card>
      <FormActions>
        <form action={confirmer}>
          <BoutonConfirmer />
        </form>
      </FormActions>
    </div>
  );
}
