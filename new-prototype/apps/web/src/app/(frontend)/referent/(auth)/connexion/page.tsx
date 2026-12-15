import { Button, TextField } from "@repo/ui";
import type { Metadata } from "next";
import { FormActions } from "@/components/shell/FormActions";

export const metadata: Metadata = { title: "Connexion à l'espace référent" };

export default function ConnexionPage() {
  return (
    <div className="flex flex-col gap-5" data-testid="referent-login-placeholder">
      <h1 className="tmp-title-l">Connexion</h1>
      <p className="m-0">
        Connectez-vous avec l'adresse e-mail et le mot de passe transmis par l'équipe TuMePlay.
      </p>
      <TextField label="Adresse e-mail" type="email" autoComplete="username" disabled />
      <TextField label="Mot de passe" type="password" autoComplete="current-password" disabled />
      <FormActions className="mt-0">
        <Button block disabled>
          Se connecter
        </Button>
      </FormActions>
    </div>
  );
}
