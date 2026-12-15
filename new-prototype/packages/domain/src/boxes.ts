export type LangueLivret = "fr" | "nenge";

export type BoxLine = { produitId: number; quantite: number; langue: LangueLivret | null };

export type SelectionLine = { produitId: number; quantite: number };

export type SurMesureRules = {
  nbProduitsAuChoix: number;
  maxParProduit: number;
  produitsDisponibles: readonly number[];
};

export function boxLinesFor(
  contenu: readonly BoxLine[],
  langue: LangueLivret | null,
): SelectionLine[] {
  return contenu
    .filter((line) => line.langue === null || line.langue === langue)
    .map(({ produitId, quantite }) => ({ produitId, quantite }));
}

export function validateSurMesureSelection(
  selection: readonly SelectionLine[],
  rules: SurMesureRules,
): { ok: true } | { ok: false; message: string } {
  const { nbProduitsAuChoix: n, maxParProduit: max, produitsDisponibles } = rules;
  const exactCount = {
    ok: false,
    message: `Choisis exactement ${n} ${n === 1 ? "article" : "articles"}.`,
  } as const;
  const produitIds = selection.map(({ produitId }) => produitId);
  if (
    selection.some(({ quantite }) => !Number.isSafeInteger(quantite) || quantite < 1) ||
    new Set(produitIds).size !== produitIds.length
  ) {
    return exactCount;
  }
  if (produitIds.some((produitId) => !produitsDisponibles.includes(produitId))) {
    return { ok: false, message: "Cet article n'est plus disponible." };
  }
  if (selection.some(({ quantite }) => quantite > max)) {
    return { ok: false, message: `Tu peux prendre au maximum ${max} fois le même article.` };
  }
  const total = selection.reduce((sum, { quantite }) => sum + quantite, 0);
  return total === n ? { ok: true } : exactCount;
}
