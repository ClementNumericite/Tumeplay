export interface ScrollLockTarget {
  style: { overflow: string };
}

let activeLocks = 0;
let savedOverflow = "";

/** Nested-safe: the original overflow comes back when the last lock is released. */
export function lockScroll(target: ScrollLockTarget): () => void {
  if (activeLocks === 0) {
    savedOverflow = target.style.overflow;
    target.style.overflow = "hidden";
  }
  activeLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks -= 1;
    if (activeLocks === 0) target.style.overflow = savedOverflow;
  };
}

/**
 * Element that must receive focus for Tab to stay inside the dialog, or `undefined` when the
 * browser's default move already stays inside.
 */
export function nextFocusTarget<T>(
  focusables: readonly T[],
  active: T | null,
  backwards: boolean,
): T | undefined {
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (first === undefined || last === undefined) return undefined;
  const index = active === null ? -1 : focusables.indexOf(active);
  if (index === -1) return backwards ? last : first;
  if (backwards && index === 0) return last;
  if (!backwards && index === focusables.length - 1) return first;
  return undefined;
}

export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");
