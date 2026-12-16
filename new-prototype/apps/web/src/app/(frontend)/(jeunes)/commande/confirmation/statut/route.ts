import { getSessionOrderStatus } from "@/server/commandes";

export const dynamic = "force-dynamic";

/** Polled by the confirmation page: only the status of the visitor's own latest order. */
export async function GET(): Promise<Response> {
  return Response.json(await getSessionOrderStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}
