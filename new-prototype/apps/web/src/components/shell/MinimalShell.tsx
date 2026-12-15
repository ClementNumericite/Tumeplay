import type { ReactNode } from "react";
import { ShellHeader } from "./ShellHeader";
import { MAIN_ID } from "./SkipLink";

/** Dark frame without data access, for states rendered outside the (jeunes) layout. */
export function MinimalShell({ children }: { children: ReactNode }) {
  return (
    <div className="tmp-shell">
      <ShellHeader />
      <main id={MAIN_ID} tabIndex={-1} className="tmp-shell-main" data-testid="shell-main">
        {children}
      </main>
    </div>
  );
}
