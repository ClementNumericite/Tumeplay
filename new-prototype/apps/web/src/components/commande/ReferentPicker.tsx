"use client";

import { formatSlot } from "@repo/domain";
import {
  Alert,
  Button,
  Card,
  Chip,
  EmptyState,
  LinkButton,
  RadioCards,
  ToggleChip,
  VisuallyHidden,
  typo,
} from "@repo/ui";
import { useActionState, useEffect, useRef, useState } from "react";
import { FormActions } from "@/components/shell";
import type { CommunePublique, ReferentCommande } from "@/server/commandes/catalogue";
import { creneauLibelle } from "./format";
import { IconCalendar, IconClock, IconPin } from "./icons";
import type { EtatFormulaire } from "./types";

const TYPES_STRUCTURE: Record<NonNullable<ReferentCommande["typeStructure"]>, string> = {
  sante: "Santé",
  scolaire: "Établissement scolaire",
  association: "Association",
  institution: "Institution",
  autre: "Autre structure",
};

export interface ReferentPickerProps {
  referents: ReferentCommande[];
  communes: CommunePublique[];
  horizonJours: number;
  initial: { communeId?: number; referentId?: number; creneauCle?: string };
  action: (previous: EtatFormulaire, formData: FormData) => Promise<EtatFormulaire>;
}

