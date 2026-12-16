import { describe, expect, test } from "vitest";

import {
  addDays,
  endOfLocalDay,
  capitalizeFirst,
  formatClock,
  formatDateLong,
  formatDateShort,
  formatSlot,
  formatTime,
  isoWeekday,
  JOURS_SEMAINE,
  localDate,
  localDateTime,
  SERVICE_TIME_ZONE,
  SERVICE_UTC_OFFSET_MINUTES,
} from "../../src";

const utc = (iso: string) => new Date(iso);

describe("service time zone", () => {
  test("is Cayenne, three hours behind UTC", () => {
    expect(SERVICE_TIME_ZONE).toBe("America/Cayenne");
    expect(SERVICE_UTC_OFFSET_MINUTES).toBe(-180);
  });

  test("agrees with the platform time zone database all year round", () => {
    const format = new Intl.DateTimeFormat("en-CA", { timeZone: SERVICE_TIME_ZONE });
    for (let day = 0; day < 366; day += 5) {
      for (const hour of [0, 2, 3, 12, 23]) {
        const instant = new Date(Date.UTC(2026, 0, 1 + day, hour, 30));

        expect(localDate(instant)).toBe(format.format(instant));
      }
    }
  });

  test("names the days of the week from lundi (1) to dimanche (7)", () => {
    expect(JOURS_SEMAINE).toEqual({
      1: "lundi",
      2: "mardi",
      3: "mercredi",
      4: "jeudi",
      5: "vendredi",
      6: "samedi",
      7: "dimanche",
    });
  });
});

