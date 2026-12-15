export type PhoneCheck =
  | { ok: true; e164: string; national: string }
  | { ok: false; reason: "vide" | "format" | "non_mobile" };

export const PHONE_ERROR_MESSAGES: Record<"vide" | "format" | "non_mobile", string> = {
  vide: "Indique ton numéro de téléphone.",
  format: "Ce numéro n'est pas valide. Exemple : 06 94 12 34 56.",
  non_mobile: "Il faut un numéro de portable pour recevoir le SMS de confirmation.",
};

// Overseas mobile ranges share the French national plan but are routed under their own country code.
const TERRITORY_CODES: Record<string, string> = {
  "0690": "+590",
  "0691": "+590",
  "0694": "+594",
  "0696": "+596",
  "0697": "+596",
  "0692": "+262",
  "0693": "+262",
  "0639": "+262",
};

const FULLY_MASKED = "•• •• •• •• ••";

export function normalizePhone(input: string): PhoneCheck {
  const compact = input.replace(/[\s.()\p{Pd}]/gu, "").replace(/^00/, "+");
  if (compact === "") return { ok: false, reason: "vide" };
  const national = compact.replace(/^\+(?:33|590|594|596|262)(?=\d{9}$)/, "0");
  if (!/^0[1-9]\d{8}$/.test(national)) return { ok: false, reason: "format" };
  if (!/^0[67]/.test(national)) return { ok: false, reason: "non_mobile" };
  const countryCode = TERRITORY_CODES[national.slice(0, 4)] ?? "+33";
  return { ok: true, e164: `${countryCode}${national.slice(1)}`, national };
}

/** Never returns the digits of a number it does not recognise. */
export function maskPhone(e164: string): string {
  const check = normalizePhone(e164);
  if (!check.ok) return FULLY_MASKED;
  return check.national.replace(/^(\d{2})(\d{2})\d{4}(\d{2})$/, "$1 $2 •• •• $3");
}

export function formatPhone(e164: string): string {
  const check = normalizePhone(e164);
  return check.ok ? check.national.replace(/(\d{2})(?=\d)/g, "$1 ") : e164;
}
