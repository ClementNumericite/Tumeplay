"use client";

import { capitalizeFirst } from "@repo/domain";
import { Button, EmptyState, RadioCards, typo } from "@repo/ui";
import { useActionState } from "react";
import { rescheduleAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import type { CreneauLibre } from "@/server/referent";
import { ETAT_INITIAL } from "./etat";
import { erreurDe, FormFeedback } from "./FormFeedback";

export function RescheduleForm({ code, creneaux }: { code: string; creneaux: CreneauLibre[] }) {
  const [etat, action, pending] = useActionState(rescheduleAction, ETAT_INITIAL);
  const libres = creneaux.filter((c) => c.placesRestantes > 0);
  if (libres.length === 0) {
    return (
      <EmptyState title="Aucun créneau libre" headingLevel={2}>
        {typo(
          "Ajoutez un créneau ou retirez une fermeture dans « Créneaux », puis revenez sur cette commande.",
        )}
      </EmptyState>
    );
  }
  return (
    <form action={action} className="ref-stack" data-testid="referent-reschedule-form" noValidate>
      <FormFeedback etat={etat} testId="referent-reschedule-error" />
      <input type="hidden" name="code" value={code} />
      <RadioCards
        name="creneau"
        legend="Nouveau créneau"
        required
        error={erreurDe(etat, "creneau")}
        description={typo("Le jeune recevra un SMS avec le nouveau créneau.")}
        options={libres.map((creneau) => ({
          value: creneau.cle,
          label: typo(capitalizeFirst(creneau.libelle)),
          meta: `${creneau.placesRestantes} place${creneau.placesRestantes > 1 ? "s" : ""}`,
        }))}
      />
      <FormActions align="end">
        <Button type="submit" loading={pending} data-testid="referent-reschedule-submit">
          Reprogrammer
        </Button>
      </FormActions>
    </form>
  );
}
