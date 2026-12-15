import { describe, expect, test } from "vitest";

import {
  canOrder,
  isTrancheAge,
  LIBELLES_TRANCHE_AGE,
  TRANCHES_AGE,
  TRANCHES_ELIGIBLES,
} from "../../src";

describe("age bands", () => {
  test("lists the four bands from the youngest to the oldest", () => {
    expect(TRANCHES_AGE).toEqual(["11-14", "15-17", "18-24", "25-plus"]);
  });

  test("labels every band", () => {
    expect(LIBELLES_TRANCHE_AGE).toEqual({
      "11-14": "11 – 14 ans",
      "15-17": "15 – 17 ans",
      "18-24": "18 – 24 ans",
      "25-plus": "25 ans et plus",
    });
  });

  test("makes every band but 25-plus eligible for a box", () => {
    expect(TRANCHES_ELIGIBLES).toEqual(["11-14", "15-17", "18-24"]);
  });
});

describe("canOrder", () => {
  test.each(["11-14", "15-17", "18-24"] as const)("lets the %s band order", (tranche) => {
    expect(canOrder(tranche)).toBe(true);
  });

  test("refuses the 25-plus band", () => {
    expect(canOrder("25-plus")).toBe(false);
  });

  test.each([null, undefined])("refuses a session whose age band is %s", (tranche) => {
    expect(canOrder(tranche)).toBe(false);
  });
});

describe("isTrancheAge", () => {
  test.each(TRANCHES_AGE)("recognises %s", (tranche) => {
    expect(isTrancheAge(tranche)).toBe(true);
  });

  test.each([
    "",
    "11-15",
    "25",
    "25-PLUS",
    " 11-14",
    "11 – 14 ans",
    11,
    null,
    undefined,
    {},
    ["11-14"],
  ])("rejects %j", (value) => {
    expect(isTrancheAge(value)).toBe(false);
  });
});
