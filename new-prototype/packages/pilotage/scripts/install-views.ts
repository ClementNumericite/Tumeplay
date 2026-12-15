import { installViewsSql, VIEW_NAMES } from "../src/views";
import { connectionString, withClient } from "./connection";

const uri = connectionString("DATABASE_URI", "POSTGRESQL_ADDON_URI");

await withClient(uri, async (client) => {
  await client.query("begin");
  await client.query(installViewsSql());
  await client.query("commit");
});
console.log(`Schema pilotage: ${VIEW_NAMES.length} views (re)created.`);
