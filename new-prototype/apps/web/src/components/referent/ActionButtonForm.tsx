"use client";

import { Button, type ButtonVariant, typo } from "@repo/ui";
import { useActionState } from "react";
import type { EtatAction } from "./etat";
import { ETAT_INITIAL } from "./etat";
import { FormFeedback } from "./FormFeedback";

export interface ActionButtonFormProps {
  action: (previous: EtatAction, formData: FormData) => Promise<EtatAction>;
  code: string;
  label: string;
  variant?: ButtonVariant;
  testId: string;
}

/** One-button form (no-show, call-back) that posts the order code and shows a refusal inline. */
export function ActionButtonForm({ action, code, label, variant, testId }: ActionButtonFormProps) {
  const [etat, formAction, pending] = useActionState(action, ETAT_INITIAL);
  return (
    <form action={formAction} className="ref-stack">
      <FormFeedback etat={etat} testId={`${testId}-error`} />
      <input type="hidden" name="code" value={code} />
      <Button type="submit" size="md" variant={variant} loading={pending} data-testid={testId}>
        {typo(label)}
      </Button>
    </form>
  );
}
