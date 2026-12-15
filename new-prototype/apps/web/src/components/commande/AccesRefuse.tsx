"use client";

import { IconPoints, LinkButton, Modal, typo } from "@repo/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusScreen } from "@/components/shell";

export interface AccesRefuseProps {
  titre: string;
  message: string;
  code: "commandes_fermees" | "hors_age" | "age_inconnu" | "points_insuffisants";
}

/** The "Presque !" dialog of the order guards, over the same message for when it is closed. */
export function AccesRefuse({ titre, message, code }: AccesRefuseProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(true), []);
  const quiz = code === "points_insuffisants" || code === "age_inconnu";
  const action = (
    <LinkButton href="/" linkComponent={Link} block data-testid="commande-acces-quiz">
      {quiz ? "Répondre aux quiz" : typo("Retour à l'accueil")}
    </LinkButton>
  );
  return (
    <>
      <StatusScreen
        title={typo(titre)}
        icon={<IconPoints />}
        actions={action}
        data-testid="commande-acces-refuse"
      >
        {typo(message)}
      </StatusScreen>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={typo(titre)}
        role="alertdialog"
        footer={action}
      >
        <p data-testid="commande-acces-dialog">{typo(message)}</p>
      </Modal>
    </>
  );
}
