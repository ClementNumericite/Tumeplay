import { IconInfo, LinkButton, typo } from "@repo/ui";
import Link from "next/link";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { StatusScreen } from "@/components/shell/StatusScreen";

export default function ReferentNotFound() {
  return (
    <ContentColumn>
      <StatusScreen
        title="Page introuvable"
        icon={<IconInfo />}
        actions={
          <LinkButton href="/referent" linkComponent={Link}>
            Retour au tableau de bord
          </LinkButton>
        }
        data-testid="not-found"
      >
        {typo(
          "Cette page n'existe pas ou n'est plus disponible. La commande que vous cherchez n'est peut-être pas rattachée à votre structure.",
        )}
      </StatusScreen>
    </ContentColumn>
  );
}
