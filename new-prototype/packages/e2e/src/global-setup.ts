import { randomBytes } from "node:crypto";
import { rm } from "node:fs/promises";
import pg from "pg";
import { type AppEnv, buildApp, run, startApp } from "./app-server";
import { AdminApi } from "./admin-api";
import { env, RUN_SECRET_NAMES, STAFF } from "./env";
import { PHONE_SEQUENCE } from "./db";

const secret = () => randomBytes(32).toString("base64url");

async function ensureDatabase(): Promise<void> {
  const url = new URL(env.databaseUrl);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = "/postgres";
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (!rowCount) await client.query(`create database "${name.replaceAll('"', '""')}"`);
  } finally {
    await client.end();
  }
}

/**
 * Prepares a world of its own for every run: the e2e database is reset, migrated (never pushed)
 * and seeded, then the application is built for production and started with secrets generated
 * now. The returned function is the global teardown.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  await rm(env.logDir, { recursive: true, force: true });
  await ensureDatabase();

  const secrets = { phoneHash: secret(), seedPassword: secret() };
  process.env[RUN_SECRET_NAMES.phoneHash] = secrets.phoneHash;
  process.env[RUN_SECRET_NAMES.seedPassword] = secrets.seedPassword;

  const { NODE_ENV: _nodeEnv, ...inherited } = process.env;
  const appEnv: AppEnv = {
    ...(inherited as AppEnv),
    NEXT_TELEMETRY_DISABLED: "1",
    DO_NOT_TRACK: "1",
    DATABASE_URI: env.databaseUrl,
    POSTGRESQL_ADDON_URI: "",
    DATABASE_PUSH: "false",
    MEDIA_DIR: env.mediaDir,
    NEXT_DIST_DIR: env.distDir,
    APP_URL: env.baseURL,
    PAYLOAD_SECRET: secret(),
    PHONE_HASH_SECRET: secrets.phoneHash,
    CRON_SECRET: secret(),
    SEED_PASSWORD: secrets.seedPassword,
    SMS_DRIVER: "console",
    SMS_HTTP_URL: "",
    SMS_HTTP_TOKEN: "",
    SMTP_URL: "",
    DEMO_MODE: "true",
    ALLOW_DEMO_IN_PRODUCTION: "true",
    TRUST_PROXY: "false",
    METABASE_SITE_URL: "",
    METABASE_EMBED_SECRET: "",
    METABASE_DASHBOARD_ID: "",
  };

  // db:reset empties MEDIA_DIR only when the folder is named "media", as env.mediaDir is.
  await run("db-reset", "pnpm", ["run", "db:reset"], appEnv);
  await run("db-migrate", "pnpm", ["run", "db:migrate"], appEnv);
  await run("db-seed", "pnpm", ["run", "db:seed"], appEnv);

  const client = new pg.Client({ connectionString: env.databaseUrl });
  await client.connect();
  try {
    await client.query(`create sequence ${PHONE_SEQUENCE} start 1000 maxvalue 4999`);
  } finally {
    await client.end();
  }

  if (!env.skipBuild) await buildApp(appEnv);
  const stop = await startApp(appEnv);
  try {
    process.env[RUN_SECRET_NAMES.adminToken] = await AdminApi.token(
      STAFF.admin,
      secrets.seedPassword,
    );
  } catch (error) {
    await stop();
    throw error;
  }
  return stop;
}
