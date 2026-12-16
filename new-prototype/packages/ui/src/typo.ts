const NBSP = "\u00a0";
const NARROW_NBSP = "\u202f";
// A no-break space does not stop a line break after a dash (UAX #14 LB12a): the word joiner does.
const WORD_JOINER = "\u2060";

// French typography for text shown on screen: punctuation never starts a line alone, apostrophes are curly.
// Display only: SMS bodies stay plain (GSM-7) and stored content is left as typed.
export function typo(text: string): string {
  return text
    .replace(/(\p{L})'(?=\p{L})/gu, "$1’")
    .replace(/ ([?!;])/g, `${NARROW_NBSP}$1`)
    .replace(/ :(?=\s|$)/g, `${NBSP}:`)
    .replace(/"([^"\n]+)"/g, (_match, quoted: string) => `«${NBSP}${quoted.trim()}${NBSP}»`)
    .replace(/« /g, `«${NBSP}`)
    .replace(/ »/g, `${NBSP}»`)
    .replace(/(\d) – (?=\d)/g, `$1${NBSP}–${WORD_JOINER}${NBSP}`)
    .replace(/(\d) (ans|points?|places?|min|jours?)(?!\p{L})/gu, `$1${NBSP}$2`)
    .replace(/(\d) h(?: (\d{2}))?(?!\p{L})/gu, (_match, hour: string, minutes?: string) =>
      minutes === undefined ? `${hour}${NBSP}h` : `${hour}${NBSP}h${NBSP}${minutes}`,
    );
}
