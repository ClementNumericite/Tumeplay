import { describe, expect, test } from "vitest";

import { generateOrderCode, normalizeOrderCode, ORDER_CODE_ALPHABET } from "../../src";

function sequence(values: number[]): (max: number) => number {
  let call = 0;
  return () => values[call++ % values.length] ?? 0;
}

describe("ORDER_CODE_ALPHABET", () => {
  test("has 31 distinct upper-case characters", () => {
    expect(ORDER_CODE_ALPHABET).toHaveLength(31);
    expect(new Set(ORDER_CODE_ALPHABET).size).toBe(31);
    expect(ORDER_CODE_ALPHABET).toMatch(/^[2-9A-Z]+$/);
  });

  test.each(["0", "1", "O", "I", "L"])("leaves out the ambiguous character %s", (character) => {
    expect(ORDER_CODE_ALPHABET).not.toContain(character);
  });
});

describe("generateOrderCode", () => {
  test("builds TMP- followed by four characters picked by the random source", () => {
    expect(generateOrderCode(sequence([5, 17, 1, 13]))).toBe("TMP-7K3F");
  });

  test("covers both ends of the alphabet", () => {
    expect(generateOrderCode(() => 0)).toBe("TMP-2222");
    expect(generateOrderCode(() => 30)).toBe("TMP-ZZZZ");
  });

  test("asks the random source for an index below the alphabet length, once per character", () => {
    const maxima: number[] = [];

    generateOrderCode((max) => {
      maxima.push(max);
      return 0;
    });

    expect(maxima).toEqual([31, 31, 31, 31]);
  });

  test("always produces a code that normalises to itself", () => {
    for (let seed = 0; seed < 200; seed++) {
      const code = generateOrderCode(sequence([seed % 31, (seed * 7) % 31, (seed * 13) % 31, 3]));

      expect(code).toMatch(/^TMP-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
      expect(normalizeOrderCode(code)).toBe(code);
    }
  });

  test.each([31, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "throws when the random source returns %s",
    (value) => {
      expect(() => generateOrderCode(() => value)).toThrow(RangeError);
    },
  );
});

describe("normalizeOrderCode", () => {
  test.each([
    ["TMP-7K3F", "TMP-7K3F"],
    [" TMP-7K3F ", "TMP-7K3F"],
    ["tmp7k3f", "TMP-7K3F"],
    ["tmp-7k3f", "TMP-7K3F"],
    ["Tmp 7K3f", "TMP-7K3F"],
    ["7K3F", "TMP-7K3F"],
    ["7k3f", "TMP-7K3F"],
    ["T M P - 7 K 3 F", "TMP-7K3F"],
    ["TMP--7K3F", "TMP-7K3F"],
    ["TMP–7K3F", "TMP-7K3F"],
    ["TMP‑7K3F", "TMP-7K3F"],
    ["TMP 7K3F", "TMP-7K3F"],
    ["\tTMP-7K3F\n", "TMP-7K3F"],
    ["TMPA", "TMP-TMPA"],
    ["TMPTMPA", "TMP-TMPA"],
    ["2222", "TMP-2222"],
    ["zzzz", "TMP-ZZZZ"],
  ])("normalises %j to %j", (input, code) => {
    expect(normalizeOrderCode(input)).toBe(code);
  });

  test.each([
    "",
    "   ",
    "TMP",
    "TMP-",
    "TMP-7K3",
    "TMP-7K3FF",
    "7K3",
    "7K3FA",
    "TMP-0K3F",
    "TMP-OK3F",
    "TMP-1K3F",
    "TMP-IK3F",
    "TMP-LK3F",
    "TMP-lk3f",
    "TMX-7K3F",
    "MP-7K3F",
    "TMP_7K3F",
    "TMP.7K3F",
    "TMP-7K3F!",
    "TMP-7K3F;DROP",
    "%",
    "TMP-K7K3",
    "TMP-Ｋ7K3",
    "TMP-٣K3F",
    "TMP-7K3F".repeat(1000),
  ])("refuses %j", (input) => {
    expect(normalizeOrderCode(input)).toBeNull();
  });
});
