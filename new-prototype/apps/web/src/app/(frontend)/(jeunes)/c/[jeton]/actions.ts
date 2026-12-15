"use server";

import { redirect } from "next/navigation";
import { cancelOrderByYouth } from "@/server/commandes";

export async function annulerParLienAction(jeton: string): Promise<void> {
  const result = await cancelOrderByYouth({ jeton: String(jeton).slice(0, 64) });
  if (!result.ok) redirect(`/c/${encodeURIComponent(jeton)}?erreur=${result.code}`);
  redirect(`/c/${encodeURIComponent(jeton)}?annulee=${result.pointsRendus > 0 ? "rendus" : "1"}`);
}