export function ReferentPicker({
  referents,
  communes,
  horizonJours,
  initial,
  action,
}: ReferentPickerProps) {
  const [etat, formAction, pending] = useActionState(action, {});
  const [communeId, setCommuneId] = useState<number | null>(initial.communeId ?? null);
  const [selected, setSelected] = useState<number | null>(initial.referentId ?? null);
  const [creneau, setCreneau] = useState<string | null>(initial.creneauCle ?? null);
  const slotsRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const visibles = referents.filter((r) => communeId === null || r.commune.id === communeId);

  useEffect(() => {
    if (moved.current) slotsRef.current?.focus();
  }, [selected]);

  useEffect(() => {
    if (!etat.essai) return;
    (etat.champ === "creneau" ? slotsRef : alertRef).current?.focus();
  }, [etat.essai, etat.champ]);

  function choose(referentId: number) {
    moved.current = true;
    setSelected(referentId);
    setCreneau(null);
    window.history.replaceState(null, "", `?referent=${referentId}`);
  }

  return (
    <form action={formAction} className="tmp-commande-referents" data-testid="commande-referents">
      <div className="tmp-commande-communes" role="group" aria-labelledby="commande-communes-label">
        <p id="commande-communes-label" className="tmp-commande-communes__label">
          Ta commune
        </p>
        <div className="tmp-commande-communes__chips">
          <ToggleChip
            pressed={communeId === null}
            onClick={() => setCommuneId(null)}
            data-testid="commande-commune-toutes"
          >
            Toutes
          </ToggleChip>
          {communes.map((commune) => (
            <ToggleChip
              key={commune.id}
              pressed={communeId === commune.id}
              onClick={() => setCommuneId(commune.id)}
              data-testid="commande-commune-chip"
            >
              {commune.nom}
            </ToggleChip>
          ))}
        </div>
      </div>
      <p className="tmp-commande-referents__count" aria-live="polite">
        {visibles.length} {visibles.length > 1 ? "référents" : "référent"}
      </p>

      {visibles.length === 0 ? (
        <EmptyState title="Aucun référent dans cette commune" headingLevel={2}>
          {typo("Choisis une autre commune pour voir les référents proches.")}
        </EmptyState>
      ) : (
        <ul className="tmp-commande-referents__list">
          {visibles.map((referent) => {
            const isSelected = referent.id === selected;
            const prochain = referent.creneaux.find((c) => c.placesRestantes > 0);
            return (
              <li
                key={referent.id}
                className="tmp-commande-referent"
                data-selected={isSelected || undefined}
              >
                <Card
                  as="article"
                  headingLevel={2}
                  title={typo(referent.structure)}
                  aria-current={isSelected ? "true" : undefined}
                  data-testid="commande-referent-card"
                  footer={
                    isSelected ? (
                      <Chip tone="success">Référent choisi</Chip>
                    ) : (
                      <LinkButton
                        href={`?referent=${referent.id}`}
                        variant="secondary"
                        size="md"
                        onClick={(event) => {
                          event.preventDefault();
                          choose(referent.id);
                        }}
                        data-testid="commande-referent-choose"
                      >
                        Choisir ce référent
                        <VisuallyHidden>{typo(` : ${referent.structure}`)}</VisuallyHidden>
                      </LinkButton>
                    )
                  }
                >
                  <ul className="tmp-commande-referent__chips" aria-label="Caractéristiques">
                    <li>
                      <Chip tone="neutral">{referent.commune.nom}</Chip>
                    </li>
                    {referent.typeStructure ? (
                      <li>
                        <Chip tone="info">{TYPES_STRUCTURE[referent.typeStructure]}</Chip>
                      </li>
                    ) : null}
                    {referent.reserveAuxEleves ? (
                      <li>
                        <Chip tone="warning" data-testid="commande-referent-eleves">
                          Réservé aux élèves
                        </Chip>
                      </li>
                    ) : null}
                  </ul>
                  {referent.nomContact ? (
                    <p className="tmp-commande-referent__contact">{typo(referent.nomContact)}</p>
                  ) : null}
                  {referent.adresse ? (
                    <p className="tmp-commande-referent__row">
                      <IconPin className="tmp-commande-referent__icon" />
                      <span>
                        <VisuallyHidden>{typo("Adresse : ")}</VisuallyHidden>
                        {typo(referent.adresse)}
                      </span>
                    </p>
                  ) : null}
                  {referent.horaires ? (
                    <details
                      className="tmp-commande-horaires"
                      data-testid="commande-referent-horaires"
                    >
                      <summary>
                        <IconClock className="tmp-commande-referent__icon" />
                        <span className="tmp-commande-horaires__closed">Voir les horaires</span>
                        <span className="tmp-commande-horaires__open">Cacher les horaires</span>
                      </summary>
                      <p>{typo(referent.horaires)}</p>
                    </details>
                  ) : null}
                  <p className="tmp-commande-referent__row">
                    <IconCalendar className="tmp-commande-referent__icon" />
                    <span>
                      {prochain
                        ? typo(
                            `Prochain créneau : ${formatSlot(new Date(prochain.debut), new Date(prochain.fin))}`,
                          )
                        : typo(`Aucun créneau libre dans les ${horizonJours} prochains jours.`)}
                    </span>
                  </p>
                </Card>
                {isSelected ? (
                  <div
                    ref={slotsRef}
                    tabIndex={-1}
                    className="tmp-commande-creneaux"
                    data-testid="commande-creneaux"
                  >
                    <input type="hidden" name="referentId" value={referent.id} />
                    {referent.creneaux.length === 0 ? (
                      <Alert tone="info">
                        {typo(
                          "Ce référent n'a pas de créneau dans les prochains jours. Choisis-en un autre.",
                        )}
                      </Alert>
                    ) : (
                      <RadioCards
                        name="creneauCle"
                        legend="Choisis ton créneau"
                        description={typo(
                          "Le nombre de places restantes est indiqué pour chaque créneau.",
                        )}
                        required
                        value={creneau ?? ""}
                        onChange={(value) => setCreneau(value)}
                        error={etat.champ === "creneau" ? typo(etat.message ?? "") : undefined}
                        options={referent.creneaux.map((c) => ({
                          value: c.cle,
                          label: creneauLibelle(c.debut, c.fin),
                          meta:
                            c.placesRestantes > 0
                              ? `${c.placesRestantes} ${c.placesRestantes > 1 ? "places" : "place"}`
                              : "Complet",
                          disabled: c.placesRestantes === 0,
                        }))}
                      />
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div ref={alertRef} tabIndex={-1}>
        {etat.message && etat.champ !== "creneau" ? (
          <Alert tone="danger" announce>
            {typo(etat.message)}
          </Alert>
        ) : null}
      </div>
      {selected !== null ? (
        <FormActions sticky>
          <Button type="submit" block loading={pending} data-testid="commande-referent-submit">
            Suivant
          </Button>
        </FormActions>
      ) : null}
    </form>
  );
}
