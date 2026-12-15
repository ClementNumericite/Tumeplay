import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { PasswordForm } from "@/components/referent/PasswordForm";
import { ProfileForm } from "@/components/referent/ProfileForm";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import { Section } from "@/components/shell/Section";
import { MIN_PASSWORD_LENGTH } from "@/hooks/password-policy";
import { getProfile, requireReferent } from "@/server/referent";

export const metadata: Metadata = { title: "Mon compte" };

export default async function ComptePage() {
  const referent = await requireReferent();
  const profil = await getProfile(referent.id);
  return (
    <ContentColumn data-testid="referent-account">
      <PageTitle
        title="Mon compte"
        intro={typo(
          `${profil.commune ? `Commune : ${profil.commune}. ` : ""}Pour changer d'adresse e-mail de connexion ou de commune, contactez l'équipe TuMePlay.`,
        )}
      />
      <Section title="Ma structure">
        <ProfileForm profil={profil} />
      </Section>
      <Section title="Mot de passe">
        <PasswordForm minLength={MIN_PASSWORD_LENGTH} />
      </Section>
    </ContentColumn>
  );
}
