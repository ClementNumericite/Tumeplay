export type AnswerOutcome = "correcte" | "incorrecte" | "neutre";

export type PointsSettings = {
  pointsBonneReponse: number;
  pointsMauvaiseReponse: number;
  pointsReponseNeutre: number;
};

/** A setting that is not a non-negative integer earns nothing. */
export function pointsForAnswer(outcome: AnswerOutcome, s: PointsSettings): number {
  const points = {
    correcte: s.pointsBonneReponse,
    incorrecte: s.pointsMauvaiseReponse,
    neutre: s.pointsReponseNeutre,
  }[outcome];
  return Number.isSafeInteger(points) && points >= 0 ? points : 0;
}

export function missingPoints(solde: number, seuil: number): number {
  const missing = seuil - solde;
  return missing > 0 ? missing : 0;
}
