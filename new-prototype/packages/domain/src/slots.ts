import {
  addDays,
  formatClock,
  formatDateLong,
  isoWeekday,
  type IsoWeekday,
  JOURS_SEMAINE,
  localDate,
  localDateTime,
} from "./time";

export type WeeklySlot = { jour: IsoWeekday; debut: string; fin: string; capacite: number };
export type Closure = { du: string; au: string };
export type SlotOccurrence = {
  cle: string;
  date: string;
  debut: Date;
  fin: Date;
  capacite: number;
};

const MAX_WEEKLY_SLOTS = 20;
const MIN_CAPACITY = 1;
const MAX_CAPACITY = 50;
const HOUR_MS = 3_600_000;

export function isValidTime(hhmm: string): boolean {
  return /^(?:0[89]|1\d|2[0-3]):[0-5][05]$/.test(hhmm);
}

function isIsoWeekday(jour: unknown): jour is IsoWeekday {
  return Number.isInteger(jour) && (jour as number) >= 1 && (jour as number) <= 7;
}

function overlaps(a: WeeklySlot, b: WeeklySlot): boolean {
  return a.jour === b.jour && a.debut < b.fin && b.debut < a.fin;
}

function slotError({ jour, debut, fin, capacite }: WeeklySlot): string | null {
  if (!isIsoWeekday(jour)) {
    return "Choisissez un jour de la semaine pour chaque créneau.";
  }
  const libelle = `Créneau du ${JOURS_SEMAINE[jour]}`;
  if (!isValidTime(debut) || !isValidTime(fin)) {
    return `${libelle} : les heures doivent être comprises entre 8 h 00 et 23 h 55, par tranches de 5 minutes.`;
  }
  if (fin <= debut) {
    return `${libelle} à ${formatClock(debut)} : l'heure de fin doit être après l'heure de début.`;
  }
  if (!Number.isInteger(capacite) || capacite < MIN_CAPACITY || capacite > MAX_CAPACITY) {
    return `${libelle} à ${formatClock(debut)} : le nombre de places doit être compris entre ${MIN_CAPACITY} et ${MAX_CAPACITY}.`;
  }
  return null;
}

export function validateWeeklySlots(slots: WeeklySlot[]): string | null {
  if (slots.length > MAX_WEEKLY_SLOTS) {
    return `Vous pouvez enregistrer ${MAX_WEEKLY_SLOTS} créneaux au maximum.`;
  }
  for (const [index, slot] of slots.entries()) {
    const error = slotError(slot);
    if (error) return error;
    const overlapped = slots.slice(0, index).find((earlier) => overlaps(earlier, slot));
    if (overlapped) {
      return `Deux créneaux du ${JOURS_SEMAINE[slot.jour]} se chevauchent (${formatClock(overlapped.debut)} – ${formatClock(overlapped.fin)} et ${formatClock(slot.debut)} – ${formatClock(slot.fin)}).`;
    }
  }
  return null;
}

function isLocalDate(date: string): boolean {
  try {
    localDateTime(date, "00:00");
    return true;
  } catch {
    return false;
  }
}

export function validateClosures(fermetures: Closure[]): string | null {
  for (const { du, au } of fermetures) {
    if (!isLocalDate(du) || !isLocalDate(au)) {
      return "Indiquez une date de début et une date de fin valides pour chaque fermeture.";
    }
    if (au < du) {
      return `Fermeture du ${formatDateLong(localDateTime(du, "00:00"))} : la date de fin doit être le même jour ou après la date de début.`;
    }
  }
  return null;
}

export function upcomingSlots(input: {
  creneaux: WeeklySlot[];
  fermetures: Closure[];
  now: Date;
  horizonJours: number;
  delaiMinHeures: number;
}): SlotOccurrence[] {
  const { creneaux, fermetures, now, horizonJours, delaiMinHeures } = input;
  // A slot that has already started is never offered, whatever the notice setting says.
  const earliestStart = now.getTime() + Math.max(0, delaiMinHeures) * HOUR_MS;
  if (Number.isNaN(earliestStart) || !Number.isFinite(horizonJours)) return [];
  // Rows edited outside the validated form (invalid, or overlapping an earlier row) are skipped.
  const weeklySlots: WeeklySlot[] = [];
  for (const slot of creneaux) {
    if (slotError(slot) === null && !weeklySlots.some((kept) => overlaps(kept, slot))) {
      weeklySlots.push(slot);
    }
  }
  const occurrences: SlotOccurrence[] = [];
  for (let daysAhead = 0; daysAhead <= horizonJours; daysAhead++) {
    const date = localDate(addDays(now, daysAhead));
    if (fermetures.some(({ du, au }) => du <= date && date <= au)) continue;
    const jour = isoWeekday(date);
    for (const slot of weeklySlots) {
      if (slot.jour !== jour) continue;
      const debut = localDateTime(date, slot.debut);
      if (debut.getTime() < earliestStart) continue;
      occurrences.push({
        cle: `${date}T${slot.debut}`,
        date,
        debut,
        fin: localDateTime(date, slot.fin),
        capacite: slot.capacite,
      });
    }
  }
  return occurrences.toSorted((a, b) => a.debut.getTime() - b.debut.getTime());
}

export function findSlot(
  input: Parameters<typeof upcomingSlots>[0],
  cle: string,
): SlotOccurrence | null {
  return upcomingSlots(input).find((occurrence) => occurrence.cle === cle) ?? null;
}
