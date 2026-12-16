import pg from "pg";
import { env } from "./env";

/** Hands out the suite's phone numbers, unique across workers within a run. */
export const PHONE_SEQUENCE = "e2e_telephones";

export type Db = pg.Pool;

export function openDb(): Db {
  return new pg.Pool({ connectionString: env.databaseUrl, max: 2 });
}

export async function one<T>(db: Db, text: string, values: unknown[] = []): Promise<T> {
  const { rows } = await db.query(text, values);
  if (rows.length !== 1) throw new Error(`[e2e] expected one row, got ${rows.length}: ${text}`);
  return rows[0] as T;
}
