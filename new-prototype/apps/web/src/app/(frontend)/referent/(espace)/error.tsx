"use client";

import { Button, IconAlert, LinkButton } from "@repo/ui";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { StatusScreen } from "@/components/shell/StatusScreen";
import { errorDigest } from "@/components/shell/error-digest";

export default function ReferentError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ContentColumn>
      <StatusScreen
        title="Une erreur est survenue"
        icon={<IconAlert />}
        code={errorDigest(error)}
        actions={
          <>
            <Button onClick={retry}>Réessayer</Button>
            <LinkButton href="/referent" variant="ghost">
              Retour au tableau de bord
            </LinkButton>
          </>
        }
        data-testid="error"
      >
        Veuillez réessayer dans un instant. Si le problème persiste, contactez l'équipe TuMePlay en
        indiquant la référence ci-dessous.
      </StatusScreen>
    </ContentColumn>
  );
}
