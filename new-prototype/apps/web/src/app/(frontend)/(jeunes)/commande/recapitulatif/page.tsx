import "@/components/commande/commande.css";
import { Card, LinkButton, Stepper, VisuallyHidden, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BoxVisuel } from "@/components/commande/BoxVisuel";
import {
  articleLibelle,
  creneauLibelle,
  ETAPES_COMMANDE,
  LIBELLES_LANGUE,
} from "@/components/commande/format";
import { RecapForm } from "@/components/commande/RecapForm";
import { ContentColumn, PageTitle, Section } from "@/components/shell";
import {
  articlesOf,
  findReferent,
  listCommunes,
  listQuartiers,
  occurrencesOf,
} from "@/server/commandes";
import { validerCommandeAction } from "../actions";
import { tunnel } from "../contexte";

export const metadata: Metadata = { title: "Ton récapitulatif" };

export default async function RecapitulatifPage() {
  const etape = await tunnel("recapitulatif");
  if (!("panier" in etape) || !etape.box) return null;
  const { acces, panier, box } = etape;
  const referent = panier.referentId ? await findReferent(panier.referentId) : null;
  const creneau = referent
    ? occurrencesOf(referent, acces.parametres, new Date()).find((o) => o.cle === panier.creneauCle)
    : undefined;
  if (!referent || !creneau) redirect("/commande/referent");
  const [communes, quartiers] = await Promise.all([
    listCommunes(),
    panier.communeId ? listQuartiers(panier.communeId) : [],
  ]);
  const commune = communes.find((c) => c.id === panier.communeId);
  if (!commune) redirect("/commande/informations");
  const quartier =
    quartiers.find((q) => q.id === panier.quartierId)?.nom ?? "Autre / je ne sais pas";
  const articles = articlesOf(box, {
    langueLivret: panier.langueLivret ?? null,
    produitsChoisis: panier.produitsChoisis ?? [],
  });
  const modifier = (href: string, testId: string, objet: string) => (
    <LinkButton
      href={href}
      linkComponent={Link}
      variant="ghost"
      size="md"
      className="tmp-commande-modifier"
      data-testid={testId}
    >
      Modifier
      <VisuallyHidden>{` ${objet}`}</VisuallyHidden>
    </LinkButton>
  );

  return (
    <ContentColumn data-testid="commande-recapitulatif">
      <div className="tmp-commande-head">
        <Stepper steps={ETAPES_COMMANDE} current={5} />
        <PageTitle
          back={{ href: "/commande/informations", label: "Retour à tes informations" }}
          title="Ton récapitulatif"
        />
      </div>
      <Section
        title="Tes articles"
        actions={modifier("/commande", "commande-recap-modifier-box", "tes articles")}
      >
        <Card
          title={typo(box.titre)}
          tone="accent"
          media={<BoxVisuel image={box.image} sizes="(min-width: 640px) 480px, 100vw" />}
          className="tmp-commande-recap__box"
          data-testid="commande-recap-box"
        >
          {panier.langueLivret ? (
            <p className="tmp-commande-recap__meta">
              {typo(`Livret : ${LIBELLES_LANGUE[panier.langueLivret]}`)}
            </p>
          ) : null}
          <ul className="tmp-commande-articles">
            {articles.map((article) => (
              <li key={article.nom}>{articleLibelle(article)}</li>
            ))}
          </ul>
        </Card>
      </Section>
      <Section
        title="Lieu et créneau de retrait"
        actions={modifier(
          "/commande/referent",
          "commande-recap-modifier-referent",
          "le lieu et le créneau",
        )}
      >
        <Card title={typo(referent.structure)} data-testid="commande-recap-lieu">
          <dl className="tmp-commande-recap__list">
            {referent.adresse ? (
              <div>
                <dt>Adresse</dt>
                <dd>{typo(referent.adresse)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Créneau</dt>
              <dd>{creneauLibelle(creneau.debut.toISOString(), creneau.fin.toISOString())}</dd>
            </div>
          </dl>
        </Card>
      </Section>
      <RecapForm commune={commune.nom} quartier={quartier} action={validerCommandeAction} />
    </ContentColumn>
  );
}
