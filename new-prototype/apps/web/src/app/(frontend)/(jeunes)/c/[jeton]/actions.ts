"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { cancelOrderByYouth, confirmOrder } from "@/server/commandes";

function lienPage(jeton: string, query?: string): string {
  return `/c/${encodeURIComponent(jeton)}${query ? `?${query}` : ""}`;
}

export async function confirmerParLienAction(jeton: string): Promise<void> {
  const result = await confirmOrder(String(jeton).slice(0, 64));
  if (result.ok) refresh();
  redirect(lienPage(jeton, result.ok ? undefined : `erreur=${result.code}`));
}

export async function annulerParLienAction(jeton: string): Promise<void> {
  const result = await cancelOrderByYouth({ jeton: String(jeton).slice(0, 64) });
  if (!result.ok) redirect(lienPage(jeton, `erreur=${result.code}`));
  refresh();
  redirect(lienPage(jeton, `annulee=${result.pointsRendus > 0 ? "rendus" : "1"}`));
}
