"use client";

import { Button, TextareaField, typo } from "@repo/ui";
import { useActionState } from "react";
import { cancelAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import { ETAT_INITIAL } from "./etat";
import { keepValues } from "./keep-values";
import { erreurDe, FormFeedback } from "./FormFeedback";
import { MOTIF_MAX_LENGTH } from "./options";

export function CancelForm({ code }: { code: string }) {
  const [etat, action, pending] = useActionState(cancelAction, ETAT_INITIAL);
  return (
    <form
      action={action}
      onSubmit={keepValues(action)}
      className="ref-stack"
      data-testid="referent-cancel-form"
      noValidate
    >
      <FormFeedback etat={etat} testId="referent-cancel-error" />
      <input type="hidden" name="code" value={code} />
      <TextareaField
        label={typo("Motif de l'annulation")}
        name="motif"
        rows={3}
        required
        maxLength={MOTIF_MAX_LENGTH}
        description={typo(
          "Par exemple : structure fermée, demande du jeune. N'écrivez aucune information permettant d'identifier le jeune.",
        )}
        error={erreurDe(etat, "motif")}
        data-testid="referent-cancel-motif"
      />
      <FormActions align="end">
        <Button type="submit" loading={pending} data-testid="referent-cancel-submit">
          Annuler la commande
        </Button>
      </FormActions>
    </form>
  );
}
