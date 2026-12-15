import type { ReactNode } from "react";
import { getMentionInstitutionnelle } from "@/components/shell/accueil";
import { JeunesShell } from "@/components/shell/JeunesShell";
import { getSession } from "@/server/session";

export default async function JeunesLayout({ children }: { children: ReactNode }) {
  const [mention, session] = await Promise.all([getMentionInstitutionnelle(), getSession()]);
  return (
    <JeunesShell points={session?.points ?? 0} mention={mention}>
      {children}
    </JeunesShell>
  );
}
