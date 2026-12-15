import { describe, expect, test } from "vitest";

import { formatPhone, maskPhone, normalizePhone, PHONE_ERROR_MESSAGES } from "../../src";

describe("normalizePhone", () => {
  describe("territory prefixes", () => {
    test.each([
      ["0690123456", "+590690123456"],
      ["0691123456", "+590691123456"],
      ["0694123456", "+594694123456"],
      ["0696123456", "+596696123456"],
      ["0697123456", "+596697123456"],
      ["0692123456", "+262692123456"],
      ["0693123456", "+262693123456"],
      ["0639123456", "+262639123456"],
    ])("maps the overseas number %s to %s", (national, e164) => {
      expect(normalizePhone(national)).toEqual({ ok: true, e164, national });
    });

    test.each([
      ["0612345678", "+33612345678"],
      ["0638123456", "+33638123456"],
      ["0640123456", "+33640123456"],
      ["0689123456", "+33689123456"],
      ["0695123456", "+33695123456"],
      ["0698123456", "+33698123456"],
      ["0699123456", "+33699123456"],
      ["0700123456", "+33700123456"],
      ["0712345678", "+33712345678"],
      ["0794123456", "+33794123456"],
    ])("maps any other mobile number %s to %s", (national, e164) => {
      expect(normalizePhone(national)).toEqual({ ok: true, e164, national });
    });
  });

  describe("tolerated writings", () => {
    test.each([
      "0694123456",
      "06 94 12 34 56",
      "06.94.12.34.56",
      "06-94-12-34-56",
      "(0694) 12 34 56",
      "  0694 123 456  ",
      "0694 12-34.56",
      "06 94 12 34 56",
      "06\t94 12 34 56\n",
      "+594694123456",
      "+594 694 12 34 56",
      "(+594) 694-12-34-56",
      "00594694123456",
      "00 594 694 12 34 56",
    ])("reads %j as the same Guyane number", (input) => {
      expect(normalizePhone(input)).toEqual({
        ok: true,
        e164: "+594694123456",
        national: "0694123456",
      });
    });
  });

  describe("international inputs", () => {
    test.each([
      ["+33612345678", "+33612345678", "0612345678"],
      ["+33 7 12 34 56 78", "+33712345678", "0712345678"],
      ["0033612345678", "+33612345678", "0612345678"],
      ["+590690123456", "+590690123456", "0690123456"],
      ["+590 691 12 34 56", "+590691123456", "0691123456"],
      ["+594694123456", "+594694123456", "0694123456"],
      ["+596696123456", "+596696123456", "0696123456"],
      ["+596 697 12 34 56", "+596697123456", "0697123456"],
      ["+262692123456", "+262692123456", "0692123456"],
      ["+262693123456", "+262693123456", "0693123456"],
      ["00262639123456", "+262639123456", "0639123456"],
    ])("accepts %s", (input, e164, national) => {
      expect(normalizePhone(input)).toEqual({ ok: true, e164, national });
    });

    test("gives the same E.164 number whatever country code was typed", () => {
      const fromFrance = normalizePhone("+33694123456");
      const fromGuyane = normalizePhone("+594694123456");

      expect(fromFrance).toEqual(fromGuyane);
      expect(fromFrance).toMatchObject({ e164: "+594694123456" });
    });

    test.each([
      ["+594612345678", "+33612345678"],
      ["+590694123456", "+594694123456"],
      ["+262696123456", "+596696123456"],
      ["+33639123456", "+262639123456"],
    ])("re-maps %s from its national prefix to %s", (input, e164) => {
      expect(normalizePhone(input)).toMatchObject({ ok: true, e164 });
    });

    test("is stable when fed its own results", () => {
      const first = normalizePhone("06 94 12 34 56");
      if (!first.ok) throw new Error("expected a valid number");

      expect(normalizePhone(first.e164)).toEqual(first);
      expect(normalizePhone(first.national)).toEqual(first);
    });
  });

  describe("rejections", () => {
    test.each(["", "   ", "\t\n", "()", " . - "])("reports %j as empty", (input) => {
      expect(normalizePhone(input)).toEqual({ ok: false, reason: "vide" });
    });

    test.each([
      "0694",
      "069412345",
      "06941234567",
      "694123456",
      "0694 12 34 5a",
      "abcdefghij",
      "06/94/12/34/56",
      "06+94123456",
      "+",
      "00",
      "+594",
      "++594694123456",
      "+59469412345",
      "+5946941234567",
      "+5940694123456",
      "+594 (0)694 12 34 56",
      "+33012345678",
      "0012345678",
      "+597694123456",
      "+1694123456",
      "+44 7911 123456",
      "٠٦٩٤١٢٣٤٥٦",
    ])("reports %j as badly formatted", (input) => {
      expect(normalizePhone(input)).toEqual({ ok: false, reason: "format" });
    });

    test.each([
      "0123456789",
      "0223456789",
      "0323456789",
      "0423456789",
      "0594123456",
      "0823456789",
      "0923456789",
      "01 23 45 67 89",
      "+33123456789",
      "+594594123456",
      "0033 9 23 45 67 89",
    ])("reports %j as not a mobile number", (input) => {
      expect(normalizePhone(input)).toEqual({ ok: false, reason: "non_mobile" });
    });
  });
});

describe("PHONE_ERROR_MESSAGES", () => {
  test("has a French sentence for every rejection reason", () => {
    expect(PHONE_ERROR_MESSAGES).toEqual({
      vide: "Indique ton numéro de téléphone.",
      format: "Ce numéro n'est pas valide. Exemple : 06 94 12 34 56.",
      non_mobile: "Il faut un numéro de portable pour recevoir le SMS de confirmation.",
    });
  });
});

describe("maskPhone", () => {
  test.each([
    ["+594694123456", "06 94 •• •• 56"],
    ["+33612345678", "06 12 •• •• 78"],
    ["+262639987601", "06 39 •• •• 01"],
    ["0694123456", "06 94 •• •• 56"],
  ])("masks the middle of %s", (phone, masked) => {
    expect(maskPhone(phone)).toBe(masked);
  });

  test.each(["", "+12025550123", "0594123456", "not a number 0694123456"])(
    "hides every digit of the unrecognised value %j",
    (value) => {
      expect(maskPhone(value)).toBe("•• •• •• •• ••");
    },
  );
});

describe("formatPhone", () => {
  test.each([
    ["+594694123456", "06 94 12 34 56"],
    ["+33712345678", "07 12 34 56 78"],
    ["+590690000001", "06 90 00 00 01"],
    ["0694123456", "06 94 12 34 56"],
  ])("writes %s in national pairs", (phone, formatted) => {
    expect(formatPhone(phone)).toBe(formatted);
  });

  test("leaves an unrecognised value untouched", () => {
    expect(formatPhone("+12025550123")).toBe("+12025550123");
  });
});
