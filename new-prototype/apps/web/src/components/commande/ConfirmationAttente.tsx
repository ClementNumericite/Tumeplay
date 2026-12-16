"use client";

import { Alert, Button, IconAlert, LinkButton, Spinner, typo } from "@repo/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { FormActions, PageTitle, StatusScreen } from "@/components/shell";
import { oublierCoordonnees } from "./coordonnees";
import { IconSms } from "./icons";
import type { EtatRenvoi } from "./types";

const POLL_MS = 4000;

export interface ConfirmationAttenteProps {
  telephoneMasque: string;
  minutes: number;
  attente: number;
  lienDemo: string | null;
  renvoyer: (previous: EtatRenvoi) => Promise<EtatRenvoi>;
  modifierNumero: () => Promise<void>;
}

export function ConfirmationAttente({
  telephoneMasque,
  minutes,
  attente,
  lienDemo,
  renvoyer,
  modifierNumero,
}: ConfirmationAttenteProps) {
  const router = useRouter();
  const [etat, renvoyerAction, envoi] = useActionState(renvoyer, { statut: "initial", attente });
  const [restant, setRestant] = useState(attente);
  const messageRef = useRef<HTMLDivElement>(null);
  const finRef = useRef<HTMLDivElement>(null);
  const [lienExpire, setLienExpire] = useState(false);
  const [commandeExpiree, setCommandeExpiree] = useState(false);

  useEffect(() => oublierCoordonnees(), []);

  useEffect(() => {
    setRestant(etat.attente);
    if (etat.essai) messageRef.current?.focus();
  }, [etat]);

  useEffect(() => {
    if (restant <= 0) return;
    const timer = window.setTimeout(() => setRestant((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [restant]);

  useEffect(() => {
    let stopped = false;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch("/commande/confirmation/statut", { cache: "no-store" });
        const etat = (await response.json()) as { statut: string | null; lienExpire: boolean };
        if (stopped) return;
        if (etat.statut === "a_confirmer") {
          setLienExpire(etat.lienExpire);
          return;
        }
        stopped = true;
        if (etat.lienExpire && (etat.statut === "annulee" || etat.statut === "expiree")) {
          setCommandeExpiree(true);
        } else {
          router.replace("/commande/suivi");
          router.refresh();
        }
      } catch {
        // Offline for a moment: the next tick retries.
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [router]);

  useEffect(() => {
    if (commandeExpiree) finRef.current?.focus();
  }, [commandeExpiree]);

  if (commandeExpiree) {
    return (
      <div ref={finRef} tabIndex={-1} role="alert">
        <StatusScreen
          title={typo("Ton lien a expiré")}
          icon={<IconAlert />}
          actions={
            <LinkButton
              href="/commande"
              linkComponent={Link}
              block
              data-testid="commande-confirmation-refaire"
            >
              Refaire ma commande
            </LinkButton>
          }
          data-testid="commande-confirmation-expiree"
        >
          {typo(
            "Ta commande n'a pas été confirmée à temps : elle a été annulée. Tes points n'ont pas été dépensés, tu peux la refaire.",
          )}
        </StatusScreen>
      </div>
    );
  }

  return (
    <div className="tmp-commande-attente" data-testid="commande-confirmation">
      <div className="tmp-commande-attente__icon" aria-hidden="true">
        <IconSms />
      </div>
      <PageTitle
        align="center"
        title={typo("Vérifie tes SMS !")}
        intro={
          <p>
            {typo(`On t'a envoyé un lien au `)}
            <strong className="tmp-commande-nowrap" data-testid="commande-confirmation-numero">
              {telephoneMasque}
            </strong>
            {typo(`. Ouvre-le pour confirmer ta commande. Il est valable ${minutes} minutes.`)}
          </p>
        }
      />
      <div className="tmp-commande-attente__wait" role="status">
        <Spinner size="sm" decorative />
        <span>En attente de ta confirmation…</span>
      </div>

      {lienDemo ? (
        <Alert tone="info" title="Mode démonstration" className="tmp-commande-demo">
          <p>
            {typo(
              "Aucun vrai SMS n'est envoyé. Ouvre le lien du SMS simulé comme si tu l'avais reçu :",
            )}
          </p>
          <LinkButton href={lienDemo} size="md" data-testid="commande-demo-lien">
            Ouvrir le lien du SMS
          </LinkButton>
        </Alert>
      ) : null}

      {lienExpire && etat.statut !== "envoye" ? (
        <div data-testid="commande-confirmation-lien-expire">
          <Alert tone="warning" announce>
            {typo("Ton lien a expiré. Renvoie le SMS pour en recevoir un nouveau.")}
          </Alert>
        </div>
      ) : null}

      <div ref={messageRef} tabIndex={-1}>
        {etat.statut === "envoye" ? (
          <Alert tone="success" announce>
            {typo("C'est fait : un nouveau SMS est parti. Le lien précédent ne marche plus.")}
          </Alert>
        ) : etat.statut === "erreur" && etat.message ? (
          <Alert tone="danger" announce>
            {typo(etat.message)}
          </Alert>
        ) : null}
      </div>

      <FormActions>
        <form action={renvoyerAction}>
          <Button
            type="submit"
            variant="secondary"
            block
            loading={envoi}
            disabled={restant > 0}
            aria-describedby={restant > 0 ? "commande-renvoi-attente" : undefined}
            data-testid="commande-confirmation-renvoyer"
          >
            Renvoyer le SMS
          </Button>
          {restant > 0 ? (
            <p id="commande-renvoi-attente" className="tmp-commande-attente__delai">
              {typo(`Tu pourras renvoyer le SMS dans ${restant} s.`)}
            </p>
          ) : null}
        </form>
        <form action={modifierNumero}>
          <Button type="submit" variant="ghost" data-testid="commande-confirmation-modifier">
            Modifier mon numéro
          </Button>
        </form>
        <LinkButton
          href="/commande/suivi"
          linkComponent={Link}
          variant="ghost"
          data-testid="commande-confirmation-suivi"
        >
          {typo("J'ai confirmé, voir ma commande")}
        </LinkButton>
      </FormActions>
    </div>
  );
}
