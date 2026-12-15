import { type PostgresAdapter, sql } from "@payloadcms/db-postgres";
import type { SQL } from "@payloadcms/db-postgres/drizzle";
import { getPayload } from "./payload";

export type TransactionDb = PostgresAdapter["sessions"][string]["db"];

/** Pass `req` to Local API calls and run raw SQL on `db`: both then belong to the same transaction. */
export type Tx = { req: { transactionID: number | string }; db: TransactionDb };

export { sql };

/**
 * Commits when `run` resolves, rolls back when it throws. Never catch a Local API error inside
 * `run` and continue: Payload has already rolled back and later calls would autocommit.
 */
export async function withTransaction<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  const payload = await getPayload();
  const transactionID = await payload.db.beginTransaction();
  if (!transactionID) throw new Error("Database transactions are disabled");
  try {
    const session = (payload.db as unknown as PostgresAdapter).sessions[transactionID];
    if (!session) throw new Error(`Transaction ${transactionID} is not open`);
    const result = await run({ req: { transactionID }, db: session.db });
    await payload.db.commitTransaction(transactionID);
    return result;
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID);
    throw error;
  }
}

/** Joins the caller's transaction when there is one, otherwise opens a new one. */
export function inTransaction<T>(tx: Tx | undefined, run: (tx: Tx) => Promise<T>): Promise<T> {
  return tx ? run(tx) : withTransaction(run);
}

/** Raw SQL inside `tx` when given, otherwise autocommitted on the pool. Numeric columns come back as strings unless cast. */
export async function query<Row extends Record<string, unknown>>(
  statement: SQL,
  tx?: Tx,
): Promise<Row[]> {
  const db = tx?.db ?? (await getPayload()).db.drizzle;
  const result = await db.execute<Row>(statement);
  return result.rows as Row[];
}

/** Transaction-scoped advisory lock on a key built from `parts`; released at commit or rollback. */
export async function advisoryLock(tx: Tx, ...parts: readonly (string | number)[]): Promise<void> {
  const key = parts.join(":");
  await tx.db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
}
