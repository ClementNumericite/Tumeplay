"use client";

import { Button } from "@repo/ui";
import { useFormStatus } from "react-dom";

/** Busy while the confirmation is posted, so a second tap cannot send it again. */
export function BoutonConfirmer() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" block loading={pending} data-testid="commande-lien-confirmer">
      Confirmer ma commande
    </Button>
  );
}
