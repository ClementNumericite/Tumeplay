import { LinkButton, TextField } from "@repo/ui";
import Link from "next/link";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { FormActions } from "@/components/shell/FormActions";
import { PageTitle } from "@/components/shell/PageTitle";
import { Section } from "@/components/shell/Section";
import { PointsDemo } from "./points-demo";

export default function HomePage() {
  return (
    <ContentColumn data-testid="home-placeholder">
      <PageTitle
        back={{ href: "/" }}
        title="Choisis le mode de retrait"
        intro={
          <>
            <p>
              Choisis le référent chez qui tu souhaites retirer ta box. Le référent est là pour
              t'écouter et répondre à tes questions. Pas de panique, 100% confidentialité, 0% stress
              !
            </p>
            <p>
              Les référents en milieu scolaire sont uniquement accessibles aux élèves de ces
              établissements.
            </p>
          </>
        }
      />
      <FormActions>
        <LinkButton href="/commande/referent" linkComponent={Link}>
          Chez un référent
        </LinkButton>
        <PointsDemo />
      </FormActions>
      <Section
        title="Complète tes informations"
        description="Page temporaire : le site jeunes arrive bientôt."
        className="mt-10"
      >
        <TextField label="Prénom" name="prenom" placeholder="Ton prénom" required />
        <TextField
          label="Numéro de téléphone"
          name="telephone"
          type="tel"
          placeholder="06 94 12 34 56"
          description="Tu recevras un SMS pour confirmer ta commande."
          required
        />
        <FormActions
          sticky
          note={
            <p className="tmp-mention">
              * Champs obligatoires pour le suivi et la réception de ta commande
            </p>
          }
        >
          <LinkButton href="/commande/recapitulatif" linkComponent={Link} block>
            Suivant
          </LinkButton>
        </FormActions>
      </Section>
    </ContentColumn>
  );
}
