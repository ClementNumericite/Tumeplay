"use client";

import { Button, TextField, typo } from "@repo/ui";
import { useActionState } from "react";
import { changePasswordAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import { ETAT_INITIAL } from "./etat";
import { erreurDe, FormFeedback } from "./FormFeedback";

export function PasswordForm({ minLength }: { minLength: number }) {
  const [etat, action, pending] = useActionState(changePasswordAction, ETAT_INITIAL);
  return (
    <form action={action} className="ref-stack" data-testid="referent-password-form" noValidate>
      <FormFeedback etat={etat} testId="referent-password-feedback" />
      <TextField
        label="Mot de passe actuel"
        name="actuel"
        type="password"
        autoComplete="current-password"
        required
        error={erreurDe(etat, "actuel")}
        data-testid="referent-password-current"
      />
      <TextField
        label="Nouveau mot de passe"
        name="nouveau"
        type="password"
        autoComplete="new-password"
        required
        minLength={minLength}
        description={typo(`Au moins ${minLength} caractères.`)}
        error={erreurDe(etat, "nouveau")}
        data-testid="referent-password-new"
      />
      <TextField
        label="Confirmez le nouveau mot de passe"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        required
        data-testid="referent-password-confirmation"
      />
      <FormActions align="end">
        <Button type="submit" loading={pending} data-testid="referent-password-submit">
          Changer le mot de passe
        </Button>
      </FormActions>
    </form>
  );
}
