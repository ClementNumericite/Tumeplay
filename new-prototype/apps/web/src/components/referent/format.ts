import { formatDateShort, formatTime } from "@repo/domain";

/** "15/12/2026, 14 h 05" in Cayenne time (pass through typo() before display). */
export function dateHeure(iso: string): string {
  const date = new Date(iso);
  return `${formatDateShort(date)}, ${formatTime(date)}`;
}

export function pluriel(n: number, singulier: string, plurielForme = `${singulier}s`): string {
  return `${n} ${n > 1 ? plurielForme : singulier}`;
}
