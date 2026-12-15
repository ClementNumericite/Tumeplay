import { describe, expect, test } from "vitest";

import { isLowStock } from "../../src";

describe("isLowStock", () => {
  test.each([
    [0, 3, true],
    [2, 3, true],
    [3, 3, true],
    [4, 3, false],
    [0, 0, true],
    [1, 0, false],
    [100, 3, false],
  ])("a quantity of %i with a threshold of %i is low: %s", (quantite, seuil, low) => {
    expect(isLowStock(quantite, seuil)).toBe(low);
  });
});
