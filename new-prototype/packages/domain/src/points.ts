export function pointsForAnswer(
  correct: boolean,
  s: { pointsBonneReponse: number; pointsMauvaiseReponse: number },
): number {
  return correct ? s.pointsBonneReponse : s.pointsMauvaiseReponse;
}

export function missingPoints(solde: number, seuil: number): number {
  return Math.max(0, seuil - solde);
}
