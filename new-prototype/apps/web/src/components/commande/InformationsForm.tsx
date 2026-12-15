"use client";

import { normalizePhone, normalizePrenom, PHONE_ERROR_MESSAGES } from "@repo/domain";
import { Button, SelectField, TextField, typo } from "@repo/ui";
import { useActionState, useEffect, useRef, useState } from "react";
import { FormActions } from "@/components/shell";
import type { CommunePublique, QuartierPublic } from "@/server/commandes/catalogue";
import { formatPhoneInput } from "./format";
import { lireCoordonnees, sauverCoordonnees } from "./coordonnees";
import type { ChampInformations, EtatInformations } from "./types";

export interface InformationsFormProps {
  communes: CommunePublique[];
  quartiers: QuartierPublic[];
  initial: { communeId?: number; quartierId?: number | null };
  action: (previous: EtatInformations, formData: FormData) => Promise<EtatInformations>;
}

const ORDRE: ChampInformations[] = ["prenom", "telephone", "commune", "quartier"];

function phoneError(value: string): string | undefined {
  const check = normalizePhone(value);
  return check.ok ? undefined : PHONE_ERROR_MESSAGES[check.reason];
}

export function InformationsForm({ communes, quartiers, initial, action }: InformationsFormProps) {
  const [etat, formAction, pending] = useActionState(action, { erreurs: {} });
  const [prenom, setPrenom] = useState(etat.valeurs?.prenom ?? "");
  const [telephone, setTelephone] = useState(etat.valeurs?.telephone ?? "");
  const [communeId, setCommuneId] = useState(
    etat.valeurs?.communeId ?? (initial.communeId ? String(initial.communeId) : ""),
  );
  const [quartierId, setQuartierId] = useState(
    etat.valeurs?.quartierId ??
      (initial.quartierId === null
        ? "autre"
        : initial.quartierId
          ? String(initial.quartierId)
          : ""),
  );
  const [erreurs, setErreurs] = useState<EtatInformations["erreurs"]>({});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const saved = lireCoordonnees();
    if (saved) {
      setPrenom((current) => current || saved.prenom);
      setTelephone((current) => current || saved.telephone);
    }
  }, []);

  useEffect(() => {
    setErreurs(etat.erreurs);
    const first = ORDRE.find((champ) => etat.erreurs[champ]);
    if (first)
      formRef.current
        ?.querySelector<HTMLElement>(
          `[name="${first === "commune" || first === "quartier" ? `${first}Id` : first}"]`,
        )
        ?.focus();
  }, [etat]);

  const options = quartiers
    .filter((q) => communeId === "" || String(q.communeId) === communeId)
    .map((q) => ({
      value: String(q.id),
      label:
        communeId === ""
          ? `${q.nom} (${communes.find((c) => c.id === q.communeId)?.nom ?? ""})`
          : q.nom,
    }));

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="tmp-commande-form"
      onSubmit={(event) => {
        const locales: EtatInformations["erreurs"] = {};
        const p = normalizePrenom(prenom);
        if (!p.ok) locales.prenom = p.message;
        const t = phoneError(telephone);
        if (t) locales.telephone = t;
        if (!communeId) locales.commune = "Choisis ta commune.";
        if (!quartierId)
          locales.quartier = typo("Choisis ton quartier, ou « Autre / je ne sais pas ».");
        const first = ORDRE.find((champ) => locales[champ]);
        if (first) {
          event.preventDefault();
          setErreurs(locales);
          const name = first === "commune" || first === "quartier" ? `${first}Id` : first;
          formRef.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
          return;
        }
        sauverCoordonnees({ prenom, telephone });
      }}
      data-testid="commande-informations-form"
    >
      <TextField
        name="prenom"
        label="Prénom"
        description="Un surnom suffit."
        required
        autoComplete="given-name"
        maxLength={30}
        value={prenom}
        onChange={(event) => setPrenom(event.target.value)}
        error={erreurs.prenom ? typo(erreurs.prenom) : undefined}
        data-testid="commande-prenom"
      />
      <TextField
        name="telephone"
        type="tel"
        inputMode="tel"
        label="Numéro de téléphone"
        description="Tu recevras un SMS pour confirmer ta commande"
        placeholder="06 94 12 34 56"
        required
        autoComplete="tel-national"
        maxLength={20}
        value={telephone}
        onChange={(event) => {
          setTelephone(formatPhoneInput(event.target.value));
          if (erreurs.telephone) setErreurs(({ telephone: _t, ...rest }) => rest);
        }}
        onBlur={() => {
          if (telephone.trim() !== "") {
            setErreurs((current) => ({ ...current, telephone: phoneError(telephone) }));
          }
        }}
        error={erreurs.telephone ? typo(erreurs.telephone) : undefined}
        data-testid="commande-telephone"
      />
      <SelectField
        name="communeId"
        label="Ta commune"
        required
        placeholder="Choisis ta commune"
        options={communes.map((c) => ({ value: String(c.id), label: c.nom }))}
        value={communeId}
        onChange={(event) => {
          setCommuneId(event.target.value);
          setQuartierId("");
        }}
        error={erreurs.commune ? typo(erreurs.commune) : undefined}
        data-testid="commande-commune"
      />
      <SelectField
        name="quartierId"
        label="Ton quartier"
        required
        placeholder="Choisis ton quartier"
        options={[...options, { value: "autre", label: "Autre / je ne sais pas" }]}
        value={quartierId}
        onChange={(event) => setQuartierId(event.target.value)}
        error={erreurs.quartier ? typo(erreurs.quartier) : undefined}
        data-testid="commande-quartier"
      />
      <FormActions
        note={
          <p className="tmp-mention">
            * Champs obligatoires pour le suivi et la réception de ta commande
          </p>
        }
      >
        <Button type="submit" block loading={pending} data-testid="commande-informations-submit">
          Suivant
        </Button>
      </FormActions>
    </form>
  );
}
