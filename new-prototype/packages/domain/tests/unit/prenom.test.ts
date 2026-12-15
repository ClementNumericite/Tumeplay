import { describe, expect, test } from "vitest";

import { normalizePrenom } from "../../src";

const REFUSAL = { ok: false, message: "Indique ton prénom ou un surnom (lettres uniquement)." };

describe("normalizePrenom", () => {
  test.each([
    ["Maya", "Maya"],
    ["  Maya  ", "Maya"],
    ["Jean   Pierre", "Jean Pierre"],
    ["Léa\tMarie\nRose", "Léa Marie Rose"],
    ["Jean Luc", "Jean Luc"],
    ["Jean-Baptiste", "Jean-Baptiste"],
    ["N'Dri", "N'Dri"],
    ["Chloé", "Chloé"],
    ["François", "François"],
    ["Zoë", "Zoë"],
    ["João", "João"],
    ["Ñusta", "Ñusta"],
    ["Мария", "Мария"],
    ["李雷", "李雷"],
    ["أمل", "أمل"],
    ["प्रिया", "प्रिया"],
    ["x", "x"],
  ])("accepts %j as %j", (input, value) => {
    expect(normalizePrenom(input)).toEqual({ ok: true, value });
  });

  test("turns typographic apostrophes into the plain one", () => {
    expect(normalizePrenom("N’Dri")).toEqual({ ok: true, value: "N'Dri" });
    expect(normalizePrenom("‘Ula")).toEqual({ ok: true, value: "'Ula" });
  });

  test("composes an accent typed as a separate combining mark", () => {
    expect(normalizePrenom("Chloé")).toEqual({ ok: true, value: "Chloé" });
  });

  test("accepts 30 characters and refuses 31", () => {
    expect(normalizePrenom("a".repeat(30))).toEqual({ ok: true, value: "a".repeat(30) });
    expect(normalizePrenom("a".repeat(31))).toEqual(REFUSAL);
  });

  test("measures the length once spaces are collapsed", () => {
    const input = `  ${"a".repeat(15)}    ${"b".repeat(14)}  `;

    expect(normalizePrenom(input)).toEqual({
      ok: true,
      value: `${"a".repeat(15)} ${"b".repeat(14)}`,
    });
  });

  test.each([
    "",
    "   ",
    "\t\n",
    "Maya2",
    "K3vin",
    "973",
    "Maya!",
    "maya_973",
    "Jean.Luc",
    "@maya",
    "<b>Maya</b>",
    "Maya 😀",
    "😀",
    "-",
    "'",
    " - ",
    "́",
  ])("refuses %j", (input) => {
    expect(normalizePrenom(input)).toEqual(REFUSAL);
  });
});
