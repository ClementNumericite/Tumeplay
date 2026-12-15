import "@/components/referent/referent.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/(frontend)/referent/actions";
import { ProShell } from "@/components/shell/ProShell";
import { SignOutButton } from "@/components/shell/SignOutButton";
import { requireReferent } from "@/server/referent";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default async function ReferentEspaceLayout({ children }: { children: ReactNode }) {
  const referent = await requireReferent();
  return (
    <ProShell structure={referent.structure} actions={<SignOutButton action={logoutAction} />}>
      {children}
    </ProShell>
  );
}
