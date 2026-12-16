import { capitalizeFirst, formatDateLong } from "@repo/domain";
import { Alert, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { callbackAction, noShowAction } from "@/app/(frontend)/referent/actions";
import { ActionButtonForm } from "@/components/referent/ActionButtonForm";
import { dateHeure, pluriel } from "@/components/referent/format";
import {
  LIBELLES_ACTEUR,
  LIBELLES_DUREE,
  LIBELLES_LANGUE,
  LIBELLES_ORIENTATION,
  LIBELLES_ORIGINE,
  LIBELLES_SUJET,
  LIBELLES_TYPE_REMISE,
} from "@/components/referent/labels";
import { StatusChip } from "@/components/referent/StatusChip";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { Section } from "@/components/shell/Section";
import { type CommandeDetail, getOrder, requireReferent } from "@/server/referent";

type Props = {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ ok?: string }>;
};

const SUCCES: Record<string, string> = {
  remise:
    "La remise est enregistrée. Le numéro de téléphone et le prénom du jeune ont été effacés.",
  "remise-stock":
    "La remise est enregistrée. Attention : votre stock ne couvrait pas tous les articles, pensez à le mettre à jour.",
  "non-venu": "La commande est passée dans « À rappeler ».",
  rappel: "Le rappel est noté.",
  reprogrammee: "La commande est reprogrammée. Le jeune a reçu un SMS avec le nouveau créneau.",
  annulee: "La commande est annulée. Le jeune a été prévenu par SMS.",
};

function DejaRemises({ deja }: { deja: CommandeDetail["dejaRemises"] }) {
  if (!deja) return <>Information effacée</>;
  if (deja.nombre === 0) return <>Aucune</>;
  return (
    <>
      {deja.nombre}
      {deja.derniereLe ? ` (dernière le ${formatDateLong(new Date(deja.derniereLe))})` : null}
    </>
  );
}

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const code = (await params).code
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 12);
  return { title: code ? `Commande ${code}` : "Commande" };
}

