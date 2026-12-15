import { redirect } from "next/navigation";
import {
  type Acces,
  type BoxPublique,
  findBox,
  loadAccess,
  type Panier,
  readPanier,
} from "@/server/commandes";

type Etape = "box" | "retrait" | "referent" | "informations" | "recapitulatif";

const BESOINS: Record<Etape, (keyof Panier)[]> = {
  box: [],
  retrait: ["boxId"],
  referent: ["boxId"],
  informations: ["boxId", "referentId", "creneauCle"],
  recapitulatif: ["boxId", "referentId", "creneauCle", "communeId"],
};

const RETOUR: Partial<Record<keyof Panier, string>> = {
  boxId: "/commande",
  referentId: "/commande/referent",
  creneauCle: "/commande/referent",
  communeId: "/commande/informations",
};

export type Tunnel =
  | { acces: Extract<Acces, { ok: false }> }
  | { acces: Extract<Acces, { ok: true }>; panier: Panier; box: BoxPublique | null };

/** Guards a step: refusal to show (dialog), or a redirect to the first incomplete step. */
export async function tunnel(etape: Etape): Promise<Tunnel> {
  const acces = await loadAccess();
  if (!acces.ok) {
    if (etape !== "box") redirect("/commande");
    return { acces };
  }
  const panier = await readPanier();
  const box = panier.boxId ? await findBox(panier.boxId, acces.session.trancheAge) : null;
  if (etape !== "box" && !box) redirect("/commande");
  for (const champ of BESOINS[etape]) {
    if (panier[champ] === undefined) redirect(RETOUR[champ] ?? "/commande");
  }
  return { acces, panier, box };
}
