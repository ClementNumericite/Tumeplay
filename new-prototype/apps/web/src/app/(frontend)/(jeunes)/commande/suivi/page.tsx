import "@/components/commande/commande.css";
import { IconCheck, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CommandeConfirmee } from "@/components/commande/CommandeConfirmee";
import { ContentColumn, StatusScreen } from "@/components/shell";
import { getActiveOrderForSession, MESSAGES } from "@/server/commandes";
import { annulerCommandeAction } from "../actions";

export const metadata: Metadata = { title: "Ma commande", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const ERREURS: Record<string, string> = {
  creneau_passe: MESSAGES.creneauPasse,
  introuvable: "Cette commande est introuvable ou déjà terminée.",
};

export default async function SuiviPage({ searchParams }: Props) {
  const query = await searchParams;
  if (query.annulee) {
    return (
      <ContentColumn>
        <StatusScreen
          title={typo("Ta commande a été annulée")}
          icon={<IconCheck />}
          actions={
            <LinkButton href="/" linkComponent={Link} block>
              {typo("Retour à l'accueil")}
            </LinkButton>
          }
          data-testid="commande-annulee"
        >
          {typo(
            query.annulee === "rendus"
              ? "Ta place a été libérée et tes points t'ont été rendus. Tu peux refaire une commande quand tu veux."
              : "Ta place a été libérée. Tu peux refaire une commande quand tu veux.",
          )}
        </StatusScreen>
      </ContentColumn>
    );
  }
  const commande = await getActiveOrderForSession();
  if (commande?.statut === "a_confirmer") redirect("/commande/confirmation");
  if (!commande) {
    return (
      <ContentColumn>
        <StatusScreen
          title={typo("Tu n'as pas de commande en cours")}
          actions={
            <LinkButton
              href="/commande"
              linkComponent={Link}
              block
              data-testid="commande-suivi-commander"
            >
              Commander une box
            </LinkButton>
          }
          data-testid="commande-suivi-vide"
        >
          {typo(
            "Une commande confirmée apparaît ici, sur le téléphone ou l'ordinateur où tu l'as passée.",
          )}
        </StatusScreen>
      </ContentColumn>
    );
  }
  const erreur = typeof query.erreur === "string" ? ERREURS[query.erreur] : undefined;
  return (
    <ContentColumn data-testid="commande-suivi">
      {erreur ? (
        <p className="tmp-commande-erreur" role="alert">
          {typo(erreur)}
        </p>
      ) : null}
      <CommandeConfirmee
        commande={commande}
        base="/commande/suivi"
        annulation={query.annuler === "1"}
        annuler={annulerCommandeAction}
      />
    </ContentColumn>
  );
}
