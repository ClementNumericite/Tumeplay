"use client";

import { Button, TextField, typo } from "@repo/ui";
import { useActionState } from "react";
import { searchOrderAction } from "@/app/(frontend)/referent/actions";
import { ETAT_INITIAL } from "./etat";
import { erreurDe } from "./FormFeedback";

export function OrderSearch() {
  const [etat, action, pending] = useActionState(searchOrderAction, ETAT_INITIAL);
  return (
    <form
      action={action}
      role="search"
      aria-label="Rechercher une commande"
      className="ref-search"
      data-testid="referent-search-form"
    >
      <TextField
        key={etat.essai}
        label="Code de la commande"
        name="code"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        description={typo("Le code montré par le jeune, par exemple TMP-7K3F.")}
        defaultValue={etat.valeurs?.code}
        error={erreurDe(etat, "code")}
        autoFocus={Boolean(etat.essai)}
        data-testid="referent-search-input"
      />
      <div>
        <Button type="submit" size="md" loading={pending} data-testid="referent-search-submit">
          Rechercher
        </Button>
      </div>
    </form>
  );
}
