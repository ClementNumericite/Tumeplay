const MESSAGE = "Indique ton prénom ou un surnom (lettres uniquement).";

// Combining marks are allowed because some scripts cannot spell a name with precomposed letters.
const ALLOWED = /^[\p{L}\p{M}' -]{1,30}$/u;

export function normalizePrenom(
  input: string,
): { ok: true; value: string } | { ok: false; message: string } {
  const value = input
    .normalize("NFC")
    // Phone keyboards type the typographic apostrophe by default.
    .replace(/[‘’]/g, "'")
    .replace(/\p{Pd}/gu, "-")
    .trim()
    .replace(/\s+/g, " ");
  // Invisible letters such as the Hangul filler would make a blank name.
  if (!ALLOWED.test(value) || !/\p{L}/u.test(value) || /\p{DI}/u.test(value)) {
    return { ok: false, message: MESSAGE };
  }
  return { ok: true, value };
}
