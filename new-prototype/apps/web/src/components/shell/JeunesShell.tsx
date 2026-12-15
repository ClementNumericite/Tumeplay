import type { ReactNode } from "react";
import { HeaderPoints } from "./HeaderPoints";
import { JeunesFooter } from "./JeunesFooter";
import { PointsProvider } from "./PointsProvider";
import { ShellHeader } from "./ShellHeader";
import { MAIN_ID } from "./SkipLink";

export interface JeunesShellProps {
  /** Balance of the anonymous session; 0 when there is none yet. */
  points: number;
  mention?: string | null;
  children: ReactNode;
}

export function JeunesShell({ points, mention, children }: JeunesShellProps) {
  return (
    <PointsProvider initialPoints={points}>
      <div className="tmp-shell">
        <ShellHeader end={<HeaderPoints />} />
        <main id={MAIN_ID} tabIndex={-1} className="tmp-shell-main" data-testid="shell-main">
          {children}
        </main>
        <JeunesFooter mention={mention} />
      </div>
    </PointsProvider>
  );
}
