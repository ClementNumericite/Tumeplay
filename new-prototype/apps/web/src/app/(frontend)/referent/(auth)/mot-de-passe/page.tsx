import "@/components/referent/referent.css";
import { typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { ResetRequestForm } from "@/components/referent/ResetRequestForm";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function MotDePasseOubliePage() {
  return (
    <div className="ref-stack" data-testid="referent-reset-request">
      <h1 className="tmp-title-l">Mot de passe oublié</h1>
      <p>
        {typo(
          "Indiquez l'adresse e-mail de votre espace référent : vous recevrez un lien pour choisir un nouveau mot de passe.",
        )}
      </p>
      <ResetRequestForm />
      <p className="text-center">
        <Link href="/referent/connexion" className="ref-link" data-testid="referent-reset-back">
          Retour à la connexion
        </Link>
      </p>
    </div>
  );
}
