import { describe, expect, test } from "vitest";

import {
  canTransition,
  expiryDate,
  isDelayElapsed,
  LIBELLES_STATUT,
  localDateTime,
  nextOrderAllowedAt,
  noShowDeadline,
  refundsPoints,
  STATUTS_ACTIFS,
  STATUTS_COMMANDE,
  STATUTS_OCCUPANT_UN_CRENEAU,
  type StatutCommande,
} from "../../src";

const ALLOWED: [StatutCommande, StatutCommande][] = [
  ["a_confirmer", "confirmee"],
  ["a_confirmer", "annulee"],
  ["confirmee", "remise"],
  ["confirmee", "non_venu"],
  ["confirmee", "annulee"],
  ["non_venu", "confirmee"],
  ["non_venu", "remise"],
  ["non_venu", "expiree"],
  ["non_venu", "annulee"],
];

const FINAL: StatutCommande[] = ["remise", "expiree", "annulee"];

describe("statuses", () => {
  test("lists the six statuses", () => {
    expect(STATUTS_COMMANDE).toEqual([
      "a_confirmer",
      "confirmee",
      "remise",
      "non_venu",
      "expiree",
      "annulee",
    ]);
  });

  test("treats pending, confirmed and missed orders as active", () => {
    expect(STATUTS_ACTIFS).toEqual(["a_confirmer", "confirmee", "non_venu"]);
  });

  test("only takes a place in a slot while pending or confirmed", () => {
    expect(STATUTS_OCCUPANT_UN_CRENEAU).toEqual(["a_confirmer", "confirmee"]);
  });

  test("labels every status in French", () => {
    expect(LIBELLES_STATUT).toEqual({
      a_confirmer: "À confirmer",
      confirmee: "Confirmée",
      remise: "Remise",
      non_venu: "Non venu",
      expiree: "Expirée",
      annulee: "Annulée",
    });
  });
});

describe("canTransition", () => {
  const everyPair = STATUTS_COMMANDE.flatMap((from) =>
    STATUTS_COMMANDE.map((to) => [from, to] as [StatutCommande, StatutCommande]),
  );

  test.each(everyPair)("%s → %s follows the transition table", (from, to) => {
    const allowed = ALLOWED.some(([a, b]) => a === from && b === to);

    expect(canTransition(from, to)).toBe(allowed);
  });

  test.each(FINAL)("never leaves the final status %s", (from) => {
    for (const to of STATUTS_COMMANDE) expect(canTransition(from, to)).toBe(false);
  });

  test("never stays on the same status", () => {
    for (const statut of STATUTS_COMMANDE) expect(canTransition(statut, statut)).toBe(false);
  });

  test("reschedules a missed order by confirming it again", () => {
    expect(canTransition("non_venu", "confirmee")).toBe(true);
  });

  test("does not hand over or mark missed an order that was never confirmed", () => {
    expect(canTransition("a_confirmer", "remise")).toBe(false);
    expect(canTransition("a_confirmer", "non_venu")).toBe(false);
    expect(canTransition("a_confirmer", "expiree")).toBe(false);
    expect(canTransition("confirmee", "expiree")).toBe(false);
  });

  test.each([
    ["", "confirmee"],
    ["constructor", "confirmee"],
    ["__proto__", "confirmee"],
    ["toString", "confirmee"],
    ["CONFIRMEE", "remise"],
    ["confirmee", "constructor"],
    ["confirmee", ""],
    ["remise", "length"],
  ])("refuses the unknown transition %j → %j without throwing", (from, to) => {
    expect(canTransition(from as StatutCommande, to as StatutCommande)).toBe(false);
  });
});

