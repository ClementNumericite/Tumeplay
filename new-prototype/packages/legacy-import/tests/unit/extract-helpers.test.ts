import { describe, expect, it } from "vitest";
import { collectMedia, lintableTexts, normalizeMime, themeRank } from "../../src/extract/extract";
import { formatExtractionReport } from "../../src/extract/report";
import { sampleSnapshot } from "./fixtures";

describe("themeRank", () => {
  it("follows the live home order and puts SOS last", () => {
    const titres = [
      "SOS à qui t'adresser",
      "Tous différents",
      "Les premières fois",
      "Explore ta sexualité",
      "Découvre ton corps",
    ];
    expect([...titres].sort((a, b) => themeRank(a) - themeRank(b))).toEqual([
      "Découvre ton corps",
      "Explore ta sexualité",
      "Les premières fois",
      "Tous différents",
      "SOS à qui t'adresser",
    ]);
    expect(themeRank("  sos a qui t’adresser ")).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("normalizeMime", () => {
  it.each([
    ['audio/mpeg"', "audio/mpeg"],
    [" IMAGE/PNG ", "image/png"],
    ["image/svg+xml", "image/svg+xml"],
    ["", null],
    [null, null],
    ["not a mime", null],
    ['"', null],
  ])("%j -> %j", (input, expected) => expect(normalizeMime(input)).toBe(expected));
});

describe("collectMedia", () => {
  it("lists each referenced file once, by legacy id", () => {
    expect(collectMedia(sampleSnapshot()).map((ref) => ref.legacyId)).toEqual([10, 11, 12, 13]);
  });
});

describe("lintableTexts", () => {
  it("covers every editorial text with its location", () => {
    const locations = lintableTexts(sampleSnapshot()).map((entry) => entry.location);
    expect(locations).toEqual(
      expect.arrayContaining([
        "theme 1 titre",
        "contenu 2 texte",
        "contenu 2 lienExterne",
        "question 3 explication",
        "question 4 reponse 2",
        "produit 5 description",
        "box decouvre-ton-corps description",
      ]),
    );
  });
});

describe("formatExtractionReport", () => {
  it("lists counts, skipped rows, warnings and privacy findings", () => {
    const text = formatExtractionReport({
      zone: "guyane",
      counts: { themes: 4, contenus: 3, questions: 2, produits: 1, boxes: 1, media: 5 },
      skipped: [{ entity: "question", legacyId: 7, message: "no usable right_answer (null)" }],
      warnings: [{ entity: "contenu", legacyId: 8, message: "invalid external_link dropped" }],
      privacy: [{ kind: "email", value: "a@b.fr", location: "contenu 8 texte" }],
    });
    expect(text).toContain(
      "Extracted: 4 themes, 3 contenus, 2 questions, 1 produits, 1 boxes, 5 media files",
    );
    expect(text).toContain("  - question 7: no usable right_answer (null)");
    expect(text).toContain("  - contenu 8: invalid external_link dropped");
    expect(text).toContain("Privacy lint: 1 e-mail address(es), 0 phone-like number(s)");
    expect(text).toContain("  - email a@b.fr in contenu 8 texte");
  });
});
