import { formatDateLong, formatTime, localDate } from "@repo/domain";

export const HEURE_DE_GUYANE = "heure de Guyane";

export function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function jour(date: Date, now: Date): string {
  const year = localDate(date).slice(0, 4);
  return year === localDate(now).slice(0, 4)
    ? formatDateLong(date)
    : `${formatDateLong(date)} ${year}`;
}

/** "mardi 22 décembre à 9 h 00" in Guyane wall-clock time; the year is added when it is not `now`'s. */
export function formatGuyane(date: Date, now: Date = new Date()): string {
  return `${jour(date, now)} à ${formatTime(date)}`;
}

/** "mardi 22 décembre, 9 h 00 – 11 h 00, heure de Guyane", as `formatSlot` writes a slot. */
export function formatCreneauGuyane(debut: Date, fin: Date | null, now: Date = new Date()): string {
  const range = fin
    ? `${jour(debut, now)}, ${formatTime(debut)} – ${formatTime(fin)}`
    : formatGuyane(debut, now);
  return `${range}, ${HEURE_DE_GUYANE}`;
}

export function formatDateGuyane(date: Date, now?: Date): string {
  return `${formatGuyane(date, now)}, ${HEURE_DE_GUYANE}`;
}
