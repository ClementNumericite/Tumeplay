import { spawn } from "node:child_process";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import pg from "pg";
import { quoteIdent } from "../sql";
import { ALLOW_LIST, filterTocDetailed } from "./toc";

export interface RestoreOptions {
  dumpPath: string;
  databaseUri: string;
  forceClean?: boolean;
  allowList?: readonly string[];
  pgRestoreBin?: string;
}

export interface RestoreReport {
  tables: { name: string; rows: number }[];
  emptyTables: string[];
  missingTables: string[];
  excludedTables: string[];
  rejectedTocLines: string[];
  errors: string[];
  truncated: boolean;
}

export class RestoreError extends Error {}

interface ProcessResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

function run(
  command: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: ["ignore", "pipe", "pipe"], shell: false });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    child.on("error", (error) =>
      reject(new RestoreError(`Cannot run ${command}: ${error.message}`)),
    );
    child.on("close", (code) =>
      resolve({
        code,
        stdout: Buffer.concat(stdout).toString("utf8"),
        stderr: Buffer.concat(stderr).toString("utf8"),
      }),
    );
  });
}

/** Replaces the password of a connection URI so it can be printed. */
export function redactUri(uri: string): string {
  try {
    const url = new URL(uri);
    if (url.password !== "") url.password = "***";
    return url.toString();
  } catch {
    return "<invalid database URI>";
  }
}

/** Splits the password out of the URI so it travels in PGPASSWORD, not in the process arguments. */
export function connectionForTools(uri: string): { uri: string; env: NodeJS.ProcessEnv } {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    throw new RestoreError("Invalid database URI");
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new RestoreError("The database URI must start with postgresql://");
  }
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (url.password !== "") {
    env.PGPASSWORD = decodeURIComponent(url.password);
    url.password = "";
  }
  return { uri: url.toString(), env };
}

const TRUNCATION_PATTERN = /unexpected end of file|could not read from input file: end of file/i;

export function isTruncationMessage(stderr: string): boolean {
  return TRUNCATION_PATTERN.test(stderr);
}

function errorLines(stderr: string): string[] {
  return stderr
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /error/i.test(line));
}

async function countUserRelations(client: pg.Client): Promise<number> {
  const result = await client.query<{ count: string }>(
    `select count(*)::text as count
       from pg_catalog.pg_class c
       join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p', 'v', 'm', 'S', 'f')
        and n.nspname not in ('pg_catalog', 'information_schema')
        and n.nspname not like 'pg\\_toast%'
        and n.nspname not like 'pg\\_temp%'
        and not exists (select 1 from pg_catalog.pg_depend d where d.objid = c.oid and d.deptype = 'e')`,
  );
  return Number(result.rows[0]?.count ?? 0);
}

async function countAllowedTables(
  client: pg.Client,
  allowList: readonly string[],
): Promise<Pick<RestoreReport, "tables" | "emptyTables" | "missingTables">> {
  const tables: RestoreReport["tables"] = [];
  const missingTables: string[] = [];
  for (const name of allowList) {
    const exists = await client.query<{ present: boolean }>(
      "select to_regclass($1) is not null as present",
      [quoteIdent(name)],
    );
    if (exists.rows[0]?.present !== true) {
      missingTables.push(name);
      continue;
    }
    const count = await client.query<{ count: string }>(
      `select count(*)::text as count from ${quoteIdent(name)}`,
    );
    tables.push({ name, rows: Number(count.rows[0]?.count ?? 0) });
  }
  return {
    tables,
    emptyTables: tables.filter((table) => table.rows === 0).map((table) => table.name),
    missingTables,
  };
}

/** Restores a custom-format dump into an existing database, with data only for the allow-list. */
export async function restoreBackup(options: RestoreOptions): Promise<RestoreReport> {
  const allowList = options.allowList ?? ALLOW_LIST;
  const pgRestore = options.pgRestoreBin ?? "pg_restore";
  const tool = connectionForTools(options.databaseUri);
  const dumpPath = resolve(options.dumpPath);
  try {
    await access(dumpPath);
  } catch {
    throw new RestoreError(`Dump file not found: ${dumpPath}`);
  }

  const client = new pg.Client({ connectionString: options.databaseUri });
  try {
    await client.connect();
  } catch (error) {
    throw new RestoreError(
      `Cannot connect to ${redactUri(options.databaseUri)}: ${(error as Error).message}`,
    );
  }
  try {
    const relations = await countUserRelations(client);
    if (relations > 0 && options.forceClean !== true) {
      throw new RestoreError(
        `Target database is not empty (${relations} relations); use an empty database or --force-clean`,
      );
    }

    const listing = await run(pgRestore, ["--list", dumpPath], tool.env);
    if (listing.code !== 0) {
      if (isTruncationMessage(listing.stderr)) {
        throw new RestoreError(`The archive is truncated (unexpected end of file): ${dumpPath}`);
      }
      throw new RestoreError(`pg_restore --list failed: ${listing.stderr.trim()}`);
    }
    const filtered = filterTocDetailed(listing.stdout, allowList);
    const directory = await mkdtemp(join(tmpdir(), "legacy-restore-"));
    const listPath = join(directory, "allow.toc");
    let restore: ProcessResult;
    try {
      await writeFile(listPath, filtered.toc, { mode: 0o600 });
      const args = [
        "--no-owner",
        "--no-privileges",
        "--use-list",
        listPath,
        "--dbname",
        tool.uri,
        ...(options.forceClean === true ? ["--clean", "--if-exists"] : []),
        dumpPath,
      ];
      restore = await run(pgRestore, args, tool.env);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }

    const counts = await countAllowedTables(client, allowList);
    return {
      ...counts,
      excludedTables: [...new Set(filtered.excluded.map((entry) => entry.name))].sort(),
      rejectedTocLines: filtered.rejected,
      errors: restore.code === 0 ? [] : errorLines(restore.stderr),
      truncated: isTruncationMessage(restore.stderr),
    };
  } finally {
    await client.end();
  }
}

export function formatRestoreReport(report: RestoreReport): string {
  const lines = [
    "Rows restored in allow-listed tables:",
    ...report.tables.map((table) => `  ${table.name}: ${table.rows}`),
  ];
  if (report.emptyTables.length > 0) {
    lines.push(`Empty allow-listed tables: ${report.emptyTables.join(", ")}`);
  }
  if (report.missingTables.length > 0) {
    lines.push(`Allow-listed tables missing from the archive: ${report.missingTables.join(", ")}`);
  }
  lines.push(`Tables restored without data: ${report.excludedTables.length}`);
  if (report.rejectedTocLines.length > 0) {
    lines.push(`Unrecognised TOC lines skipped: ${report.rejectedTocLines.length}`);
  }
  if (report.truncated) {
    lines.push(
      "ERROR: the archive is truncated (unexpected end of file): some tables were not restored. Get a complete backup.",
    );
  }
  if (report.errors.length > 0) {
    lines.push(`pg_restore reported ${report.errors.length} error line(s):`);
    lines.push(...report.errors.slice(0, 20).map((line) => `  ${line}`));
  }
  return lines.join("\n");
}
