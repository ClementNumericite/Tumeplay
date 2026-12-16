import { describe, expect, test } from "vitest";

import {
  findSlot,
  isValidTime,
  isoWeekday,
  localDateTime,
  upcomingSlots,
  validateClosures,
  validateWeeklySlots,
  type Closure,
  type WeeklySlot,
} from "../../src";

const slot = (jour: number, debut: string, fin: string, capacite = 5) =>
  ({ jour, debut, fin, capacite }) as WeeklySlot;

// Monday 21 December 2026, 10:00 in Cayenne.
const MONDAY_10H = localDateTime("2026-12-21", "10:00");

function listing(
  overrides: Partial<Parameters<typeof upcomingSlots>[0]> = {},
): Parameters<typeof upcomingSlots>[0] {
  return {
    creneaux: [slot(1, "14:00", "16:00"), slot(2, "09:00", "12:00", 3)],
    fermetures: [],
    now: MONDAY_10H,
    horizonJours: 14,
    delaiMinHeures: 12,
    ...overrides,
  };
}

const keys = (input: Parameters<typeof upcomingSlots>[0]) =>
  upcomingSlots(input).map(({ cle }) => cle);

describe("isValidTime", () => {
  test.each(["08:00", "08:05", "09:30", "12:45", "19:55", "23:00", "23:55"])(
    "accepts %s",
    (hhmm) => {
      expect(isValidTime(hhmm)).toBe(true);
    },
  );

  test.each([
    "07:55",
    "00:00",
    "23:59",
    "24:00",
    "08:01",
    "08:58",
    "12:60",
    "12:65",
    "25:00",
    "8:00",
    "08:0",
    "08h00",
    "08:00 ",
    " 08:00",
    "08:00:00",
    "",
    "0800",
    "٠٨:00",
  ])("refuses %j", (hhmm) => {
    expect(isValidTime(hhmm)).toBe(false);
  });
});

