"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { IconBox, IconCalendar, IconDashboard, IconUser } from "./icons";

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Other paths that belong to this entry. */
  matches?: readonly string[];
}

const ITEMS: readonly NavItem[] = [
  {
    href: "/referent",
    label: "Tableau de bord",
    icon: IconDashboard,
    matches: ["/referent/commandes"],
  },
  { href: "/referent/creneaux", label: "Créneaux", icon: IconCalendar },
  { href: "/referent/stock", label: "Stock", icon: IconBox },
  { href: "/referent/compte", label: "Mon compte", icon: IconUser },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.href) return true;
  const prefixes =
    item.href === "/referent" ? (item.matches ?? []) : [item.href, ...(item.matches ?? [])];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function ProNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Espace référent" className="tmp-pro-nav" data-testid="referent-nav">
      <ul className="tmp-pro-nav__list">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="tmp-pro-nav__link"
                aria-current={isActive(pathname, item) ? "page" : undefined}
              >
                <Icon className="tmp-pro-nav__icon" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
