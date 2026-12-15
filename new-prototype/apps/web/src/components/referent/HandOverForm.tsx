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
import { useActionState, useState } from "react";
import { handOverAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import type { BoxOption, ProduitOption } from "@/server/referent";
import {
  DUREES_ECHANGE,
  NOTE_MAX_LENGTH,
  ORIENTATIONS,
  ORIGINES_ORIENTATION,
  SUJETS_ABORDES,
  TYPES_REMISE,
} from "./options";
import { ETAT_INITIAL } from "./etat";
import { keepValues } from "./keep-values";
import { erreurDe, FormFeedback } from "./FormFeedback";
import {
  LIBELLES_DUREE,
  LIBELLES_ORIENTATION,
  LIBELLES_ORIGINE,
  LIBELLES_SUJET,
  LIBELLES_TYPE_REMISE,
} from "./labels";

export interface HandOverFormProps {
  code: string;
  boxCommandee: string;
  boxes: BoxOption[];
  produits: ProduitOption[];
}

export function HandOverForm({ code, boxCommandee, boxes, produits }: HandOverFormProps) {
  const [etat, action, pending] = useActionState(handOverAction, ETAT_INITIAL);
  const [type, setType] = useState<string>("box_commandee");
  const orientationsError = erreurDe(etat, "orientations");
  const kitError = erreurDe(etat, "produitsRemis");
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
          name="type"
          legend={typo("Qu'avez-vous remis ?")}
          required
          value={type}
          onChange={(value) => setType(value)}
          error={erreurDe(etat, "type")}
          options={TYPES_REMISE.map((value) => ({
            value,
            label: LIBELLES_TYPE_REMISE[value],
            description: value === "box_commandee" ? typo(boxCommandee) : undefined,
          }))}
        />
      </div>

      {type === "autre_box" ? (
        <SelectField
          label="Box remise"
          name="boxRemiseId"
          required
          placeholder="Choisissez une box"
          options={boxes.map((box) => ({ value: String(box.id), label: typo(box.titre) }))}
          error={erreurDe(etat, "boxRemise")}
          data-testid="referent-handover-box"
        />
      ) : null}

      {type === "kit_partiel" ? (
        <fieldset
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
        name="origineOrientation"
        legend={typo("Origine de l'orientation")}
        required
        error={erreurDe(etat, "origineOrientation")}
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
        name="dureeEchange"
        legend={typo("Durée de l'échange")}
        required
        error={erreurDe(etat, "dureeEchange")}
        options={DUREES_ECHANGE.map((value) => ({ value, label: LIBELLES_DUREE[value] }))}
      />

      <Alert tone="warning" title={typo("Note : aucune donnée personnelle")}>
        {typo("N'écrivez aucune information permettant d'identifier le jeune.")}
      </Alert>
      <TextareaField
        label="Note (facultative)"
        name="note"
        rows={3}
        maxLength={NOTE_MAX_LENGTH}
        description={typo(
          `${NOTE_MAX_LENGTH} caractères au maximum, sans nom ni numéro de téléphone.`,
        )}
        error={erreurDe(etat, "note")}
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
