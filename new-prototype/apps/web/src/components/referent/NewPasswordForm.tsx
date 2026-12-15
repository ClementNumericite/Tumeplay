"use client";

import { Button, TextField, typo } from "@repo/ui";
import { useActionState } from "react";
import { resetPasswordAction } from "@/app/(frontend)/referent/actions";
import { ETAT_INITIAL } from "./etat";
import { erreurDe, FormFeedback } from "./FormFeedback";

export function NewPasswordForm({ token, minLength }: { token: string; minLength: number }) {
  const [etat, action, pending] = useActionState(resetPasswordAction, ETAT_INITIAL);
  return (
    <form action={action} className="ref-stack" data-testid="referent-reset-form" noValidate>
      <FormFeedback etat={etat} testId="referent-reset-feedback" />
      <input type="hidden" name="token" value={token} />
      <TextField
        label="Nouveau mot de passe"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={minLength}
        description={typo(
          `Au moins ${minLength} caractères. Une phrase de plusieurs mots est idéale.`,
        )}
        error={erreurDe(etat, "password")}
        data-testid="referent-reset-password"
      />
      <TextField
        label="Confirmez le mot de passe"
        name="confirmation"
        type="password"
        autoComplete="new-password"
        required
        data-testid="referent-reset-confirmation"
      />
      <Button type="submit" block loading={pending} data-testid="referent-reset-submit">
        Enregistrer le mot de passe
      </Button>
    </form>
  );
}