describe("validateWeeklySlots", () => {
  test("accepts no slot at all", () => {
    expect(validateWeeklySlots([])).toBeNull();
  });

  test("accepts adjacent slots and slots at the same time on different days", () => {
    expect(
      validateWeeklySlots([
        slot(1, "08:00", "10:00"),
        slot(1, "10:00", "12:00"),
        slot(2, "08:00", "10:00"),
        slot(7, "22:00", "23:55"),
      ]),
    ).toBeNull();
  });

  test("accepts capacities from 1 to 50", () => {
    expect(validateWeeklySlots([slot(1, "08:00", "09:00", 1)])).toBeNull();
    expect(validateWeeklySlots([slot(1, "08:00", "09:00", 50)])).toBeNull();
  });

  test.each([0, 51, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuses a capacity of %s",
    (capacite) => {
      expect(validateWeeklySlots([slot(3, "08:00", "09:00", capacite)])).toBe(
        "Créneau du mercredi à 8 h 00 : le nombre de places doit être compris entre 1 et 50.",
      );
    },
  );

  test.each([
    ["17:00", "17:00"],
    ["17:00", "16:55"],
  ])("refuses a slot from %s to %s, with the time written as on screen", (debut, fin) => {
    expect(validateWeeklySlots([slot(4, debut, fin)])).toBe(
      "Créneau du jeudi à 17 h 00 : l'heure de fin doit être après l'heure de début.",
    );
  });

  test.each([
    ["07:00", "09:00"],
    ["08:00", "24:00"],
    ["08:03", "09:00"],
    ["8:00", "09:00"],
    ["", ""],
  ])("refuses the times %j – %j", (debut, fin) => {
    expect(validateWeeklySlots([slot(5, debut, fin)])).toBe(
      "Créneau du vendredi : les heures doivent être comprises entre 8 h 00 et 23 h 55, par tranches de 5 minutes.",
    );
  });

  test.each([0, 8, -1, 1.5, Number.NaN, "1", "lundi", null])("refuses the day %j", (jour) => {
    expect(validateWeeklySlots([slot(jour as number, "08:00", "09:00")])).toBe(
      "Choisissez un jour de la semaine pour chaque créneau.",
    );
  });

  test.each([
    [slot(1, "09:00", "11:00"), slot(1, "10:00", "12:00"), "9 h 00 – 11 h 00 et 10 h 00 – 12 h 00"],
    [slot(1, "09:00", "12:00"), slot(1, "10:00", "11:00"), "9 h 00 – 12 h 00 et 10 h 00 – 11 h 00"],
    [slot(1, "10:00", "11:00"), slot(1, "09:00", "12:00"), "10 h 00 – 11 h 00 et 9 h 00 – 12 h 00"],
    [
      slot(1, "10:00", "11:00"),
      slot(1, "10:00", "11:00"),
      "10 h 00 – 11 h 00 et 10 h 00 – 11 h 00",
    ],
    [slot(1, "10:00", "12:00"), slot(1, "08:00", "10:05"), "10 h 00 – 12 h 00 et 8 h 00 – 10 h 05"],
  ] as const)("refuses overlapping slots on the same day", (first, second, ranges) => {
    expect(validateWeeklySlots([slot(2, "10:00", "11:00"), first, second])).toBe(
      `Deux créneaux du lundi se chevauchent (${ranges}).`,
    );
  });

  test("accepts 20 slots and refuses 21", () => {
    const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;
    const fine = Array.from({ length: 20 }, (_, index) =>
      slot((index % 7) + 1, hour(8 + Math.floor(index / 7)), hour(9 + Math.floor(index / 7))),
    );

    expect(validateWeeklySlots(fine)).toBeNull();
    expect(validateWeeklySlots([...fine, slot(7, "20:00", "21:00")])).toBe(
      "Vous pouvez enregistrer 20 créneaux au maximum.",
    );
  });

  test("reports the first problem in input order", () => {
    expect(
      validateWeeklySlots([
        slot(1, "08:00", "09:00"),
        slot(6, "10:00", "09:00"),
        slot(1, "08:30", "09:30"),
      ]),
    ).toBe("Créneau du samedi à 10 h 00 : l'heure de fin doit être après l'heure de début.");
  });
});

describe("validateClosures", () => {
  test("accepts no closure, a one-day closure and a closure over a new year", () => {
    expect(validateClosures([])).toBeNull();
    expect(validateClosures([{ du: "2026-12-24", au: "2026-12-24" }])).toBeNull();
    expect(validateClosures([{ du: "2026-12-19", au: "2027-01-04" }])).toBeNull();
  });

  test("refuses a closure that ends before it starts", () => {
    expect(validateClosures([{ du: "2027-01-04", au: "2026-12-19" }])).toBe(
      "Fermeture du lundi 4 janvier : la date de fin doit être le même jour ou après la date de début.",
    );
  });

  test.each([
    { du: "", au: "2026-12-24" },
    { du: "2026-12-24", au: "" },
    { du: "2026-02-30", au: "2026-03-02" },
    { du: "2026-1-5", au: "2026-01-10" },
    { du: "24/12/2026", au: "2026-12-25" },
  ])("refuses the dates %j", (fermeture) => {
    expect(validateClosures([fermeture])).toBe(
      "Indiquez une date de début et une date de fin valides pour chaque fermeture.",
    );
  });
});

describe("upcomingSlots", () => {
  test("lists the weekly slots in the horizon, sorted, with their Cayenne times", () => {
    expect(upcomingSlots(listing({ horizonJours: 8 }))).toEqual([
      {
        cle: "2026-12-22T09:00",
        date: "2026-12-22",
        debut: new Date("2026-12-22T12:00:00.000Z"),
        fin: new Date("2026-12-22T15:00:00.000Z"),
        capacite: 3,
      },
      {
        cle: "2026-12-28T14:00",
        date: "2026-12-28",
        debut: new Date("2026-12-28T17:00:00.000Z"),
        fin: new Date("2026-12-28T19:00:00.000Z"),
        capacite: 5,
      },
      {
        cle: "2026-12-29T09:00",
        date: "2026-12-29",
        debut: new Date("2026-12-29T12:00:00.000Z"),
        fin: new Date("2026-12-29T15:00:00.000Z"),
        capacite: 3,
      },
    ]);
  });

  test("sorts by start time whatever the order of the weekly rows", () => {
    const creneaux = [
      slot(2, "16:00", "17:00"),
      slot(2, "09:00", "10:00"),
      slot(1, "20:00", "21:00"),
    ];

    expect(keys(listing({ creneaux, horizonJours: 1, delaiMinHeures: 0 }))).toEqual([
      "2026-12-21T20:00",
      "2026-12-22T09:00",
      "2026-12-22T16:00",
    ]);
  });

  test("offers a slot starting exactly at the end of the notice, not one minute earlier", () => {
    const now = localDateTime("2026-12-21", "10:00");

    expect(
      keys(
        listing({
          creneaux: [slot(1, "22:00", "23:00")],
          now,
          horizonJours: 0,
          delaiMinHeures: 12,
        }),
      ),
    ).toEqual(["2026-12-21T22:00"]);
    expect(
      keys(
        listing({
          creneaux: [slot(1, "21:55", "23:00")],
          now,
          horizonJours: 0,
          delaiMinHeures: 12,
        }),
      ),
    ).toEqual([]);
  });

  test("counts the horizon in Cayenne days, today included, last day included", () => {
    const creneaux = [slot(1, "14:00", "15:00")];

    expect(keys(listing({ creneaux, horizonJours: 14, delaiMinHeures: 0 }))).toEqual([
      "2026-12-21T14:00",
      "2026-12-28T14:00",
      "2027-01-04T14:00",
    ]);
    expect(keys(listing({ creneaux, horizonJours: 13, delaiMinHeures: 0 }))).toEqual([
      "2026-12-21T14:00",
      "2026-12-28T14:00",
    ]);
    expect(keys(listing({ creneaux, horizonJours: 0, delaiMinHeures: 0 }))).toEqual([
      "2026-12-21T14:00",
    ]);
  });

  test("starts from the Cayenne day even when UTC is already on the next one", () => {
    // Sunday 20 December, 23:30 in Cayenne = Monday 21 December, 02:30 UTC.
    const now = new Date("2026-12-21T02:30:00.000Z");
    const creneaux = [slot(7, "23:00", "23:55"), slot(1, "08:00", "09:00")];

    expect(keys(listing({ creneaux, now, horizonJours: 0, delaiMinHeures: 0 }))).toEqual([]);
    expect(keys(listing({ creneaux, now, horizonJours: 1, delaiMinHeures: 0 }))).toEqual([
      "2026-12-21T08:00",
    ]);
  });

  test("maps every weekday to the right dates", () => {
    const creneaux = ([1, 2, 3, 4, 5, 6, 7] as const).map((jour) => slot(jour, "09:00", "10:00"));
    const occurrences = upcomingSlots(
      listing({
        creneaux,
        now: localDateTime("2026-12-20", "00:00"),
        horizonJours: 6,
        delaiMinHeures: 0,
      }),
    );

    expect(occurrences.map(({ date }) => date)).toEqual([
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
    ]);
    for (const { date, debut } of occurrences) {
      const row = creneaux.find(({ jour }) => jour === isoWeekday(date));
      expect(row).toBeDefined();
      expect(debut).toEqual(localDateTime(date, "09:00"));
    }
  });

  test("skips the days of a closure, both ends included", () => {
    const creneaux = ([1, 2, 3, 4, 5] as const).map((jour) => slot(jour, "09:00", "10:00"));
    const fermetures: Closure[] = [{ du: "2026-12-23", au: "2026-12-25" }];

    expect(
      keys(
        listing({
          creneaux,
          fermetures,
          now: localDateTime("2026-12-21", "00:00"),
          horizonJours: 6,
          delaiMinHeures: 0,
        }),
      ),
    ).toEqual(["2026-12-21T09:00", "2026-12-22T09:00"]);
  });

  test("applies every closure and a one-day closure", () => {
    const creneaux = ([1, 2, 3] as const).map((jour) => slot(jour, "09:00", "10:00"));
    const fermetures: Closure[] = [
      { du: "2026-12-21", au: "2026-12-21" },
      { du: "2026-12-23", au: "2027-01-10" },
    ];

    expect(
      keys(
        listing({
          creneaux,
          fermetures,
          now: localDateTime("2026-12-21", "00:00"),
          horizonJours: 14,
          delaiMinHeures: 0,
        }),
      ),
    ).toEqual(["2026-12-22T09:00"]);
  });

  test("closes nothing for a closure that ends before it starts", () => {
    expect(
      keys(
        listing({
          fermetures: [{ du: "2026-12-29", au: "2026-12-22" }],
          horizonJours: 8,
          delaiMinHeures: 0,
        }),
      ),
    ).toEqual(["2026-12-21T14:00", "2026-12-22T09:00", "2026-12-28T14:00", "2026-12-29T09:00"]);
  });

  test("skips rows that the form would refuse", () => {
    const creneaux = [
      slot(1, "14:00", "16:00"),
      slot("2" as unknown as number, "09:00", "10:00"),
      slot(3, "09:00", "08:00"),
      slot(4, "09:00", "24:00"),
      slot(5, "09:00", "10:00", 0),
      slot(6, "07:00", "10:00"),
      slot(9, "09:00", "10:00"),
    ];

    expect(keys(listing({ creneaux, horizonJours: 6, delaiMinHeures: 0 }))).toEqual([
      "2026-12-21T14:00",
    ]);
  });

  test("keeps only the first of overlapping rows so that every key is unique", () => {
    const creneaux = [
      slot(1, "14:00", "16:00", 2),
      slot(1, "14:00", "16:00", 40),
      slot(1, "15:00", "17:00", 40),
      slot(1, "16:00", "17:00", 4),
    ];
    const occurrences = upcomingSlots(listing({ creneaux, horizonJours: 0, delaiMinHeures: 0 }));

    expect(occurrences.map(({ cle, capacite }) => [cle, capacite])).toEqual([
      ["2026-12-21T14:00", 2],
      ["2026-12-21T16:00", 4],
    ]);
  });

  test("never offers a slot that has already started, even with a negative notice", () => {
    const now = localDateTime("2026-12-21", "14:01");
    const creneaux = [slot(1, "14:00", "16:00"), slot(1, "16:00", "17:00")];

    expect(keys(listing({ creneaux, now, horizonJours: 0, delaiMinHeures: -24 }))).toEqual([
      "2026-12-21T16:00",
    ]);
    expect(
      keys(
        listing({
          creneaux,
          now: localDateTime("2026-12-21", "16:00"),
          horizonJours: 0,
          delaiMinHeures: 0,
        }),
      ),
    ).toEqual(["2026-12-21T16:00"]);
  });

  test.each([
    { horizonJours: -1 },
    { horizonJours: Number.NaN },
    { horizonJours: Number.POSITIVE_INFINITY },
    { delaiMinHeures: Number.NaN },
    { delaiMinHeures: Number.POSITIVE_INFINITY },
  ])("offers nothing for the broken settings %j", (settings) => {
    expect(upcomingSlots(listing(settings))).toEqual([]);
  });

  test("offers nothing without weekly slots", () => {
    expect(upcomingSlots(listing({ creneaux: [] }))).toEqual([]);
  });

  test("does not mutate its inputs", () => {
    const input = listing();
    const snapshot = structuredClone(input);
    upcomingSlots(input);

    expect(input).toEqual(snapshot);
  });
});

describe("findSlot", () => {
  test("finds an offered occurrence by its key", () => {
    expect(findSlot(listing(), "2026-12-22T09:00")).toEqual({
      cle: "2026-12-22T09:00",
      date: "2026-12-22",
      debut: new Date("2026-12-22T12:00:00.000Z"),
      fin: new Date("2026-12-22T15:00:00.000Z"),
      capacite: 3,
    });
  });

  test.each([
    ["a key of a slot too soon", "2026-12-21T14:00", {}],
    ["a key beyond the horizon", "2027-01-05T09:00", {}],
    [
      "a key on a closed day",
      "2026-12-22T09:00",
      { fermetures: [{ du: "2026-12-22", au: "2026-12-22" }] },
    ],
    ["a key at a time with no slot", "2026-12-22T10:00", {}],
    ["a key on the wrong weekday", "2026-12-23T09:00", {}],
    ["a malformed key", "2026-12-22 09:00", {}],
    ["an empty key", "", {}],
  ])("returns null for %s", (_label, cle, overrides) => {
    expect(findSlot(listing(overrides), cle)).toBeNull();
  });
});
