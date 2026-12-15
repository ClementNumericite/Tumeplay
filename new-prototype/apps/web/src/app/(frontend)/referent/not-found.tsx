import { IconInfo, LinkButton, typo } from "@repo/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { ProAuthShell } from "@/components/shell/ProAuthShell";
import { StatusScreen } from "@/components/shell/StatusScreen";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ReferentNotFound() {
  return (
    <ProAuthShell>
      <StatusScreen
        title="Page introuvable"
        icon={<IconInfo />}
        actions={
          <LinkButton href="/referent" linkComponent={Link}>
            {typo("Aller à l'espace référent")}
          </LinkButton>
        }
        data-testid="not-found"
      >
        {typo("Cette page n'existe pas ou a été déplacée.")}
      </StatusScreen>
    </ProAuthShell>
  );
}
