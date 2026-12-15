import { DEFAULT_READONLY_ROLE, readonlyRoleSql } from "../src/role";
import { connectionString, withClient } from "./connection";

const adminUri = connectionString("PILOTAGE_ADMIN_DATABASE_URI", "DATABASE_URI");
const password = process.env.PILOTAGE_DB_PASSWORD;
if (!password) throw new Error("Set PILOTAGE_DB_PASSWORD (16 characters or more).");
const role = process.env.PILOTAGE_DB_USER || DEFAULT_READONLY_ROLE;
const url = new URL(connectionString("DATABASE_URI", "POSTGRESQL_ADDON_URI"));
const database = decodeURIComponent(url.pathname.slice(1));
const owner = process.env.PILOTAGE_VIEWS_OWNER || decodeURIComponent(url.username);

await withClient(adminUri, (client) =>
  client.query(readonlyRoleSql({ role, password, database, owner })),
);
console.log(`Role ${role}: read-only access to schema pilotage of ${database}.`);
