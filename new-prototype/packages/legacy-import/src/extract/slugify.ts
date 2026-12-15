export function foldText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[œŒ]/g, "oe")
    .replace(/[æÆ]/g, "ae")
    .replace(/ß/g, "ss")
    .toLowerCase();
}

export function slugify(text: string): string {
  return foldText(text)
    .replace(/['’‘`´]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Case-, accent-, punctuation- and space-insensitive comparison key. */
export function comparisonKey(text: string): string {
  return foldText(text).replace(/[^a-z0-9]+/g, "");
}
