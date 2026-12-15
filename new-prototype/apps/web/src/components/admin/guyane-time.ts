import { formatTime, localDate, SERVICE_TIME_ZONE } from "@repo/domain";

const jour = new Intl.DateTimeFormat("fr-FR", {
  timeZone: SERVICE_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const jourAvecAnnee = new Intl.DateTimeFormat("fr-FR", {
  timeZone: SERVICE_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const HEURE_DE_GUYANE = "heure de Guyane";

export function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "mar. 22 déc. 9 h 00" in Guyane wall-clock time; the year is added when it is not `now`'s. */
export function formatGuyane(date: Date, now: Date = new Date()): string {
  const sameYear = localDate(date).slice(0, 4) === localDate(now).slice(0, 4);
  return `${(sameYear ? jour : jourAvecAnnee).format(date)} ${formatTime(date)}`;
}

/** "mar. 22 déc. 9 h 00 – 11 h 00, heure de Guyane". */
export function formatCreneauGuyane(debut: Date, fin: Date | null, now?: Date): string {
  const range = fin ? `${formatGuyane(debut, now)} – ${formatTime(fin)}` : formatGuyane(debut, now);
  return `${range}, ${HEURE_DE_GUYANE}`;
}

export function formatDateGuyane(date: Date, now?: Date): string {
  return `${formatGuyane(date, now)}, ${HEURE_DE_GUYANE}`;
}