describe("delay between two boxes", () => {
  test("has no restriction without a previous hand-over", () => {
    expect(nextOrderAllowedAt(null, 7)).toBeNull();
    expect(isDelayElapsed(null, 7, new Date("2026-12-15T12:00:00.000Z"))).toBe(true);
  });

  test.each([
    ["00:00", "2026-12-15"],
    ["15:00", "2026-12-15"],
    ["23:59", "2026-12-15"],
  ])("counts Cayenne calendar days for a hand-over at %s", (hhmm, date) => {
    expect(nextOrderAllowedAt(localDateTime(date, hhmm), 7)).toEqual(
      localDateTime("2026-12-22", "00:00"),
    );
  });

  test("uses the Cayenne day of a late-evening hand-over, not the UTC one", () => {
    // 15 December 23:30 in Cayenne is already 16 December in UTC.
    const remise = new Date("2026-12-16T02:30:00.000Z");

    expect(nextOrderAllowedAt(remise, 7)?.toISOString()).toBe("2026-12-22T03:00:00.000Z");
  });

  test("crosses month and year boundaries", () => {
    expect(nextOrderAllowedAt(localDateTime("2026-12-28", "10:00"), 7)).toEqual(
      localDateTime("2027-01-04", "00:00"),
    );
    expect(nextOrderAllowedAt(localDateTime("2028-02-25", "10:00"), 7)).toEqual(
      localDateTime("2028-03-03", "00:00"),
    );
  });

  test("allows a new order the same day with a zero delay", () => {
    expect(nextOrderAllowedAt(localDateTime("2026-12-15", "15:00"), 0)).toEqual(
      localDateTime("2026-12-15", "00:00"),
    );
  });

  test("is elapsed from midnight of the allowed day, not one millisecond before", () => {
    const remise = localDateTime("2026-12-15", "15:00");
    const allowedAt = localDateTime("2026-12-22", "00:00");

    expect(isDelayElapsed(remise, 7, new Date(allowedAt.getTime() - 1))).toBe(false);
    expect(isDelayElapsed(remise, 7, allowedAt)).toBe(true);
    expect(isDelayElapsed(remise, 7, localDateTime("2026-12-15", "16:00"))).toBe(false);
    expect(isDelayElapsed(remise, 7, localDateTime("2027-06-01", "12:00"))).toBe(true);
  });

  test("throws on an invalid hand-over date instead of allowing the order", () => {
    expect(() => isDelayElapsed(new Date(Number.NaN), 7, new Date())).toThrow(RangeError);
  });
});

describe("no-show and expiry deadlines", () => {
  test("marks a no-show at the end of the slot's Cayenne day", () => {
    expect(noShowDeadline(localDateTime("2026-12-22", "16:00")).toISOString()).toBe(
      "2026-12-23T02:59:59.999Z",
    );
    expect(noShowDeadline(localDateTime("2026-12-22", "23:55")).toISOString()).toBe(
      "2026-12-23T02:59:59.999Z",
    );
    expect(noShowDeadline(localDateTime("2026-12-31", "21:00")).toISOString()).toBe(
      "2027-01-01T02:59:59.999Z",
    );
  });

  test("expires a missed order the given number of days after the no-show deadline", () => {
    const fin = localDateTime("2026-12-22", "16:00");

    expect(expiryDate(fin, 7).toISOString()).toBe("2026-12-30T02:59:59.999Z");
    expect(expiryDate(fin, 0)).toEqual(noShowDeadline(fin));
    expect(expiryDate(localDateTime("2026-12-28", "10:00"), 7).toISOString()).toBe(
      "2027-01-05T02:59:59.999Z",
    );
  });
});

describe("refundsPoints", () => {
  const REFUNDED: [StatutCommande, string][] = [
    ["confirmee", "jeune"],
    ["confirmee", "referent"],
    ["confirmee", "equipe"],
    ["non_venu", "referent"],
    ["non_venu", "equipe"],
  ];
  const actors = ["jeune", "referent", "equipe", "systeme"] as const;
  const everyCase = STATUTS_COMMANDE.flatMap((previous) =>
    actors.map((par) => [previous, par] as const),
  );

  test.each(everyCase)("cancelling a %s order by %s follows the refund rule", (previous, par) => {
    const refunded = REFUNDED.some(([s, a]) => s === previous && a === par);

    expect(refundsPoints(previous, par)).toBe(refunded);
  });

  test("never refunds a cancellation by the system", () => {
    for (const previous of STATUTS_COMMANDE) expect(refundsPoints(previous, "systeme")).toBe(false);
  });

  test("never refunds a pending order, whose points were not spent", () => {
    for (const par of actors) expect(refundsPoints("a_confirmer", par)).toBe(false);
  });
});
