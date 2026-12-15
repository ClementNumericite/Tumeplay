import { type MigrateDownArgs, type MigrateUpArgs, sql } from "@payloadcms/db-postgres";
import { dropViewsSql, installViewsSql } from "@repo/pilotage";

// Views live in their own schema: dev push never drops them. Recreate them (pnpm --filter
// @repo/pilotage views:install, or a new migration) after altering a column they read.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(installViewsSql()));
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql.raw(dropViewsSql()));
}
