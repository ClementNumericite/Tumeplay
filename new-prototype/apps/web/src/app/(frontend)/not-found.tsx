import { LinkButton, typo } from "@repo/ui";
import Link from "next/link";
import { MinimalShell } from "@/components/shell/MinimalShell";
import { StatusScreen } from "@/components/shell/StatusScreen";
import { ContentColumn } from "@/components/shell/ContentColumn";

export default function NotFound() {
  return (
    <MinimalShell>
      <ContentColumn>
        <StatusScreen
          title="Page introuvable"
          actions={
            <LinkButton href="/" linkComponent={Link}>
              {typo("Retour à l'accueil")}
            </LinkButton>
          }
          data-testid="not-found"
        >
          Cette page n'existe pas ou a été déplacée.
        </StatusScreen>
      </ContentColumn>
    </MinimalShell>
  );
}
