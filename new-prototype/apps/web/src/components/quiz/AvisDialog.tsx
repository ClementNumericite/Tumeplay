"use client";

import { Button, Modal, SelectField, TextareaField, typo } from "@repo/ui";
import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { AvisAction, AvisState } from "./types";

const MOTIFS = [
  { value: "pas_compris", label: "Je n'ai pas compris la question" },
  { value: "reponse_incorrecte", label: "La réponse ne me semble pas correcte" },
  { value: "faute", label: "Il y a une faute" },
  { value: "autre", label: "Autre" },
].map(({ value, label }) => ({ value, label: typo(label) }));

const INITIAL: AvisState = { statut: "initial" };
const FORM_ID = "quiz-avis-form";

export interface AvisDialogProps {
  open: boolean;
  questionId: number;
  action: AvisAction;
  onClose: () => void;
  onSent: () => void;
}

export function AvisDialog({ open, questionId, action, onClose, onSent }: AvisDialogProps) {
  const [state, dispatch, pending] = useActionState(action, INITIAL);

  const onSentRef = useRef(onSent);
  useEffect(() => {
    onSentRef.current = onSent;
  });
  useEffect(() => {
    if (state.statut === "envoye") onSentRef.current();
  }, [state]);

  // Submitted by hand: an action bound to `<form action>` would reset the fields after an error.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  };

  const erreur = state.statut === "erreur" ? typo(state.message) : undefined;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tes retours"
      description={typo(
        "Tu trouves que la question n'est pas claire ? Ou bien la réponse n'est pas compréhensible ? Alors tu peux nous l'indiquer ici pour que nous la modifions. Merci !",
      )}
      footer={
        <Button type="submit" form={FORM_ID} loading={pending} data-testid="quiz-avis-submit">
          Envoyer
        </Button>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={submit}
        noValidate
        className="quiz-avis-form"
        data-testid="quiz-avis-form"
      >
        <input type="hidden" name="questionId" value={questionId} />
        <SelectField
          name="motif"
          label="Ta remarque"
          required
          placeholder="Choisis ta remarque"
          options={MOTIFS}
          defaultValue=""
          error={state.statut === "erreur" && state.champ !== "commentaire" ? erreur : undefined}
          data-testid="quiz-avis-motif"
        />
        <TextareaField
          name="commentaire"
          label="Remarque"
          placeholder="Écris ici ta remarque"
          maxLength={1000}
          rows={5}
          error={state.statut === "erreur" && state.champ === "commentaire" ? erreur : undefined}
          data-testid="quiz-avis-commentaire"
        />
        <p className="tmp-mention">* Champ obligatoire</p>
      </form>
    </Modal>
  );
}
