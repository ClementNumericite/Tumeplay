import { describe, expect, it } from "vitest";
import { comparisonKey, foldText, slugify } from "../../src/extract/slugify";

describe("slugify", () => {
  it.each([
    ["Découvre ton corps", "decouvre-ton-corps"],
    ["SOS à qui t'adresser", "sos-a-qui-tadresser"],
    ["SOS à qui t’adresser", "sos-a-qui-tadresser"],
    ["  Explore   ta sexualité ! ", "explore-ta-sexualite"],
    ["Cœur & Æther ß", "coeur-aether-ss"],
    ["2. Les IST", "2-les-ist"],
    ["---", ""],
    ["", ""],
    ["Ça dépend…", "ca-depend"],
  ])("%j -> %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe("foldText / comparisonKey", () => {
  it("folds accents and case", () => {
    expect(foldText("ÉÈÊËéèàÇ")).toBe("eeeeeeac");
  });

  it("ignores case, accents, spaces and punctuation", () => {
    expect(comparisonKey("  Je ne sais PAS. ")).toBe(comparisonKey("je  né sais pas"));
    expect(comparisonKey("Tous différents ")).toBe("tousdifferents");
  });
});
