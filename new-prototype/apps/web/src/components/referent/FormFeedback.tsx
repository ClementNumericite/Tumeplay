"use client";

import { Alert, typo } from "@repo/ui";
import { useEffect, useRef } from "react";
import type { EtatAction } from "./etat";

/** Announces the result of a Server Action and moves focus to it after each submission. */
export function FormFeedback({ etat, testId }: { etat: EtatAction; testId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (etat.essai) ref.current?.focus();
  }, [etat.essai]);
  if (!etat.message) return null;
  const erreur = etat.statut === "erreur";
  return (
    <div ref={ref} tabIndex={-1} className="ref-feedback" data-testid={testId}>
      <Alert tone={erreur ? "danger" : "success"} announce>
        {typo(etat.message)}
      </Alert>
    </div>
  );
}

/** The error text of a field when the action rejected that field. */
export function erreurDe(etat: EtatAction, champ: string): string | undefined {
  return etat.statut === "erreur" && etat.champ === champ && etat.message
    ? typo(etat.message)
    : undefined;
}
