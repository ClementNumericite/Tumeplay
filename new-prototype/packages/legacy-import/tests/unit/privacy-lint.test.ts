import { describe, expect, it } from "vitest";
import { lintText, lintTexts } from "../../src/extract/privacy-lint";

describe("lintText", () => {
  it("finds e-mail addresses", () => {
    expect(lintText("contenu 1", "Écris à jean.dupont+test@exemple.gf ou à x@y.co.")).toEqual([
      { kind: "email", value: "jean.dupont+test@exemple.gf", location: "contenu 1" },
      { kind: "email", value: "x@y.co", location: "contenu 1" },
    ]);
  });

  it("finds French and international phone-like numbers in many spellings", () => {
    const text =
      "Aides (05 94 27 94 25), 0694139000, 06.94.13.90.00, 06-94-13-90-00, +594 694 13 90 00, 00594694139000, 0 800 840 800";
    expect(lintText("x", text).map((finding) => finding.value)).toEqual([
      "05 94 27 94 25",
      "0694139000",
      "06.94.13.90.00",
      "06-94-13-90-00",
      "+594 694 13 90 00",
      "00594694139000",
      "0 800 840 800",
    ]);
  });

  it("ignores short numbers, quantities, years and dates", () => {
    const text =
      "Appelle le 3919 ou le 119. 750 000 personnes, 2 millions, 99,9 %, 2020-2021, 15/12/2026, 4-7 cm, 20 ans";
    expect(lintText("x", text)).toEqual([]);
  });

  it("ignores digits glued to letters", () => {
    expect(lintText("x", "ref A0694139000B")).toEqual([]);
  });

  it("does not report the digits of an e-mail as a phone", () => {
    expect(lintText("x", "0694139000@exemple.fr")).toEqual([
      { kind: "email", value: "0694139000@exemple.fr", location: "x" },
    ]);
  });

  it("handles empty inputs", () => {
    expect(lintText("x", null)).toEqual([]);
    expect(lintText("x", "")).toEqual([]);
  });
});

describe("lintTexts", () => {
  it("keeps the location of every finding", () => {
    expect(
      lintTexts([
        { location: "a", text: "a@b.fr" },
        { location: "b", text: "rien" },
        { location: "c", text: "06 94 00 00 01" },
      ]),
    ).toEqual([
      { kind: "email", value: "a@b.fr", location: "a" },
      { kind: "phone", value: "06 94 00 00 01", location: "c" },
    ]);
  });
});
