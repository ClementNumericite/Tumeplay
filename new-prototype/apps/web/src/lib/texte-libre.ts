/** A phone number (8 digits or more, separators allowed) or an e-mail address. */
export const PERSONAL_DATA_PATTERNS: readonly RegExp[] = [
  /(?:\d[\s.-]?){8,}/,
  /[^\s@]+@[^\s@]+\.[^\s@]+/,
];

/** Free text written by staff or young people must not carry contact details. */
export function containsContactDetails(text: string): boolean {
  return PERSONAL_DATA_PATTERNS.some((pattern) => pattern.test(text));
}
