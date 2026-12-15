import "@/components/referent/referent.css";
import { typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { NewPasswordForm } from "@/components/referent/NewPasswordForm";
import { MIN_PASSWORD_LENGTH } from "@/hooks/password-policy";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

export default async function NouveauMotDePassePage({ params }: Props) {
  const { token } = await params;
  return (
    <div className="ref-stack" data-testid="referent-reset">
      <h1 className="tmp-title-l">Nouveau mot de passe</h1>
      <p>{typo("Choisissez le nouveau mot de passe de votre espace référent.")}</p>
      <NewPasswordForm
        token={decodeURIComponent(token).slice(0, 200)}
        minLength={MIN_PASSWORD_LENGTH}
      />
      <p className="text-center">
        <Link href="/referent/mot-de-passe" className="ref-link">
          Demander un nouveau lien
        </Link>
      </p>
    </div>
  );
}
