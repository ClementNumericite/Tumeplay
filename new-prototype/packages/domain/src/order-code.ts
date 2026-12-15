export const ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const PREFIX = "TMP";
const SUFFIX_LENGTH = 4;
// No `u` flag: with it, `i` would also accept non-ASCII lookalikes such as the Kelvin sign.
const PATTERN = new RegExp(`^(?:${PREFIX})?([${ORDER_CODE_ALPHABET}]{${SUFFIX_LENGTH}})$`, "i");

/** `random(max)` returns an integer in `[0, max)`, like `crypto.randomInt`. */
export function generateOrderCode(random: (max: number) => number): string {
  let code = `${PREFIX}-`;
  for (let position = 0; position < SUFFIX_LENGTH; position++) {
    const character = ORDER_CODE_ALPHABET[random(ORDER_CODE_ALPHABET.length)];
    if (character === undefined) {
      throw new RangeError("random(max) must return an integer in [0, max)");
    }
    code += character;
  }
  return code;
}

export function normalizeOrderCode(input: string): string | null {
  // Phone keyboards may turn the hyphen into a dash or a non-breaking hyphen.
  const suffix = PATTERN.exec(input.replace(/[\s\p{Pd}]/gu, ""))?.[1];
  return suffix === undefined ? null : `${PREFIX}-${suffix.toUpperCase()}`;
}
