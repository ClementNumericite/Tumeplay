"use client";

import {
  Alert,
  Button,
  Checkbox,
  FieldError,
  RadioCards,
  SelectField,
  TextareaField,
  TextField,
  typo,
} from "@repo/ui";
import { useActionState, useEffect, useState } from "react";
import { handOverAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import type { BoxOption, ErreursRemise, ProduitOption, RemiseChamp } from "@/server/referent";
import {
  DUREES_ECHANGE,
  NOTE_MAX_LENGTH,
  ORIENTATIONS,
  ORIGINES_ORIENTATION,
  SUJETS_ABORDES,
  TYPES_REMISE,
} from "./options";
import { ETAT_INITIAL, type EtatAction } from "./etat";
import { keepValues } from "./keep-values";
import { erreurDe, FormFeedback } from "./FormFeedback";
import {
  LIBELLES_DUREE,
  LIBELLES_ORIENTATION,
  LIBELLES_ORIGINE,
  LIBELLES_SUJET,
  LIBELLES_TYPE_REMISE,
} from "./labels";

export type EtatRemise = EtatAction & { erreurs?: ErreursRemise };

/** Element focused when its field is the first to correct (a group focuses its first input). */
const CIBLES: Record<RemiseChamp, string> = {
  type: "remise-type",
  boxRemise: "remise-box",
  produitsRemis: "remise-kit",
  origineOrientation: "remise-origine",
  orientations: "remise-orientations",
  dureeEchange: "remise-duree",
  note: "remise-note",
};

function focusFirstError(etat: EtatRemise): void {
  const premier = (Object.keys(CIBLES) as RemiseChamp[]).find(
    (champ) => etat.erreurs?.[champ] || etat.champ === champ,
  );
  const cible = premier ? document.getElementById(CIBLES[premier]) : null;
  const control =
    cible instanceof HTMLFieldSetElement
      ? cible.querySelector<HTMLElement>("input:not([disabled])")
      : cible;
  control?.focus({ preventScroll: true });
  control?.scrollIntoView({ block: "center" });
}

export interface HandOverFormProps {
  code: string;
  boxCommandee: string;
  boxes: BoxOption[];
  produits: ProduitOption[];
}

export function HandOverForm({ code, boxCommandee, boxes, produits }: HandOverFormProps) {
  const [etat, action, pending] = useActionState<EtatRemise, FormData>(
    handOverAction,
    ETAT_INITIAL,
  );
  const [type, setType] = useState<string>("box_commandee");
  const erreur = (champ: RemiseChamp) => {
    const message = etat.statut === "erreur" ? etat.erreurs?.[champ] : undefined;
    return message ? typo(message) : erreurDe(etat, champ);
  };
  const orientationsError = erreur("orientations");
  const kitError = erreur("produitsRemis");

  useEffect(() => {
    if (etat.statut === "erreur" && etat.essai) focusFirstError(etat);
  }, [etat]);
  return (
    <form
      action={action}
      onSubmit={keepValues(action)}
      className="ref-stack"
      data-testid="referent-handover-form"
      noValidate
    >
      <FormFeedback etat={etat} testId="referent-handover-error" />
      <input type="hidden" name="code" value={code} />

      <div data-testid="referent-handover-type">
        <RadioCards
          id="remise-type"
          name="type"
          legend={typo("Qu'avez-vous remis ?")}
          required
          value={type}
          onChange={(value) => setType(value)}
          error={erreur("type")}
          options={TYPES_REMISE.map((value) => ({
            value,
            label: LIBELLES_TYPE_REMISE[value],
            description: value === "box_commandee" ? typo(boxCommandee) : undefined,
          }))}
        />
      </div>

      {type === "autre_box" ? (
        <SelectField
          id="remise-box"
          label="Box remise"
          name="boxRemiseId"
          required
          placeholder="Choisissez une box"
          options={boxes.map((box) => ({ value: String(box.id), label: typo(box.titre) }))}
          error={erreur("boxRemise")}
          data-testid="referent-handover-box"
        />
      ) : null}

      {type === "kit_partiel" ? (
        <fieldset
          id="remise-kit"
          className="ref-fieldset"
          aria-describedby={kitError ? "kit-error" : undefined}
          data-testid="referent-handover-kit"
        >
          <legend>Articles remis</legend>
          {kitError ? (
            <p id="kit-error" className="ref-fieldset__error">
              {kitError}
            </p>
          ) : null}
          <ul className="ref-kit">
            {produits.map((produit) => (
              <li key={produit.id} className="ref-kit__line">
                <Checkbox label={typo(produit.nom)} name="produits" value={String(produit.id)} />
                <TextField
                  label={`Quantité de ${produit.nom}`}
                  hideLabel
                  name={`quantite-${produit.id}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  defaultValue="1"
                />
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}

      <RadioCards
        id="remise-origine"
        name="origineOrientation"
        legend={typo("Origine de l'orientation")}
        required
        error={erreur("origineOrientation")}
        options={ORIGINES_ORIENTATION.map((value) => ({ value, label: LIBELLES_ORIGINE[value] }))}
      />

      <fieldset className="ref-fieldset">
        <legend>Sujets abordés</legend>
        <div className="ref-checks">
          {SUJETS_ABORDES.map((value) => (
            <Checkbox
              key={value}
              label={LIBELLES_SUJET[value]}
              name="sujetsAbordes"
              value={value}
            />
          ))}
        </div>
      </fieldset>

      <fieldset
        id="remise-orientations"
        className="ref-fieldset"
        aria-describedby={orientationsError ? "orientations-error" : undefined}
      >
        <legend>
          Orientation proposée
          <span className="tmp-field__required" aria-hidden="true">
            {" *"}
          </span>
        </legend>
        {orientationsError ? (
          <FieldError id="orientations-error">{orientationsError}</FieldError>
        ) : null}
        <div className="ref-checks">
          {ORIENTATIONS.map((value) => (
            <Checkbox
              key={value}
              label={LIBELLES_ORIENTATION[value]}
              name="orientations"
              value={value}
              data-testid={`referent-handover-orientation-${value}`}
            />
          ))}
        </div>
      </fieldset>

      <RadioCards
        id="remise-duree"
        name="dureeEchange"
        legend={typo("Durée de l'échange")}
        required
        error={erreur("dureeEchange")}
        options={DUREES_ECHANGE.map((value) => ({ value, label: LIBELLES_DUREE[value] }))}
      />

      <Alert tone="warning" title={typo("Note : aucune donnée personnelle")}>
        {typo("N'écrivez aucune information permettant d'identifier le jeune.")}
      </Alert>
      <TextareaField
        id="remise-note"
        label="Note (facultative)"
        name="note"
        rows={3}
        maxLength={NOTE_MAX_LENGTH}
        description={typo(
          `${NOTE_MAX_LENGTH} caractères au maximum, sans nom ni numéro de téléphone.`,
        )}
        error={erreur("note")}
        data-testid="referent-handover-note"
      />

      <FormActions align="end" note={<p className="tmp-mention">* Champs obligatoires</p>}>
        <Button type="submit" loading={pending} data-testid="referent-handover-submit">
          Enregistrer la remise
        </Button>
      </FormActions>
    </form>
  );
}
