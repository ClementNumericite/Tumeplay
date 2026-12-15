import "@/components/commande/commande.css";
import { IconAlert, IconCheck, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { CommandeConfirmee } from "@/components/commande/CommandeConfirmee";
import { ContentColumn, StatusScreen } from "@/components/shell";
import { confirmOrder, MESSAGES } from "@/server/commandes";
import { annulerParLienAction } from "./actions";

export const metadata: Metadata = {
  title: "Ta commande",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = {
  params: Promise<{ jeton: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const SUITES: Record<string, { href: string; libelle: string }> = {
  lien_expire: { href: "/commande", libelle: "Refaire ma commande" },
  points_insuffisants: { href: "/", libelle: "Répondre aux quiz" },
  commande_annulee: { href: "/commande", libelle: "Refaire une commande" },
};

export default async function LienCommandePage({ params, searchParams }: Props) {
  const [{ jeton }, query] = await Promise.all([params, searchParams]);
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
              ? "Ta place a été libérée et tes points t'ont été rendus."
              : "Ta place a été libérée.",
          )}
        </StatusScreen>
      </ContentColumn>
    );
  }
  const result = await confirmOrder(jeton);
  if (!result.ok) {
    const suite = SUITES[result.code] ?? { href: "/", libelle: "Retour à l'accueil" };
    return (
      <ContentColumn>
        <StatusScreen
          title={typo(result.code === "lien_invalide" ? "Lien introuvable" : "Oups !")}
          icon={<IconAlert />}
          actions={
            <LinkButton
              href={suite.href}
              linkComponent={Link}
              block
              data-testid="commande-lien-suite"
            >
              {typo(suite.libelle)}
            </LinkButton>
          }
          data-testid="commande-lien-erreur"
        >
          {typo(result.message)}
        </StatusScreen>
      </ContentColumn>
    );
  }
  const erreur = query.erreur === "creneau_passe" ? MESSAGES.creneauPasse : null;
  return (
    <ContentColumn data-testid="commande-lien">
      {erreur ? (
        <p className="tmp-commande-erreur" role="alert">
          {typo(erreur)}
        </p>
      ) : null}
      <CommandeConfirmee
        commande={result.commande}
        base={`/c/${jeton}`}
        annulation={query.annuler === "1"}
        annuler={annulerParLienAction.bind(null, jeton)}
      />
    </ContentColumn>
  );
}
