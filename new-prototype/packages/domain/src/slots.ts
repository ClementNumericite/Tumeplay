import {
  addDays,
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

function slotError({ jour, debut, fin, capacite }: WeeklySlot): string | null {
  if (!Object.hasOwn(JOURS_SEMAINE, jour)) {
    return "Choisissez un jour de la semaine pour chaque créneau.";
  }
  const libelle = `Créneau du ${JOURS_SEMAINE[jour]}`;
  if (!isValidTime(debut) || !isValidTime(fin)) {
    return `${libelle} : les heures doivent être comprises entre 08:00 et 23:55, par tranches de 5 minutes.`;
  }
  if (fin <= debut) {
    return `${libelle} à ${debut} : l'heure de fin doit être après l'heure de début.`;
  }
  if (!Number.isInteger(capacite) || capacite < MIN_CAPACITY || capacite > MAX_CAPACITY) {
    return `${libelle} à ${debut} : le nombre de places doit être compris entre ${MIN_CAPACITY} et ${MAX_CAPACITY}.`;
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
    const overlapped = slots
      .slice(0, index)
      .find(
        (earlier) =>
          earlier.jour === slot.jour && earlier.debut < slot.fin && slot.debut < earlier.fin,
      );
    if (overlapped) {
      return `Deux créneaux du ${JOURS_SEMAINE[slot.jour]} se chevauchent (${overlapped.debut} – ${overlapped.fin} et ${slot.debut} – ${slot.fin}).`;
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
  const earliestStart = now.getTime() + delaiMinHeures * HOUR_MS;
  // A row edited outside the validated form must not break the public listing: it is skipped.
  const weeklySlots = creneaux.filter((slot) => slotError(slot) === null);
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
