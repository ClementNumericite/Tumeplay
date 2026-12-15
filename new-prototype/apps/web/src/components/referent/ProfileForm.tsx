"use client";

import { Button, RadioCards, TextareaField, TextField, typo } from "@repo/ui";
import { useActionState, useState } from "react";
import { saveProfileAction } from "@/app/(frontend)/referent/actions";
import { FormActions } from "@/components/shell";
import type { Profil } from "@/server/referent";
import { ETAT_INITIAL } from "./etat";
import { keepValues } from "./keep-values";
import { erreurDe, FormFeedback } from "./FormFeedback";
import { LIBELLES_CANAL } from "./labels";
import { CANAUX_ALERTE } from "./options";

export function ProfileForm({ profil }: { profil: Profil }) {
  const [etat, action, pending] = useActionState(saveProfileAction, ETAT_INITIAL);
  const [canal, setCanal] = useState<string>(profil.canalAlerte);
  return (
    <form
      action={action}
      onSubmit={keepValues(action)}
      className="ref-stack"
      data-testid="referent-profile-form"
      noValidate
    >
      <FormFeedback etat={etat} testId="referent-profile-feedback" />
      <TextField
        label="Nom de la structure"
        name="structure"
        required
        maxLength={80}
        defaultValue={profil.structure}
        description="Le nom que voient les jeunes au moment de choisir leur référent."
        error={erreurDe(etat, "structure")}
        data-testid="referent-profile-structure"
      />
      <TextareaField
        label="Adresse"
        name="adresse"
        rows={3}
        maxLength={300}
        defaultValue={profil.adresse}
        error={erreurDe(etat, "adresse")}
      />
      <TextareaField
        label={typo("Horaires d'ouverture")}
        name="horaires"
        rows={3}
        maxLength={500}
        defaultValue={profil.horaires}
        error={erreurDe(etat, "horaires")}
      />
      <RadioCards
        name="canalAlerte"
        legend="Recevoir les alertes de nouvelle commande par"
        value={canal}
        onChange={(value) => setCanal(value)}
        options={CANAUX_ALERTE.map((value) => ({ value, label: LIBELLES_CANAL[value] }))}
      />
      <TextField
        label="Portable pour les alertes SMS"
        name="telephoneAlerte"
        type="tel"
        autoComplete="tel"
        required={canal !== "email"}
        defaultValue={profil.telephoneAlerte}
        description={typo(`Les e-mails sont envoyés à ${profil.email}.`)}
        error={erreurDe(etat, "telephoneAlerte")}
        data-testid="referent-profile-phone"
      />
      <FormActions align="end">
        <Button type="submit" loading={pending} data-testid="referent-profile-submit">
          Enregistrer
        </Button>
      </FormActions>
    </form>
  );
}
