"use client";

import { formatPhone, normalizePhone } from "@repo/domain";
import { Alert, Button, Checkbox, LinkButton, TextField, VisuallyHidden, typo } from "@repo/ui";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { FormActions, Section } from "@/components/shell";
import { type Coordonnees, lireCoordonnees } from "./coordonnees";
import { formatPhoneInput } from "./format";
import type { EtatValidation } from "./types";

export interface RecapFormProps {
  commune: string;
  quartier: string;
  action: (previous: EtatValidation, formData: FormData) => Promise<EtatValidation>;
}

function affichage(telephone: string): string {
  const phone = normalizePhone(telephone);
  return phone.ok ? formatPhone(phone.e164) : telephone;
}

export function RecapForm({ commune, quartier, action }: RecapFormProps) {
  const [etat, formAction, pending] = useActionState(action, {});
  const [coordonnees, setCoordonnees] = useState<Coordonnees | null>(null);
  const [saisie, setSaisie] = useState(false);
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const alertRef = useRef<HTMLDivElement>(null);
  const champs = saisie || etat.champ === "prenom" || etat.champ === "telephone";

  useEffect(() => {
    const saved = lireCoordonnees();
    if (saved) {
      setCoordonnees(saved);
      setPrenom(saved.prenom);
      setTelephone(saved.telephone);
    } else {
      setSaisie(true);
    }
  }, []);

  useEffect(() => {
    if (!etat.essai) return;
    alertRef.current?.focus();
  }, [etat]);

  return (
    <form action={formAction} className="tmp-commande-form" data-testid="commande-recap-form">
      <Section
        title="Tes coordonnées"
        actions={
          <LinkButton
            href="/commande/informations"
            linkComponent={Link}
            variant="ghost"
            size="md"
            className="tmp-commande-modifier"
            data-testid="commande-recap-modifier-informations"
          >
            Modifier
            <VisuallyHidden> tes coordonnées</VisuallyHidden>
          </LinkButton>
        }
      >
        <dl className="tmp-commande-recap__list" data-testid="commande-recap-coordonnees">
          {!champs && coordonnees ? (
            <>
              <div>
                <dt>Prénom</dt>
                <dd>{typo(coordonnees.prenom)}</dd>
              </div>
              <div>
                <dt>Téléphone</dt>
                <dd>{affichage(coordonnees.telephone)}</dd>
              </div>
            </>
          ) : null}
          <div>
            <dt>Commune</dt>
            <dd>{typo(commune)}</dd>
          </div>
          <div>
            <dt>Quartier</dt>
            <dd>{typo(quartier)}</dd>
          </div>
        </dl>
        {champs ? (
          <div className="tmp-commande-form__fields">
            <TextField
              name="prenom"
              label="Prénom"
              description="Un surnom suffit."
              required
              autoComplete="given-name"
              maxLength={30}
              value={prenom}
              onChange={(event) => setPrenom(event.target.value)}
              error={etat.champ === "prenom" ? typo(etat.message ?? "") : undefined}
              data-testid="commande-recap-prenom"
            />
            <TextField
              name="telephone"
              type="tel"
              inputMode="tel"
              label="Numéro de téléphone"
              description="Tu recevras un SMS pour confirmer ta commande"
              required
              autoComplete="tel-national"
              maxLength={20}
              value={telephone}
              onChange={(event) => setTelephone(formatPhoneInput(event.target.value))}
              error={etat.champ === "telephone" ? typo(etat.message ?? "") : undefined}
              data-testid="commande-recap-telephone"
            />
          </div>
        ) : (
          <>
            <input type="hidden" name="prenom" value={prenom} />
            <input type="hidden" name="telephone" value={telephone} />
          </>
        )}
      </Section>

      <Checkbox
        name="consentementSms"
        value="oui"
        required
        label={typo(
          "J'accepte de recevoir des SMS de TuMePlay au sujet de ma commande (confirmation, rappel).",
        )}
        error={etat.champ === "consentementSms" ? typo(etat.message ?? "") : undefined}
        data-testid="commande-recap-consentement"
      />

      <div ref={alertRef} tabIndex={-1} className="tmp-commande-detail__alert">
        {etat.message && !["prenom", "telephone", "consentementSms"].includes(etat.champ ?? "") ? (
          <Alert
            tone="danger"
            announce
            action={
              etat.lien ? (
                <LinkButton
                  href={etat.lien.href}
                  linkComponent={Link}
                  variant="secondary"
                  size="md"
                >
                  {typo(etat.lien.libelle)}
                </LinkButton>
              ) : undefined
            }
          >
            <span data-testid="commande-recap-erreur">{typo(etat.message)}</span>
          </Alert>
        ) : null}
      </div>

      <FormActions>
        <Button type="submit" block loading={pending} data-testid="commande-recap-submit">
          Valider
        </Button>
      </FormActions>
    </form>
  );
}
