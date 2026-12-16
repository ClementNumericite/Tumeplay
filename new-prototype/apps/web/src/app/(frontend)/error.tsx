"use client";

import { Button, LinkButton, typo } from "@repo/ui";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { MinimalShell } from "@/components/shell/MinimalShell";
import { StatusScreen } from "@/components/shell/StatusScreen";
import { errorDigest } from "@/components/shell/error-digest";

export default function FrontendError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <MinimalShell>
      <ContentColumn>
        <StatusScreen
          title="Oups ! Un problème est survenu"
          code={errorDigest(error)}
          actions={
            <>
              <Button onClick={retry}>Réessayer</Button>
              <LinkButton href="/" variant="ghost">
                {typo("Retour à l'accueil")}
              </LinkButton>
            </>
          }
          data-testid="error"
        >
          Le service ne répond pas pour le moment. Réessaie dans un instant.
        </StatusScreen>
      </ContentColumn>
    </MinimalShell>
  );
}
