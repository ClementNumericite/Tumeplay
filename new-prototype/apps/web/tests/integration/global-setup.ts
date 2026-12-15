import pg from "pg";
import { testDatabaseUri } from "./database";

/** Starts every run on an empty schema: the first getPayload() of the run pushes it again. */
export default async function dropTestSchema(): Promise<void> {
  const client = new pg.Client({ connectionString: testDatabaseUri() });
  try {
    await client.connect();
  } catch (error) {
    // A missing database is created by the Payload adapter at its first connection.
    if ((error as { code?: string }).code === "3D000") return;
    throw error;
  }
  try {
    await client.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  } finally {
    await client.end();
  }
}
