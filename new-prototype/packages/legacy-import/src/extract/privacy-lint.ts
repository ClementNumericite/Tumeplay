export type PrivacyFindingKind = "email" | "phone";

export interface PrivacyFinding {
  kind: PrivacyFindingKind;
  value: string;
  location: string;
}

export interface LintableText {
  location: string;
  text: string | null | undefined;
}

const EMAIL_PATTERN = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;
const PHONE_PATTERN = /(?<![\p{L}\p{N}])(?:\+|00)?\d(?:[ .\- /]?\d){7,15}(?![\p{L}\p{N}])/gu;

function isPhoneLike(candidate: string): boolean {
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return false;
  const trimmed = candidate.trim();
  if (/^(?:19|20)\d{2}[ .\-/]?(?:19|20)\d{2}$/.test(trimmed)) return false;
  if (/^\d{1,2}[./-]\d{1,2}[./-](?:\d{2}|\d{4})$/.test(trimmed)) return false;
  return !/^(\d)\1+$/.test(digits);
}

export function lintText(location: string, text: string | null | undefined): PrivacyFinding[] {
  if (!text) return [];
  const findings: PrivacyFinding[] = [];
  const emails = text.match(EMAIL_PATTERN) ?? [];
  for (const value of emails) findings.push({ kind: "email", value, location });
  const withoutEmails = text.replace(EMAIL_PATTERN, " ").replace(/https?:\/\/\S+/g, " ");
  for (const match of withoutEmails.matchAll(PHONE_PATTERN)) {
    const value = match[0].trim();
    if (isPhoneLike(value)) findings.push({ kind: "phone", value, location });
  }
  return findings;
}

export function lintTexts(texts: readonly LintableText[]): PrivacyFinding[] {
  return texts.flatMap(({ location, text }) => lintText(location, text));
}
