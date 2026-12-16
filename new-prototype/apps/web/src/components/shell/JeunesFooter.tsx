import { typo } from "@repo/ui";
import logo from "@repo/ui/assets/logo-tumeplay.png";
import Image from "next/image";
import Link from "next/link";

const LINKS = [
  { href: "/contact", label: "Nous contacter" },
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/charte", label: "Lire notre charte" },
  { href: "/statistiques", label: "Statistiques" },
] as const;

export interface JeunesFooterProps {
  /** Institutional line of the accueil global; hidden when empty. */
  mention?: string | null;
}

export function JeunesFooter({ mention }: JeunesFooterProps) {
  return (
    <footer className="tmp-shell-footer" data-testid="shell-footer">
      <div className="tmp-shell-footer__inner">
        <div className="tmp-shell-footer__brand">
          <Image src={logo} alt="" sizes="115px" />
          {mention ? (
            <p className="tmp-shell-footer__mention" data-testid="shell-footer-mention">
              {typo(mention)}
            </p>
          ) : null}
        </div>
        <nav aria-label="Informations">
          <ul className="tmp-shell-footer__links">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