describe("localDate", () => {
  test.each([
    ["2026-12-22T02:59:59.999Z", "2026-12-21"],
    ["2026-12-22T03:00:00.000Z", "2026-12-22"],
    ["2026-12-22T15:00:00.000Z", "2026-12-22"],
    ["2026-12-23T02:59:59.999Z", "2026-12-22"],
    ["2027-01-01T02:59:59.999Z", "2026-12-31"],
    ["2027-01-01T03:00:00.000Z", "2027-01-01"],
    ["2026-03-01T02:00:00.000Z", "2026-02-28"],
    ["2028-03-01T02:00:00.000Z", "2028-02-29"],
    ["2026-03-29T01:30:00.000Z", "2026-03-28"],
    ["2026-10-25T02:30:00.000Z", "2026-10-24"],
  ])("reads %s as the Cayenne day %s", (instant, date) => {
    expect(localDate(utc(instant))).toBe(date);
  });

  test("throws on an invalid date", () => {
    expect(() => localDate(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe("localDateTime", () => {
  test.each([
    ["2026-12-22", "00:00", "2026-12-22T03:00:00.000Z"],
    ["2026-12-22", "14:00", "2026-12-22T17:00:00.000Z"],
    ["2026-12-22", "20:59", "2026-12-22T23:59:00.000Z"],
    ["2026-12-22", "21:00", "2026-12-23T00:00:00.000Z"],
    ["2026-12-31", "23:59", "2027-01-01T02:59:00.000Z"],
    ["2028-02-29", "08:00", "2028-02-29T11:00:00.000Z"],
    ["2026-03-29", "02:30", "2026-03-29T05:30:00.000Z"],
  ])("turns %s %s (Cayenne) into %s", (date, hhmm, instant) => {
    expect(localDateTime(date, hhmm).toISOString()).toBe(instant);
  });

  test("is the inverse of localDate", () => {
    const instant = localDateTime("2026-07-14", "09:45");

    expect(localDate(instant)).toBe("2026-07-14");
    expect(formatTime(instant)).toBe("9 h 45");
  });

  test.each([
    ["2026-02-29", "00:00"],
    ["2026-02-30", "00:00"],
    ["2026-04-31", "00:00"],
    ["2026-13-01", "00:00"],
    ["2026-00-10", "00:00"],
    ["2026-12-00", "00:00"],
    ["2026-12-32", "00:00"],
    ["0050-01-01", "00:00"],
    ["2026-12-22", "24:00"],
    ["2026-12-22", "23:60"],
    ["2026-12-22", "-1:00"],
    ["2026-12-22", "9:00"],
    ["2026-12-22", "09:5"],
    ["2026-12-22", "09h00"],
    ["2026-12-22", " 09:00"],
    ["2026-12-22", "09:00:00"],
    ["2026-12-22", ""],
    ["2026-1-5", "09:00"],
    ["22/12/2026", "09:00"],
    ["2026-12-22T09:00", "09:00"],
    [" 2026-12-22", "09:00"],
    ["", "09:00"],
    ["2026-12-22\n", "09:00"],
  ])("refuses %j %j instead of rolling it over", (date, hhmm) => {
    expect(() => localDateTime(date, hhmm)).toThrow(RangeError);
  });
});

describe("endOfLocalDay", () => {
  test.each([
    ["2026-12-22T03:00:00.000Z", "2026-12-23T02:59:59.999Z"],
    ["2026-12-22T17:00:00.000Z", "2026-12-23T02:59:59.999Z"],
    ["2026-12-23T02:59:59.999Z", "2026-12-23T02:59:59.999Z"],
    ["2026-12-22T02:59:59.999Z", "2026-12-22T02:59:59.999Z"],
    ["2026-12-31T20:00:00.000Z", "2027-01-01T02:59:59.999Z"],
    ["2028-02-29T12:00:00.000Z", "2028-03-01T02:59:59.999Z"],
  ])("ends the Cayenne day of %s at %s", (instant, end) => {
    expect(endOfLocalDay(utc(instant)).toISOString()).toBe(end);
  });

  test("stays on the same local day, one millisecond before the next one", () => {
    const end = endOfLocalDay(utc("2026-12-22T12:00:00.000Z"));

    expect(localDate(end)).toBe("2026-12-22");
    expect(localDate(new Date(end.getTime() + 1))).toBe("2026-12-23");
  });
});

describe("addDays", () => {
  test("adds whole days of 24 hours", () => {
    expect(addDays(utc("2026-12-22T17:00:00.000Z"), 7).toISOString()).toBe(
      "2026-12-29T17:00:00.000Z",
    );
    expect(addDays(utc("2026-12-30T17:00:00.000Z"), 3).toISOString()).toBe(
      "2027-01-02T17:00:00.000Z",
    );
    expect(addDays(utc("2026-03-01T17:00:00.000Z"), -1).toISOString()).toBe(
      "2026-02-28T17:00:00.000Z",
    );
    expect(addDays(utc("2026-12-22T17:00:00.000Z"), 0).toISOString()).toBe(
      "2026-12-22T17:00:00.000Z",
    );
  });

  test("keeps the Cayenne wall-clock time across the European DST changes", () => {
    const before = localDateTime("2026-03-27", "10:00");

    expect(formatTime(addDays(before, 3))).toBe("10 h 00");
    expect(localDate(addDays(before, 3))).toBe("2026-03-30");
  });

  test("does not mutate its argument", () => {
    const d = utc("2026-12-22T17:00:00.000Z");
    addDays(d, 5);

    expect(d.toISOString()).toBe("2026-12-22T17:00:00.000Z");
  });
});

describe("isoWeekday", () => {
  test.each([
    ["2026-12-21", 1],
    ["2026-12-22", 2],
    ["2026-12-23", 3],
    ["2026-12-24", 4],
    ["2026-12-25", 5],
    ["2026-12-26", 6],
    ["2026-12-27", 7],
    ["2027-01-01", 5],
    ["2028-02-29", 2],
  ])("gives %s the weekday %i", (date, weekday) => {
    expect(isoWeekday(date)).toBe(weekday);
  });

  test.each(["2026-02-30", "2026-12-22T00:00", "lundi", ""])("throws on %j", (date) => {
    expect(() => isoWeekday(date)).toThrow(RangeError);
  });
});

describe("formatters", () => {
  test("formats a long date with the French weekday and month", () => {
    expect(formatDateLong(localDateTime("2026-12-22", "14:00"))).toBe("mardi 22 décembre");
    expect(formatDateLong(localDateTime("2026-08-15", "00:00"))).toBe("samedi 15 août");
    expect(formatDateLong(localDateTime("2026-02-28", "23:59"))).toBe("samedi 28 février");
  });

  test("writes the first day of a month as 1er", () => {
    expect(formatDateLong(localDateTime("2027-01-01", "10:00"))).toBe("vendredi 1er janvier");
    expect(formatDateLong(localDateTime("2026-06-01", "10:00"))).toBe("lundi 1er juin");
  });

  test("uses the Cayenne day, not the UTC one", () => {
    const lateEvening = localDateTime("2026-12-31", "22:00");

    expect(lateEvening.getUTCDate()).toBe(1);
    expect(formatDateLong(lateEvening)).toBe("jeudi 31 décembre");
    expect(formatDateShort(lateEvening)).toBe("31/12/2026");
  });

  test("formats a short date as DD/MM/YYYY", () => {
    expect(formatDateShort(localDateTime("2026-12-22", "14:00"))).toBe("22/12/2026");
    expect(formatDateShort(localDateTime("2027-01-05", "00:00"))).toBe("05/01/2027");
  });

  test.each([
    ["00:00", "0 h 00"],
    ["08:05", "8 h 05"],
    ["14:00", "14 h 00"],
    ["23:59", "23 h 59"],
  ])("formats the time %s as %j", (hhmm, text) => {
    expect(formatTime(localDateTime("2026-12-22", hhmm))).toBe(text);
  });

  test("capitalises a date only where it starts a line or a label", () => {
    const slot = formatSlot(
      localDateTime("2026-12-17", "09:00"),
      localDateTime("2026-12-17", "11:00"),
    );
    expect(capitalizeFirst(slot)).toBe("Jeudi 17 décembre, 9 h 00 – 11 h 00");
    expect(`le ${formatDateLong(localDateTime("2026-12-17", "09:00"))}`).toBe(
      "le jeudi 17 décembre",
    );
    expect(capitalizeFirst("")).toBe("");
    expect(capitalizeFirst("état")).toBe("État");
  });

  test.each([
    ["08:00", "8 h 00"],
    ["17:00", "17 h 00"],
    ["23:55", "23 h 55"],
    ["8:00", "8:00"],
    ["", ""],
  ])("writes the form time %j as %j", (hhmm, text) => {
    expect(formatClock(hhmm)).toBe(text);
  });

  test("formats a slot with its day and both times", () => {
    expect(
      formatSlot(localDateTime("2026-12-22", "14:00"), localDateTime("2026-12-22", "16:00")),
    ).toBe("mardi 22 décembre, 14 h 00 – 16 h 00");
  });

  test.each([
    ["formatDateLong", () => formatDateLong(new Date(Number.NaN))],
    ["formatDateShort", () => formatDateShort(new Date(Number.NaN))],
    ["formatTime", () => formatTime(new Date(Number.NaN))],
    ["endOfLocalDay", () => endOfLocalDay(new Date(Number.NaN))],
  ])("%s throws on an invalid date", (_name, format) => {
    expect(format).toThrow(RangeError);
  });
});
