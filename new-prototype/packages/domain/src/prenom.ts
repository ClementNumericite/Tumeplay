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
    .trim()
    .replace(/\s+/g, " ");
  if (!ALLOWED.test(value) || !/\p{L}/u.test(value)) return { ok: false, message: MESSAGE };
  return { ok: true, value };
}
