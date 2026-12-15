"use client";

import { useEffect } from "react";

/** Moves focus to the element with `targetId` after a navigation that revealed it. */
export function FocusOnMount({ targetId }: { targetId: string }) {
  useEffect(() => {
    document.getElementById(targetId)?.focus();
  }, [targetId]);
  return null;
}
