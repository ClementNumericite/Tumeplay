import { describe, expect, test } from "vitest";

import {
  isOrderOverdue,
  isReferentInactive,
  localDateTime,
  STATUTS_COMMANDE,
  type StatutCommande,
} from "../../src";

const MS_PER_DAY = 86_400_000;
const creneauFin = localDateTime("2026-12-22", "16:00");
const twoDaysLater = new Date(creneauFin.getTime() + 2 * MS_PER_DAY);

describe("isOrderOverdue", () => {
  test.each(["confirmee", "non_venu"] as const)(
    "flags a %s order once the delay after the end of its slot has passed",
    (statut) => {
      expect(isOrderOverdue({ statut, creneauFin }, new Date(twoDaysLater.getTime() - 1), 2)).toBe(
        false,
      );
      expect(isOrderOverdue({ statut, creneauFin }, twoDaysLater, 2)).toBe(true);
      expect(isOrderOverdue({ statut, creneauFin }, localDateTime("2027-01-15", "08:00"), 2)).toBe(
        true,
      );
    },
  );

  test.each(STATUTS_COMMANDE.filter((s) => s !== "confirmee" && s !== "non_venu"))(
    "never flags a %s order",
    (statut: StatutCommande) => {
      expect(isOrderOverdue({ statut, creneauFin }, localDateTime("2027-06-01", "08:00"), 2)).toBe(
        false,
      );
    },
  );

  test("flags at the end of the slot with a zero delay", () => {
    expect(isOrderOverdue({ statut: "confirmee", creneauFin }, creneauFin, 0)).toBe(true);
    expect(
      isOrderOverdue({ statut: "confirmee", creneauFin }, new Date(creneauFin.getTime() - 1), 0),
    ).toBe(false);
  });

  test("does not flag an order whose slot is still ahead", () => {
    expect(
      isOrderOverdue({ statut: "confirmee", creneauFin }, localDateTime("2026-12-20", "08:00"), 2),
    ).toBe(false);
  });
});

describe("isReferentInactive", () => {
  const lastLogin = localDateTime("2026-11-01", "09:00");
  const thirtyDaysLater = new Date(lastLogin.getTime() + 30 * MS_PER_DAY);

  test("flags a référent who has not logged in for the delay", () => {
    const r = { derniereConnexionLe: lastLogin, nbCreneaux: 3 };

    expect(isReferentInactive(r, new Date(thirtyDaysLater.getTime() - 1), 30)).toBe(false);
    expect(isReferentInactive(r, thirtyDaysLater, 30)).toBe(true);
  });

  test("flags a référent who never logged in", () => {
    expect(isReferentInactive({ derniereConnexionLe: null, nbCreneaux: 3 }, lastLogin, 30)).toBe(
      true,
    );
  });

  test.each([0, -1])("flags a référent with %i weekly slots, even after a recent login", (nb) => {
    expect(
      isReferentInactive({ derniereConnexionLe: lastLogin, nbCreneaux: nb }, lastLogin, 30),
    ).toBe(true);
  });

  test("does not flag an active référent with slots", () => {
    expect(
      isReferentInactive(
        { derniereConnexionLe: lastLogin, nbCreneaux: 1 },
        localDateTime("2026-11-20", "09:00"),
        30,
      ),
    ).toBe(false);
  });
});
