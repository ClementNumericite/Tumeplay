import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import pg from "pg";

if (existsSync(".env")) process.loadEnvFile(".env");

const connectionString = process.env.DATABASE_URI || process.env.POSTGRESQL_ADDON_URI;
if (!connectionString) throw new Error("DATABASE_URI is not set.");
if (process.env.NODE_ENV === "production") {
  throw new Error("db:reset refuses to run with NODE_ENV=production.");
}
const url = new URL(connectionString);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  throw new Error(`db:reset only runs against a local database, not "${url.hostname}".`);
}
const database = decodeURIComponent(url.pathname.slice(1));
if (!database.startsWith("tumeplay")) {
  throw new Error(
    `db:reset refuses to drop database "${database}": its name must start with "tumeplay".`,
  );
}

const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query(`
    DROP SCHEMA IF EXISTS pilotage CASCADE;
    DROP SCHEMA IF EXISTS public CASCADE;
    CREATE SCHEMA public;
    ALTER SCHEMA public OWNER TO pg_database_owner;
    GRANT USAGE ON SCHEMA public TO PUBLIC;
    COMMENT ON SCHEMA public IS 'standard public schema';
  `);
  const mediaDir = path.resolve(
    process.env.MEDIA_DIR || path.join(import.meta.dirname, "../media"),
  );
  // Only a folder named "media" is emptied, so a mistyped MEDIA_DIR cannot wipe anything else.
  const mediaRemoved = path.basename(mediaDir) === "media";
  if (mediaRemoved) rmSync(mediaDir, { recursive: true, force: true });
  console.log(
    `Database "${database}" reset: schemas public and pilotage dropped, uploaded media ${
      mediaRemoved ? "removed" : `left in ${mediaDir}`
    }.`,
  );
} finally {
  await client.end();
}
