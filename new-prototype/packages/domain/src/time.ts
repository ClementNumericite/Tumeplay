export const SERVICE_TIME_ZONE = "America/Cayenne";
export const SERVICE_UTC_OFFSET_MINUTES = -180;

export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const JOURS_SEMAINE: Record<IsoWeekday, string> = {
  1: "lundi",
  2: "mardi",
  3: "mercredi",
  4: "jeudi",
  5: "vendredi",
  6: "samedi",
  7: "dimanche",
};

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

const DAY_MS = 86_400_000;
const OFFSET_MS = SERVICE_UTC_OFFSET_MINUTES * 60_000;

// Cayenne has a fixed offset and no DST, so the UTC getters of the shifted date read its wall clock.
function wallClock(d: Date): Date {
  if (Number.isNaN(d.getTime())) throw new RangeError("Invalid date");
  return new Date(d.getTime() + OFFSET_MS);
}

export function localDate(d: Date): string {
  return wallClock(d).toISOString().slice(0, 10);
}

/** Throws a `RangeError` when `date` is not a real "YYYY-MM-DD" day or `hhmm` not "00:00".."23:59". */
export function localDateTime(date: string, hhmm: string): Date {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (day && time) {
    const wallClockTime = Date.UTC(
      Number(day[1]),
      Number(day[2]) - 1,
      Number(day[3]),
      Number(time[1]),
      Number(time[2]),
    );
    const result = new Date(wallClockTime - OFFSET_MS);
    // Date.UTC rolls impossible days over: 30 February would silently become 2 March.
    if (localDate(result) === date) return result;
  }
  throw new RangeError(`Invalid local date or time: "${date}" "${hhmm}"`);
}

export function endOfLocalDay(d: Date): Date {
  return new Date(localDateTime(localDate(d), "00:00").getTime() + DAY_MS - 1);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

export function isoWeekday(date: string): IsoWeekday {
  const sundayBased = wallClock(localDateTime(date, "00:00")).getUTCDay();
  return (sundayBased === 0 ? 7 : sundayBased) as IsoWeekday;
}

// Date convention of every screen and message: weekday, day ("1er" on the first) and month, in lowercase
// inside a sentence ("le jeudi 17 décembre") and through `capitalizeFirst` when it starts a line or a label.
export function formatDateLong(d: Date): string {
  const wall = wallClock(d);
  const dayOfMonth = wall.getUTCDate();
  return [
    JOURS_SEMAINE[isoWeekday(localDate(d))],
    dayOfMonth === 1 ? "1er" : dayOfMonth,
    MOIS[wall.getUTCMonth()],
  ].join(" ");
}

export function capitalizeFirst(text: string): string {
  return text.charAt(0).toLocaleUpperCase("fr-FR") + text.slice(1);
}

export function formatDateShort(d: Date): string {
  return localDate(d).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1");
}

/** "17:00" (form value) to "17 h 00"; any other text is returned unchanged. */
export function formatClock(hhmm: string): string {
  const time = /^(\d{2}):(\d{2})$/.exec(hhmm);
  return time ? `${Number(time[1])} h ${time[2]}` : hhmm;
}

export function formatTime(d: Date): string {
  const wall = wallClock(d);
  return `${wall.getUTCHours()} h ${String(wall.getUTCMinutes()).padStart(2, "0")}`;
}

export function formatSlot(debut: Date, fin: Date): string {
  return `${formatDateLong(debut)}, ${formatTime(debut)} – ${formatTime(fin)}`;
}
