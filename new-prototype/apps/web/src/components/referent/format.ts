import { formatDateLong, formatTime } from "@repo/domain";

/** "mardi 15 décembre à 14 h 05" in Cayenne time (pass through typo() before display). */
export function dateHeure(iso: string): string {
  const date = new Date(iso);
  return `${formatDateLong(date)} à ${formatTime(date)}`;
}

export function pluriel(n: number, singulier: string, plurielForme = `${singulier}s`): string {
  return `${n} ${n > 1 ? plurielForme : singulier}`;
}
