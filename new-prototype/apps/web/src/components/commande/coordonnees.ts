const CLE = "tmp_coordonnees";

export type Coordonnees = { prenom: string; telephone: string };

/** First name and phone stay in this tab until the order is placed: never in a cookie. */
export function sauverCoordonnees(coordonnees: Coordonnees): void {
  try {
    window.sessionStorage.setItem(CLE, JSON.stringify(coordonnees));
  } catch {
    // Private browsing may refuse storage; the summary then asks again.
  }
}

export function lireCoordonnees(): Coordonnees | null {
  try {
    const raw = window.sessionStorage.getItem(CLE);
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (
      value &&
      typeof value === "object" &&
      "prenom" in value &&
      "telephone" in value &&
      typeof value.prenom === "string" &&
      typeof value.telephone === "string"
    ) {
      return { prenom: value.prenom, telephone: value.telephone };
    }
  } catch {
    // Unreadable storage counts as empty.
  }
  return null;
}

export function oublierCoordonnees(): void {
  try {
    window.sessionStorage.removeItem(CLE);
  } catch {
    // Nothing to forget.
  }
}
