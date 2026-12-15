"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** After "Voir plus", moves focus (and the view) to the first newly shown content. */
export function FocusFromHash() {
  const searchParams = useSearchParams();
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith("contenu-")) return;
    const target = document.getElementById(id);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }, [searchParams]);
  return null;
}
