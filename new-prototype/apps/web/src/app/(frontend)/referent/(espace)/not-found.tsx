import { IconInfo, LinkButton } from "@repo/ui";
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
        Cette page n'existe pas ou n'est plus disponible. La commande que vous cherchez a peut-être
        été retirée par un autre référent.
      </StatusScreen>
    </ContentColumn>
  );
}
