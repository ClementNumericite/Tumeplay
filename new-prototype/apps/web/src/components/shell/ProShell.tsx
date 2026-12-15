import logo from "@repo/ui/assets/logo-tumeplay-pro.png";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ProNav } from "./ProNav";
import { MAIN_ID } from "./SkipLink";

export interface ProShellProps {
  /** Public name of the logged-in référent's structure. */
  structure: string;
  /** Right of the top bar: the logout button. */
  actions?: ReactNode;
  children: ReactNode;
}

export function ProShell({ structure, actions, children }: ProShellProps) {
  return (
    <div data-theme="pro" className="tmp-pro">
      <header className="tmp-pro-topbar" data-testid="referent-topbar">
        <div className="tmp-pro-topbar__inner">
          <Link href="/referent" className="tmp-pro-topbar__home">
            <Image src={logo} alt="TuMePlay, tableau de bord" sizes="104px" priority />
          </Link>
          <p className="tmp-pro-topbar__identity">
            <span className="tmp-pro-topbar__label">Espace référent</span>
            <span
              className="tmp-pro-topbar__structure"
              title={structure}
              data-testid="referent-structure"
            >
              {structure}
            </span>
          </p>
          {actions ? <div className="tmp-pro-topbar__actions">{actions}</div> : null}
        </div>
      </header>
      <div className="tmp-pro-body">
        <ProNav />
        <main id={MAIN_ID} tabIndex={-1} className="tmp-pro-main" data-testid="referent-main">
          {children}
        </main>
      </div>
    </div>
  );
}
