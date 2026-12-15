export const TRANCHES_AGE = ["11-14", "15-17", "18-24", "25-plus"] as const;

export type TrancheAge = (typeof TRANCHES_AGE)[number];

export const LIBELLES_TRANCHE_AGE: Record<TrancheAge, string> = {
  "11-14": "11 – 14 ans",
  "15-17": "15 – 17 ans",
  "18-24": "18 – 24 ans",
  "25-plus": "25 ans et plus",
};

export const TRANCHES_ELIGIBLES: readonly TrancheAge[] = ["11-14", "15-17", "18-24"];

export function canOrder(tranche: TrancheAge | null | undefined): boolean {
  return TRANCHES_ELIGIBLES.some((eligible) => eligible === tranche);
}

export function isTrancheAge(value: unknown): value is TrancheAge {
  return TRANCHES_AGE.some((tranche) => tranche === value);
}
