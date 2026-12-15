const GSM7_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡" +
  "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_SET = new Set(GSM7_BASIC);

const REPLACEMENTS: [RegExp, string][] = [
  [/«\s*/g, '"'],
  [/\s*»/g, '"'],
  [/[‘’‚′ʼ`]/g, "'"],
  [/[“”„«»]/g, '"'],
  [/[‐-―−]/g, "-"],
  [/…/g, "..."],
  [/œ/g, "oe"],
  [/Œ/g, "OE"],
  [/€/g, "EUR"],
  [/[•·]/g, "-"],
];

/** True when every character belongs to the GSM 03.38 basic alphabet (one septet each). */
export function isGsm7(text: string): boolean {
  for (const character of text) if (!GSM7_SET.has(character)) return false;
  return true;
}

/** One line of GSM-7 text without accents: line breaks become ", ", unknown characters are dropped. */
export function toGsm7(text: string): string {
  let result = text.normalize("NFD").replace(/\p{M}/gu, "");
  for (const [pattern, replacement] of REPLACEMENTS) result = result.replace(pattern, replacement);
  result = [...result.replace(/[^\S\r\n]/g, " ")]
    .filter((character) => GSM7_SET.has(character))
    .join("");
  return result
    .trim()
    .replace(/\s*[\r\n]+\s*/g, ", ")
    .replace(/ +/g, " ");
}
