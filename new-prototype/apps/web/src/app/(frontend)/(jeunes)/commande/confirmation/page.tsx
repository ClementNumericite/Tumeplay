import "@/components/commande/commande.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConfirmationAttente } from "@/components/commande/ConfirmationAttente";
import { ContentColumn } from "@/components/shell";
import { demoLinkFor, getActiveOrderForSession, resendCooldown } from "@/server/commandes";
import { loadParametres } from "@/server/parametres";
import { modifierNumeroAction, renvoyerSmsAction } from "../actions";

export const metadata: Metadata = { title: "Vérifie tes SMS", robots: { index: false } };

export default async function ConfirmationPage() {
  const commande = await getActiveOrderForSession();
  if (!commande) redirect("/commande/suivi");
  if (commande.statut !== "a_confirmer") redirect("/commande/suivi");
  const [parametres, attente, lienDemo] = await Promise.all([
    loadParametres(),
    resendCooldown(commande.id),
    demoLinkFor(commande.id),
  ]);
  return (
    <ContentColumn>
      <ConfirmationAttente
        telephoneMasque={commande.telephoneMasque ?? ""}
        minutes={parametres.validiteLienSmsMinutes}
        attente={attente}
        lienDemo={lienDemo}
        renvoyer={renvoyerSmsAction}
        modifierNumero={modifierNumeroAction}
      />
    </ContentColumn>
  );
}
