import "@/components/referent/referent.css";
import { Alert, typo } from "@repo/ui";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/referent/LoginForm";
import { currentReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Connexion à l'espace référent" };

type Props = { searchParams: Promise<{ deconnecte?: string; reinitialise?: string }> };

export default async function ConnexionPage({ searchParams }: Props) {
  if (await currentReferent()) redirect("/referent");
  const { deconnecte, reinitialise } = await searchParams;
  return (
    <div className="ref-stack" data-testid="referent-login">
      <h1 className="tmp-title-l">Connexion</h1>
      {reinitialise ? (
        <Alert tone="success" announce>
          {typo("Votre mot de passe a été modifié. Connectez-vous avec le nouveau mot de passe.")}
        </Alert>
      ) : deconnecte ? (
        <Alert tone="info" announce>
          {typo("Vous avez quitté l'espace référent.")}
        </Alert>
      ) : null}
      <p>
        {typo(
          "Connectez-vous avec l'adresse e-mail et le mot de passe transmis par l'équipe TuMePlay.",
        )}
      </p>
      <LoginForm />
    </div>
  );
}
