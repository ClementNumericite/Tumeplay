import { existsSync } from "node:fs";
import pg from "pg";

if (existsSync(".env")) process.loadEnvFile(".env");

const connectionString = process.env.DATABASE_URI || process.env.POSTGRESQL_ADDON_URI;
if (!connectionString) throw new Error("DATABASE_URI is not set.");
if (process.env.NODE_ENV === "production") {
  throw new Error("db:reset refuses to run with NODE_ENV=production.");
}
const database = decodeURIComponent(new URL(connectionString).pathname.slice(1));
if (!database.startsWith("tumeplay")) {
  throw new Error(
    `db:reset refuses to drop database "${database}": its name must start with "tumeplay".`,
  );
}

const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query(
    "DROP SCHEMA IF EXISTS pilotage CASCADE; DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;",
  );
  console.log(`Database "${database}" reset: schemas public and pilotage dropped, public recreated.`);
} finally {
  await client.end();
}
