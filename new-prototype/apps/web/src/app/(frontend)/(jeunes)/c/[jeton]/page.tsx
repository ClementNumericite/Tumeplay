import "@/components/commande/commande.css";
import { IconAlert, IconCheck, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { CommandeAConfirmer } from "@/components/commande/CommandeAConfirmer";
import { CommandeConfirmee } from "@/components/commande/CommandeConfirmee";
import { ContentColumn, StatusScreen } from "@/components/shell";
import { getOrderByToken, MESSAGES } from "@/server/commandes";
import { annulerParLienAction, confirmerParLienAction } from "./actions";

export const metadata: Metadata = {
  title: "Ta commande",
  robots: { index: false, follow: false },
  // Not "no-referrer": browsers then send `Origin: null` with a plain form post, which Next refuses.
  referrer: "same-origin",
};

type Props = {
  params: Promise<{ jeton: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Echec = { titre: string; message: string; href: string; libelle: string };

const ACCUEIL = { href: "/", libelle: "Retour à l'accueil" };
const REFAIRE = { href: "/commande", libelle: "Refaire ma commande" };

const ECHECS: Record<string, Echec> = {
  lien_invalide: { titre: "Lien introuvable", message: MESSAGES.lienInvalide, ...ACCUEIL },
  lien_expire: { titre: "Lien expiré", message: MESSAGES.lienExpire, ...REFAIRE },
  points_insuffisants: {
    titre: "Oups !",
    message: MESSAGES.pointsConfirmation,
    href: "/",
    libelle: "Répondre aux quiz",
  },
  commande_annulee: { titre: "Oups !", message: MESSAGES.commandeAnnulee, ...REFAIRE },
  commande_remise: { titre: "Oups !", message: MESSAGES.commandeRemise, ...ACCUEIL },
  commande_expiree: { titre: "Oups !", message: MESSAGES.commandeExpiree, ...REFAIRE },
};

const ECHEC_DU_STATUT: Record<string, Echec | undefined> = {
  annulee: ECHECS.commande_annulee,
  remise: ECHECS.commande_remise,
  expiree: ECHECS.commande_expiree,
};

function EcranEchec({ echec }: { echec: Echec }) {
  const introuvable = echec === ECHECS.lien_invalide;
  return (
    <ContentColumn>
      <StatusScreen
        title={typo(echec.titre)}
        icon={<IconAlert />}
        actions={
          <>
            <LinkButton
              href={echec.href}
              linkComponent={Link}
              block
              data-testid="commande-lien-suite"
            >
              {typo(echec.libelle)}
            </LinkButton>
            {introuvable ? (
              <LinkButton
                href="/commande/suivi"
                linkComponent={Link}
                variant="ghost"
                data-testid="commande-lien-suivi"
              >
                Voir ma commande en cours
              </LinkButton>
            ) : null}
          </>
        }
        data-testid="commande-lien-erreur"
      >
        {typo(echec.message)}
      </StatusScreen>
    </ContentColumn>
  );
}

/** Opening the SMS link only displays: confirming takes the young person's own tap (a POST). */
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
  const echecConfirmation = typeof query.erreur === "string" ? ECHECS[query.erreur] : undefined;
  if (echecConfirmation) return <EcranEchec echec={echecConfirmation} />;

  const commande = await getOrderByToken(jeton);
  if (!commande) return <EcranEchec echec={ECHECS.lien_invalide as Echec} />;
  if (commande.statut === "a_confirmer") {
    if (commande.lienExpire) return <EcranEchec echec={ECHECS.lien_expire as Echec} />;
    return (
      <ContentColumn data-testid="commande-lien">
        <CommandeAConfirmer
          commande={commande}
          confirmer={confirmerParLienAction.bind(null, jeton)}
        />
      </ContentColumn>
    );
  }
  const echecStatut = ECHEC_DU_STATUT[commande.statut];
  if (echecStatut) return <EcranEchec echec={echecStatut} />;

  const erreur = query.erreur === "creneau_passe" ? MESSAGES.creneauPasse : null;
  return (
    <ContentColumn data-testid="commande-lien">
      {erreur ? (
        <p className="tmp-commande-erreur" role="alert">
          {typo(erreur)}
        </p>
      ) : null}
      <CommandeConfirmee
        commande={commande}
        base={`/c/${jeton}`}
        annulation={query.annuler === "1"}
        annuler={annulerParLienAction.bind(null, jeton)}
      />
    </ContentColumn>
  );
}
