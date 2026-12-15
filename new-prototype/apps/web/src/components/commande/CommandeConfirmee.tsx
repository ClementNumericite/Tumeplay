import { Alert, Button, Card, LinkButton, typo } from "@repo/ui";
import Link from "next/link";
import { FormActions, PageTitle } from "@/components/shell";
import type { CommandeVue } from "@/server/commandes/service";
import { FocusOnMount } from "./FocusOnMount";
import { articleLibelle, creneauLibelle, LIBELLES_LANGUE } from "./format";

export interface CommandeConfirmeeProps {
  commande: CommandeVue;
  /** Page address without the cancellation step. */
  base: string;
  /** Shows the cancellation confirmation instead of the actions. */
  annulation: boolean;
  annuler: () => Promise<void>;
}

export function CommandeConfirmee({ commande, base, annulation, annuler }: CommandeConfirmeeProps) {
  const nonVenu = commande.statut === "non_venu";
  const rembourse = commande.statut === "confirmee";
  return (
    <div className="tmp-commande-ok" data-testid="commande-confirmee">
      <PageTitle
        align="center"
        title={typo(
          nonVenu ? "Ta box t'attend toujours" : "Ta commande a bien été prise en compte !",
        )}
        intro={
          nonVenu
            ? typo("Tu n'as pas pu venir ? Ton référent peut te proposer un autre créneau.")
            : undefined
        }
      />
      <div className="tmp-commande-code">
        <p className="tmp-commande-code__label">Ton code de retrait</p>
        <p className="tmp-commande-code__value" data-testid="commande-code">
          {commande.code}
        </p>
        <p className="tmp-commande-code__hint">{typo("Montre ce code à ton référent")}</p>
      </div>
      <Card className="tmp-commande-ok__details" data-testid="commande-confirmee-details">
        <dl className="tmp-commande-recap__list">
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
          <div>
            <dt>Ta box</dt>
            <dd>
              <strong>{typo(commande.box.titre)}</strong>
              {commande.langueLivret ? (
                <span>{typo(`Livret : ${LIBELLES_LANGUE[commande.langueLivret]}`)}</span>
              ) : null}
              <ul className="tmp-commande-articles">
                {commande.articles.map((article) => (
                  <li key={article.nom}>{articleLibelle(article)}</li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      </Card>
      <p className="tmp-title-m tmp-commande-ok__bye">{typo("À bientôt !")}</p>
      {annulation && commande.annulable ? (
        <section
          id="annulation"
          tabIndex={-1}
          aria-labelledby="annulation-titre"
          className="tmp-commande-annulation"
          data-testid="commande-annulation"
        >
          <FocusOnMount targetId="annulation" />
          <Alert tone="warning">
            <h2 id="annulation-titre" className="tmp-commande-annulation__title">
              {typo("Annuler ta commande ?")}
            </h2>
            <p>
              {typo(
                rembourse
                  ? "Ta place sera libérée pour quelqu'un d'autre et tes points te seront rendus."
                  : "Ta place sera libérée pour quelqu'un d'autre.",
              )}
            </p>
          </Alert>
          <FormActions>
            <form action={annuler}>
              <Button type="submit" block data-testid="commande-annulation-confirmer">
                Oui, annuler ma commande
              </Button>
            </form>
            <LinkButton
              href={base}
              linkComponent={Link}
              variant="secondary"
              block
              data-testid="commande-annulation-garder"
            >
              Non, garder ma commande
            </LinkButton>
          </FormActions>
        </section>
      ) : (
        <FormActions>
          <LinkButton href="/" linkComponent={Link} block data-testid="commande-fermer">
            Fermer
          </LinkButton>
          {commande.annulable ? (
            <LinkButton
              href={`${base}?annuler=1`}
              linkComponent={Link}
              variant="ghost"
              data-testid="commande-annuler"
            >
              Annuler ma commande
            </LinkButton>
          ) : null}
        </FormActions>
      )}
    </div>
  );
}
