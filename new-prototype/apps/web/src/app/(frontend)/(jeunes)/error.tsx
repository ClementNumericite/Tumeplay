"use client";

import { Button, IconAlert, LinkButton, typo } from "@repo/ui";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { StatusScreen } from "@/components/shell/StatusScreen";
import { errorDigest } from "@/components/shell/error-digest";

export default function JeunesError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ContentColumn>
      <StatusScreen
        title="Oups ! Un problème est survenu"
        icon={<IconAlert />}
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
        Ce n'est pas de ta faute. Réessaie dans un instant ; si ça continue, reviens un peu plus
        tard.
      </StatusScreen>
    </ContentColumn>
  );
}
