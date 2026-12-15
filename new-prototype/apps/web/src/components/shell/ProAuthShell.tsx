import logo from "@repo/ui/assets/logo-tumeplay-pro.png";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MAIN_ID } from "./SkipLink";

export function ProAuthShell({ children }: { children: ReactNode }) {
  return (
    <div data-theme="pro" className="tmp-pro-auth">
      <header className="tmp-pro-auth__brand">
        <Image src={logo} alt="TuMePlay" sizes="168px" priority />
        <span className="tmp-pro-auth__label">Espace référent</span>
      </header>
      <main
        id={MAIN_ID}
        tabIndex={-1}
        className="tmp-pro-auth__card"
        data-surface="light"
        data-testid="referent-auth-card"
      >
        {children}
      </main>
      <footer className="tmp-pro-auth__footer">
        <p>Accès réservé aux référents partenaires de TuMePlay Guyane.</p>
        <Link href="/">Aller sur le site TuMePlay</Link>
      </footer>
    </div>
  );
}
