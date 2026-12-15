"use client";

import { Button, Chip, TextField, typo } from "@repo/ui";
import { useActionState } from "react";
import { saveStockAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import type { LigneStock } from "@/server/referent";
import { ETAT_INITIAL } from "./etat";
import { keepValues } from "./keep-values";
import { FormFeedback } from "./FormFeedback";

export function StockForm({
  lignes,
  seuilParDefaut,
}: {
  lignes: LigneStock[];
  seuilParDefaut: number;
}) {
  const [etat, action, pending] = useActionState(saveStockAction, ETAT_INITIAL);
  return (
    <form
      action={action}
      onSubmit={keepValues(action)}
      className="ref-stack"
      data-testid="referent-stock-form"
      noValidate
    >
      <FormFeedback etat={etat} testId="referent-stock-feedback" />
      <div className="ref-table-wrap">
        <table className="ref-table">
          <caption className="tmp-visually-hidden">
            {typo("Quantités en stock et seuils d'alerte")}
          </caption>
          <thead>
            <tr>
              <th scope="col">Article</th>
              <th scope="col">Quantité</th>
              <th scope="col">{typo("Seuil d'alerte")}</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((ligne) => (
              <tr
                key={ligne.produitId}
                data-testid="referent-stock-row"
                data-produit={ligne.produitId}
              >
                <th scope="row">
                  <input type="hidden" name="produit" value={ligne.produitId} />
                  <span className="block">{typo(ligne.produit)}</span>
                  {ligne.bas ? (
                    <Chip tone="danger" data-testid="referent-stock-low">
                      Stock bas
                    </Chip>
                  ) : null}
                </th>
                <td>
                  <TextField
                    label={typo(`Quantité de ${ligne.produit}`)}
                    hideLabel
                    name={`quantite-${ligne.produitId}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={9999}
                    defaultValue={String(ligne.quantite)}
                    data-testid="referent-stock-quantity"
                  />
                </td>
                <td>
                  <TextField
                    label={typo(`Seuil d'alerte de ${ligne.produit}`)}
                    hideLabel
                    name={`seuil-${ligne.produitId}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={9999}
                    placeholder={String(ligne.seuilEffectif)}
                    defaultValue={ligne.seuilAlerte === null ? "" : String(ligne.seuilAlerte)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FormActions
        align="end"
        sticky
        note={
          <p className="ref-muted m-0">
            {typo(`Seuil vide : alerte à ${seuilParDefaut} articles ou moins.`)}
          </p>
        }
      >
        <Button type="submit" loading={pending} data-testid="referent-stock-submit">
          Mettre à jour
        </Button>
      </FormActions>
    </form>
  );
}
