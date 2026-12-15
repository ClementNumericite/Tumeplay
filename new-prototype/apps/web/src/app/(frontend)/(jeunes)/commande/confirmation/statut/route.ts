import { getSessionOrderStatus } from "@/server/commandes";

export const dynamic = "force-dynamic";

/** Polled by the confirmation page: only the status of the visitor's own latest order. */
export async function GET(): Promise<Response> {
  const statut = await getSessionOrderStatus();
  return Response.json({ statut }, { headers: { "Cache-Control": "no-store" } });
}
