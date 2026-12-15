"use client";

import { Button, TextField, typo } from "@repo/ui";
import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/(frontend)/referent/actions";
import { ETAT_INITIAL } from "./etat";
import { FormFeedback } from "./FormFeedback";

export function LoginForm() {
  const [etat, action, pending] = useActionState(loginAction, ETAT_INITIAL);
  return (
    <form action={action} className="ref-stack" data-testid="referent-login-form" noValidate>
      <FormFeedback etat={etat} testId="referent-login-error" />
      <TextField
        label={typo("Adresse e-mail")}
        name="email"
        type="email"
        autoComplete="username"
        required
        defaultValue={etat.valeurs?.email}
        data-testid="referent-login-email"
      />
      <TextField
        label="Mot de passe"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        data-testid="referent-login-password"
      />
      <Button type="submit" block loading={pending} data-testid="referent-login-submit">
        Se connecter
      </Button>
      <p className="m-0 text-center">
        <Link
          href="/referent/mot-de-passe"
          className="ref-link"
          data-testid="referent-login-forgot"
        >
          {typo("Mot de passe oublié ?")}
        </Link>
      </p>
    </form>
  );
}
