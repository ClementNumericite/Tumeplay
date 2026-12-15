const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTP_URL = /^https?:\/\/[^\s]+$/i;

export function validateSlug(value: unknown): true | string {
  if (typeof value !== "string" || value === "") return "Ce champ est requis.";
  return (
    SLUG.test(value) ||
    "Utilisez uniquement des lettres minuscules sans accent, des chiffres et des tirets."
  );
}

export function validateHttpUrl(value: unknown): true | string {
  if (value === null || value === undefined || value === "") return true;
  return (
    (typeof value === "string" && HTTP_URL.test(value)) ||
    "Indiquez une adresse commençant par http:// ou https://."
  );
}
