import config from "@payload-config";
import { sql } from "@payloadcms/db-postgres";
import { getPayload } from "payload";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const payload = await getPayload({ config });
    await payload.db.drizzle.execute(sql`select 1`);
    return Response.json({ status: "ok", database: "ok" });
  } catch {
    return Response.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