export default async function CommandePage({ params, searchParams }: Props) {
  const referent = await requireReferent();
  const { code } = await params;
  const { ok } = await searchParams;
  const commande = await getOrder(referent.id, decodeURIComponent(code));
  if (!commande) notFound();
  const base = `/referent/commandes/${encodeURIComponent(commande.code)}`;
  const succes = ok ? SUCCES[ok] : undefined;
  const { actions } = commande;
  const actif = actions.remettre || actions.annuler;

  return (
    <ContentColumn width="wide" data-testid="referent-order">
      <PageTitle
        title={
          <>
            Commande{" "}
            <span className="ref-row__code" data-testid="referent-order-code">
              {commande.code}
            </span>
          </>
        }
        back={{ href: "/referent", label: "Tableau de bord" }}
        aside={<StatusChip statut={commande.statut} testId="referent-order-status" />}
      />

      {succes ? (
        <div className="mb-6" data-testid="referent-order-success">
          <Alert tone={ok === "remise-stock" ? "warning" : "success"} announce>
            {typo(succes)}
          </Alert>
        </div>
      ) : null}

      <div className="ref-columns">
        <div>
          <Section title="Le jeune" underline={false}>
            <div className="ref-panel">
              <dl className="ref-facts" data-testid="referent-order-facts">
                <div>
                  <dt>Prénom</dt>
                  <dd data-testid="referent-order-firstname">{commande.prenom ?? "Effacé"}</dd>
                </div>
                <div>
                  <dt>Âge</dt>
                  <dd>{commande.tranche}</dd>
                </div>
                <div>
                  <dt>Commune</dt>
                  <dd>{commande.commune ?? "Non renseignée"}</dd>
                </div>
                <div>
                  <dt>Quartier</dt>
                  <dd>{commande.quartier ?? "Autre / ne sait pas"}</dd>
                </div>
                <div>
                  <dt>{typo("Box déjà remises à ce numéro")}</dt>
                  <dd data-testid="referent-order-history-count">
                    <DejaRemises deja={commande.dejaRemises} />
                  </dd>
                </div>
                <div>
                  <dt>Quiz réalisés</dt>
                  <dd data-testid="referent-order-quiz">
                    {commande.quiz
                      ? `${pluriel(commande.quiz.quizTermines, "quiz", "quiz")}${
                          commande.quiz.themes.length > 0
                            ? ` (${commande.quiz.themes.join(", ")})`
                            : ""
                        } · ${commande.quiz.points} points restants`
                      : "Information indisponible"}
                  </dd>
                </div>
              </dl>
              {commande.telephone ? (
                <p>
                  <a
                    href={commande.telephone.lien}
                    className="ref-phone"
                    data-testid="referent-order-phone"
                  >
                    Appeler le {commande.telephone.affiche}
                  </a>
                </p>
              ) : actif ? null : (
                <p className="ref-muted">
                  {typo("Le numéro de téléphone et le prénom ont été effacés.")}
                </p>
              )}
            </div>
          </Section>

          <Section title="Retrait" underline={false}>
            <div className="ref-panel">
              <dl className="ref-facts">
                <div>
                  <dt>Créneau</dt>
                  <dd data-testid="referent-order-slot">
                    {typo(capitalizeFirst(commande.creneau))}
                  </dd>
                </div>
                <div>
                  <dt>Box</dt>
                  <dd data-testid="referent-order-box">
                    {typo(commande.box.titre)}
                    {commande.langueLivret
                      ? ` · livret ${LIBELLES_LANGUE[commande.langueLivret]}`
                      : null}
                  </dd>
                </div>
              </dl>
              <div>
                <h3 className="tmp-title-m m-0 text-body">Articles à préparer</h3>
                <ul className="ref-bullets mt-2" data-testid="referent-order-products">
                  {commande.produits.map((produit) => (
                    <li key={produit.nom}>
                      {produit.quantite > 1 ? `${produit.quantite} × ` : null}
                      {typo(produit.nom)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Section>

          {commande.remise ? (
            <Section title="Remise" underline={false}>
              <div className="ref-panel" data-testid="referent-order-handover">
                <dl className="ref-facts">
                  <div>
                    <dt>Remis</dt>
                    <dd>
                      {commande.remise.type ? LIBELLES_TYPE_REMISE[commande.remise.type] : null}
                      {commande.remise.boxRemise ? typo(` : ${commande.remise.boxRemise}`) : null}
                      {commande.remise.produitsRemis.length > 0
                        ? typo(
                            ` : ${commande.remise.produitsRemis.map((p) => `${p.quantite} × ${p.nom}`).join(", ")}`,
                          )
                        : null}
                    </dd>
                  </div>
                  <div>
                    <dt>Origine</dt>
                    <dd>
                      {commande.remise.origineOrientation
                        ? LIBELLES_ORIGINE[
                            commande.remise.origineOrientation as keyof typeof LIBELLES_ORIGINE
                          ]
                        : "Non renseignée"}
                    </dd>
                  </div>
                  <div>
                    <dt>Sujets abordés</dt>
                    <dd>
                      {commande.remise.sujetsAbordes
                        .map((s) => LIBELLES_SUJET[s as keyof typeof LIBELLES_SUJET])
                        .join(", ") || "Aucun"}
                    </dd>
                  </div>
                  <div>
                    <dt>Orientation</dt>
                    <dd>
                      {commande.remise.orientations
                        .map((o) => LIBELLES_ORIENTATION[o as keyof typeof LIBELLES_ORIENTATION])
                        .join(", ")}
                    </dd>
                  </div>
                  <div>
                    <dt>Durée</dt>
                    <dd>
                      {commande.remise.dureeEchange
                        ? LIBELLES_DUREE[
                            commande.remise.dureeEchange as keyof typeof LIBELLES_DUREE
                          ]
                        : "Non renseignée"}
                    </dd>
                  </div>
                  {commande.remise.note ? (
                    <div>
                      <dt>Note</dt>
                      <dd>{commande.remise.note}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </Section>
          ) : null}

          {commande.annulationMotif ? (
            <Section title="Annulation" underline={false}>
              <p className="ref-panel">{typo(`Motif : ${commande.annulationMotif}`)}</p>
            </Section>
          ) : null}
        </div>

        <div>
          {actif ? (
            <Section title="Actions" underline={false}>
              <div className="ref-panel" data-testid="referent-order-actions">
                {actions.remettre ? (
                  <LinkButton
                    href={`${base}/remise`}
                    linkComponent={Link}
                    block
                    data-testid="referent-order-handover-link"
                  >
                    Remettre la box
                  </LinkButton>
                ) : null}
                {actions.nonVenu ? (
                  <ActionButtonForm
                    action={noShowAction}
                    code={commande.code}
                    label="Le jeune n'est pas venu"
                    variant="secondary"
                    testId="referent-order-no-show"
                  />
                ) : null}
                {actions.rappel ? (
                  <>
                    <p className="ref-muted">
                      {commande.nbRappels > 0 && commande.dernierRappelLe
                        ? typo(
                            `${pluriel(commande.nbRappels, "rappel")} effectué${commande.nbRappels > 1 ? "s" : ""}, le dernier le ${dateHeure(commande.dernierRappelLe)}.`,
                          )
                        : typo("Aucun rappel noté pour l'instant.")}
                    </p>
                    <ActionButtonForm
                      action={callbackAction}
                      code={commande.code}
                      label="Rappel effectué"
                      variant="secondary"
                      testId="referent-order-callback"
                    />
                  </>
                ) : null}
                {actions.reprogrammer ? (
                  <LinkButton
                    href={`${base}/reprogrammer`}
                    linkComponent={Link}
                    variant="secondary"
                    size="md"
                    data-testid="referent-order-reschedule-link"
                  >
                    Reprogrammer
                  </LinkButton>
                ) : null}
                {actions.annuler ? (
                  <LinkButton
                    href={`${base}/annuler`}
                    linkComponent={Link}
                    variant="ghost"
                    size="md"
                    data-testid="referent-order-cancel-link"
                  >
                    Annuler la commande
                  </LinkButton>
                ) : null}
              </div>
            </Section>
          ) : null}

          <Section title="Historique" underline={false}>
            <ol className="ref-history ref-panel" data-testid="referent-order-timeline">
              {commande.historique.map((entree, index) => (
                <li key={`${entree.date}-${index}`}>
                  <time dateTime={entree.date}>
                    {typo(capitalizeFirst(dateHeure(entree.date)))}
                  </time>
                  {" · "}
                  <strong>{entree.statut}</strong>
                  {` · ${LIBELLES_ACTEUR[entree.acteur] ?? entree.acteur}`}
                  {entree.detail ? typo(` · ${entree.detail}`) : null}
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </ContentColumn>
  );
}
