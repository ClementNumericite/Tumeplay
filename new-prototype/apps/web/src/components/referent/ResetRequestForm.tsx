"use client";

import { Button, TextField } from "@repo/ui";
import { useActionState } from "react";
import { requestResetAction } from "@/app/(frontend)/referent/actions";
import { ETAT_INITIAL } from "./etat";
import { erreurDe, FormFeedback } from "./FormFeedback";

export function ResetRequestForm() {
  const [etat, action, pending] = useActionState(requestResetAction, ETAT_INITIAL);
  return (
    <form
      action={action}
      className="ref-stack"
      data-testid="referent-reset-request-form"
      noValidate
    >
      <FormFeedback etat={etat} testId="referent-reset-request-feedback" />
      {etat.statut === "succes" ? null : (
        <>
          <TextField
            label="Adresse e-mail"
            name="email"
            type="email"
            autoComplete="username"
            required
            error={erreurDe(etat, "email")}
            data-testid="referent-reset-request-email"
          />
          <Button type="submit" block loading={pending} data-testid="referent-reset-request-submit">
            Recevoir un lien
          </Button>
        </>
      )}
    </form>
  );
}
