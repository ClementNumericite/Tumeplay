"use client";

import { Button, EmptyState, SelectField, TextField, typo } from "@repo/ui";
import { useActionState, useId, useRef, useState } from "react";
import { saveSlotsAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import type { Planning } from "@/server/referent";
import { ETAT_INITIAL } from "./etat";
import { keepValues } from "./keep-values";
import { erreurDe, FormFeedback } from "./FormFeedback";
import { JOURS } from "./labels";

type Creneau = { key: number; jour: string; debut: string; fin: string; capacite: string };
type Fermeture = { key: number; du: string; au: string; motif: string };

export function SlotsEditor({
  planning,
  capaciteParDefaut,
}: {
  planning: Planning;
  capaciteParDefaut: number;
}) {
  const [etat, action, pending] = useActionState(saveSlotsAction, ETAT_INITIAL);
  const next = useRef(planning.creneaux.length + planning.fermetures.length);
  const nextKey = () => (next.current += 1);
  const [creneaux, setCreneaux] = useState<Creneau[]>(() =>
    planning.creneaux.map((c, index) => ({
      key: index,
      jour: String(c.jour),
      debut: c.debut,
      fin: c.fin,
      capacite: String(c.capacite),
    })),
  );
  const [fermetures, setFermetures] = useState<Fermeture[]>(() =>
    planning.fermetures.map((f, index) => ({ key: planning.creneaux.length + index, ...f })),
  );
  const creneauxError = erreurDe(etat, "creneaux");
  const fermeturesError = erreurDe(etat, "fermetures");
  const ids = useId();
  const focusRow = (selector: string) =>
    requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());

  return (
    <form
      action={action}
      onSubmit={keepValues(action)}
      className="ref-stack"
      data-testid="referent-slots-form"
      noValidate
    >
      <FormFeedback etat={etat} testId="referent-slots-feedback" />

      <fieldset
        className="ref-fieldset"
        aria-describedby={creneauxError ? `${ids}-creneaux-error` : `${ids}-creneaux-help`}
      >
        <legend className="tmp-title-m">Créneaux hebdomadaires</legend>
        <p id={`${ids}-creneaux-help`} className="ref-muted m-0">
          {typo(
            "Les jeunes réservent ces créneaux chaque semaine. Une commande déjà prise reste valable si vous modifiez ou supprimez son créneau.",
          )}
        </p>
        {creneauxError ? (
          <p id={`${ids}-creneaux-error`} className="ref-fieldset__error">
            {typo(creneauxError)}
          </p>
        ) : null}
        {creneaux.length === 0 ? (
          <div data-testid="referent-slots-empty">
            <EmptyState
              variant="compact"
              title={typo("Aucun créneau : les jeunes ne peuvent pas choisir votre structure.")}
            />
          </div>
        ) : null}
        {creneaux.map((creneau, index) => (
          <div key={creneau.key} className="ref-slot" data-testid="referent-slot-row">
            <SelectField
              label="Jour"
              name={`creneau-${index}-jour`}
              defaultValue={creneau.jour}
              options={JOURS}
              id={`${ids}-creneau-${creneau.key}`}
            />
            <TextField
              label="Début"
              name={`creneau-${index}-debut`}
              type="time"
              step={300}
              defaultValue={creneau.debut}
            />
            <TextField
              label="Fin"
              name={`creneau-${index}-fin`}
              type="time"
              step={300}
              defaultValue={creneau.fin}
            />
            <TextField
              label="Places"
              name={`creneau-${index}-capacite`}
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              defaultValue={creneau.capacite}
            />
            <Button
              size="md"
              variant="ghost"
              className="ref-slot__remove"
              aria-label={`Supprimer le créneau ${index + 1}`}
              onClick={() => {
                setCreneaux((rows) => rows.filter((row) => row.key !== creneau.key));
                focusRow('[data-testid="referent-slots-add"]');
              }}
            >
              Supprimer
            </Button>
          </div>
        ))}
        <div>
          <Button
            size="md"
            variant="secondary"
            data-testid="referent-slots-add"
            disabled={creneaux.length >= 20}
            onClick={() => {
              const key = nextKey();
              setCreneaux((rows) => [
                ...rows,
                {
                  key,
                  jour: "1",
                  debut: "14:00",
                  fin: "16:00",
                  capacite: String(capaciteParDefaut),
                },
              ]);
              focusRow(`#${CSS.escape(`${ids}-creneau-${key}`)}`);
            }}
          >
            Ajouter un créneau
          </Button>
        </div>
      </fieldset>

      <fieldset
        className="ref-fieldset"
        aria-describedby={fermeturesError ? `${ids}-fermetures-error` : `${ids}-fermetures-help`}
      >
        <legend className="tmp-title-m">Fermetures</legend>
        <p id={`${ids}-fermetures-help`} className="ref-muted m-0">
          {typo(
            "Vacances, formation, fermeture exceptionnelle : aucun créneau n'est proposé ces jours-là.",
          )}
        </p>
        {fermeturesError ? (
          <p id={`${ids}-fermetures-error`} className="ref-fieldset__error">
            {typo(fermeturesError)}
          </p>
        ) : null}
        {fermetures.map((fermeture, index) => (
          <div
            key={fermeture.key}
            className="ref-slot ref-slot--closure"
            data-testid="referent-closure-row"
          >
            <TextField
              label="Du"
              name={`fermeture-${index}-du`}
              type="date"
              defaultValue={fermeture.du}
              id={`${ids}-fermeture-${fermeture.key}`}
            />
            <TextField
              label="Au"
              name={`fermeture-${index}-au`}
              type="date"
              defaultValue={fermeture.au}
            />
            <TextField
              label="Motif (facultatif)"
              name={`fermeture-${index}-motif`}
              maxLength={80}
              defaultValue={fermeture.motif}
              className="ref-slot__wide"
            />
            <Button
              size="md"
              variant="ghost"
              className="ref-slot__remove"
              aria-label={`Supprimer la fermeture ${index + 1}`}
              onClick={() => {
                setFermetures((rows) => rows.filter((row) => row.key !== fermeture.key));
                focusRow('[data-testid="referent-closures-add"]');
              }}
            >
              Supprimer
            </Button>
          </div>
        ))}
        <div>
          <Button
            size="md"
            variant="secondary"
            data-testid="referent-closures-add"
            disabled={fermetures.length >= 20}
            onClick={() => {
              const key = nextKey();
              setFermetures((rows) => [...rows, { key, du: "", au: "", motif: "" }]);
              focusRow(`#${CSS.escape(`${ids}-fermeture-${key}`)}`);
            }}
          >
            Ajouter une fermeture
          </Button>
        </div>
      </fieldset>

      <FormActions align="end">
        <Button type="submit" loading={pending} data-testid="referent-slots-submit">
          Enregistrer
        </Button>
      </FormActions>
    </form>
  );
}
