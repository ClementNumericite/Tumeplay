import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentReferent } from "@/components/shell/current-referent";
import { ProShell } from "@/components/shell/ProShell";
import { SignOutButton } from "@/components/shell/SignOutButton";
import { signOut } from "@/components/shell/sign-out";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default async function ReferentEspaceLayout({ children }: { children: ReactNode }) {
  const referent = await getCurrentReferent();
  if (!referent) redirect("/referent/connexion");
  return (
    <ProShell structure={referent.structure} actions={<SignOutButton action={signOut} />}>
      {children}
    </ProShell>
  );
}
