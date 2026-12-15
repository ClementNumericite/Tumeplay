import logo from "@repo/ui/assets/logo-tumeplay.png";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export interface ShellHeaderProps {
  /** Right side of the bar (the points pill on the site jeunes). */
  end?: ReactNode;
}

export function ShellHeader({ end }: ShellHeaderProps) {
  return (
    <header className="tmp-shell-header" data-testid="shell-header">
      <div className="tmp-shell-header__inner">
        <Link href="/" className="tmp-shell-logo" data-testid="shell-logo">
          <Image src={logo} alt="TuMePlay Guyane, accueil" sizes="140px" priority />
        </Link>
        {end}
      </div>
    </header>
  );
}
