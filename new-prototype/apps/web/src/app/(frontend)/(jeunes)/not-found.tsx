import { IconPoints, LinkButton, typo } from "@repo/ui";
import Link from "next/link";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { StatusScreen } from "@/components/shell/StatusScreen";

export default function JeunesNotFound() {
  return (
    <ContentColumn>
      <StatusScreen
        title="Oups, page introuvable !"
        icon={<IconPoints />}
        actions={
          <LinkButton href="/" linkComponent={Link}>
            {typo("Retour à l'accueil")}
          </LinkButton>
        }
        data-testid="not-found"
      >
        La page que tu cherches n'existe pas ou a été déplacée. Pas de panique, tout le reste est
        toujours là !
      </StatusScreen>
    </ContentColumn>
  );
}
