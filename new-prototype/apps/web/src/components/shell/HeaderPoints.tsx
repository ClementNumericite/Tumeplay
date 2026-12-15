"use client";

import { PointsPill } from "@repo/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePoints } from "./PointsProvider";

const ROUTES_WITHOUT_POINTS = ["/bienvenue"];

export function HeaderPoints() {
  const { points } = usePoints();
  const pathname = usePathname();
  if (ROUTES_WITHOUT_POINTS.some((route) => pathname.startsWith(route))) return null;
  return (
    <div data-testid="shell-points">
      <PointsPill points={points} href="/commande" hint="commander ta box" linkComponent={Link} />
    </div>
  );
}
