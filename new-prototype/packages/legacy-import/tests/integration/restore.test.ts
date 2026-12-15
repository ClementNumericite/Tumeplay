import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connectionForTools, restoreBackup, type RestoreReport } from "../../src/restore/restore";
import { quoteIdent } from "../../src/sql";
import { databaseAvailable, fixture, TEST_DATABASE_URI, uniqueName } from "./database";

const PERSONAL_TABLES_SQL = `
CREATE TABLE contact (id integer PRIMARY KEY, name text, phone text);
CREATE TABLE "order" (id integer PRIMARY KEY, first_name text, phone text);
CREATE TABLE "users-permissions_user" (id integer PRIMARY KEY, email text);
INSERT INTO contact VALUES (1, 'Prénom Inventé', '0600000000');
INSERT INTO "order" VALUES (1, 'Autre Prénom', '0600000001');
INSERT INTO "users-permissions_user" VALUES (1, 'invente@exemple.org');
`;

function hasTool(name: string): boolean {
  return spawnSync(name, ["--version"], { stdio: "ignore" }).status === 0;
}

function databaseUri(name: string): string {
  const url = new URL(TEST_DATABASE_URI);
  url.pathname = `/${name}`;
  return url.toString();
}

async function canCreateDatabases(): Promise<boolean> {
  const client = new pg.Client({ connectionString: TEST_DATABASE_URI });
  await client.connect();
  try {
    const result = await client.query<{ allowed: boolean }>(
      "select rolcreatedb or rolsuper as allowed from pg_roles where rolname = current_user",
    );
    return result.rows[0]?.allowed === true;
  } finally {
    await client.end();
  }
}

const ready =
  (await databaseAvailable("integration:legacy-import restore")) &&
  hasTool("pg_dump") &&
  hasTool("pg_restore") &&
  (await canCreateDatabases());
if (!ready) {
  console.warn(
    "[integration:legacy-import restore] skipped: needs pg_dump, pg_restore and CREATEDB",
  );
}

describe.skipIf(!ready)("restoreBackup with an allow-list", () => {
  const source = uniqueName("legacy_src");
  const target = uniqueName("legacy_dst");
  const truncatedTarget = uniqueName("legacy_trunc");
  const directory = mkdtempSync(join(tmpdir(), "legacy-dump-"));
  const dumpPath = join(directory, "legacy.dump");
  const truncatedPath = join(directory, "legacy-truncated.dump");
  const admin = new pg.Client({ connectionString: TEST_DATABASE_URI });
  let report: RestoreReport;

  async function query<T extends pg.QueryResultRow>(database: string, text: string): Promise<T[]> {
    const client = new pg.Client({ connectionString: databaseUri(database) });
    await client.connect();
    try {
      return (await client.query<T>(text)).rows;
    } finally {
      await client.end();
    }
  }

  beforeAll(async () => {
    await admin.connect();
    for (const name of [source, target, truncatedTarget]) {
      await admin.query(`create database ${quoteIdent(name)}`);
    }
    await query(source, fixture("legacy-schema.sql"));
    await query(source, fixture("legacy-sample.sql"));
    await query(source, PERSONAL_TABLES_SQL);
    const tool = connectionForTools(databaseUri(source));
    const dump = spawnSync(
      "pg_dump",
      ["--format=custom", "--file", dumpPath, "--dbname", tool.uri],
      {
        env: tool.env,
        encoding: "utf8",
      },
    );
    if (dump.status !== 0) throw new Error(`pg_dump failed: ${dump.stderr}`);
    const bytes = readFileSync(dumpPath);
    writeFileSync(truncatedPath, bytes.subarray(0, Math.floor(bytes.length * 0.6)));
    report = await restoreBackup({ dumpPath, databaseUri: databaseUri(target) });
  });

  afterAll(async () => {
    for (const name of [source, target, truncatedTarget]) {
      await admin.query(`drop database if exists ${quoteIdent(name)} with (force)`);
    }
    await admin.end();
    rmSync(directory, { recursive: true, force: true });
  });

  it("restores the data of allow-listed tables only", async () => {
    expect(report.errors).toEqual([]);
    expect(report.truncated).toBe(false);
    expect(report.tables).toEqual(
      expect.arrayContaining([
        { name: "themes", rows: 7 },
        { name: "contents", rows: 11 },
        { name: "box-dynamic", rows: 2 },
        { name: "upload_file_morph", rows: 10 },
      ]),
    );
    expect(report.missingTables).toEqual(["AnswerTexts", "answer"]);
    expect(report.emptyTables).toEqual([]);
    expect(report.excludedTables).toEqual(["contact", "order", "users-permissions_user"]);
    expect(report.rejectedTocLines).toEqual([]);
    const personal = await query<{ contact: string; order: string; users: string }>(
      target,
      `select (select count(*) from contact)::text as contact,
              (select count(*) from "order")::text as order,
              (select count(*) from "users-permissions_user")::text as users`,
    );
    expect(personal).toEqual([{ contact: "0", order: "0", users: "0" }]);
  });

  it("refuses a non-empty target unless forced", async () => {
    await expect(restoreBackup({ dumpPath, databaseUri: databaseUri(target) })).rejects.toThrow(
      "Target database is not empty",
    );
    const forced = await restoreBackup({
      dumpPath,
      databaseUri: databaseUri(target),
      forceClean: true,
    });
    expect(forced.errors).toEqual([]);
    expect(forced.tables.find((table) => table.name === "themes")?.rows).toBe(7);
  });

  it("reports a truncated archive", async () => {
    const truncated = await restoreBackup({
      dumpPath: truncatedPath,
      databaseUri: databaseUri(truncatedTarget),
    }).catch((error: Error) => error);
    if (truncated instanceof Error) {
      expect(truncated.message).toMatch(/truncated|end of file/);
    } else {
      expect(truncated.truncated).toBe(true);
    }
  });

  it("fails clearly on a missing dump file", async () => {
    await expect(
      restoreBackup({
        dumpPath: join(directory, "absent.dump"),
        databaseUri: databaseUri(truncatedTarget),
      }),
    ).rejects.toThrow("Dump file not found");
  });
});
