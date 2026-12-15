import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import pg from "pg";
import { extractSnapshot } from "./extract/extract";
import { formatExtractionReport } from "./extract/report";
import { fetchMedia } from "./media";
import { formatRestoreReport, redactUri, restoreBackup } from "./restore/restore";
import { ALLOW_LIST, filterTocDetailed } from "./restore/toc";
import { loadSnapshot, serializeSnapshot } from "./snapshot";

const PACKAGE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_SNAPSHOT = join(PACKAGE_DIR, "data", "guyane.snapshot.json");
const DEFAULT_MEDIA_DIR = join(PACKAGE_DIR, "data", "media");

const USAGE = `Usage:
  restore --dump <file> --database <uri> [--force-clean]
  extract [--database <uri>] [--out <file>] [--zone guyane] [--strict]
  fetch-media --base-url <legacy site origin> [--out <dir>] [--snapshot <file>] [--concurrency 4]
  filter-toc < full.toc > allow.toc   (allow-list a "pg_restore --list" output, e.g. for docker)

The database URI may also come from LEGACY_DATABASE_URI.`;

class UsageError extends Error {}

function redactSecrets(text: string): string {
  return text.replace(/(postgres(?:ql)?:\/\/[^:@/\s]*:)[^@\s]*@/gi, "$1***@");
}

function requireOption(value: string | undefined, name: string): string {
  if (value === undefined || value.trim() === "") throw new UsageError(`Missing --${name}`);
  return value;
}

async function restoreCommand(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      dump: { type: "string" },
      database: { type: "string" },
      "force-clean": { type: "boolean", default: false },
    },
  });
  const databaseUri = requireOption(values.database ?? process.env.LEGACY_DATABASE_URI, "database");
  const dumpPath = requireOption(values.dump, "dump");
  console.log(`Restoring ${dumpPath} into ${redactUri(databaseUri)} (editorial tables only)...`);
  const report = await restoreBackup({
    dumpPath,
    databaseUri,
    forceClean: values["force-clean"],
  });
  console.log(formatRestoreReport(report));
  return report.truncated || report.errors.length > 0 ? 1 : 0;
}

async function extractCommand(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      database: { type: "string" },
      out: { type: "string" },
      zone: { type: "string", default: "guyane" },
      strict: { type: "boolean", default: false },
    },
  });
  const databaseUri = requireOption(values.database ?? process.env.LEGACY_DATABASE_URI, "database");
  const out = resolve(values.out ?? DEFAULT_SNAPSHOT);
  const client = new pg.Client({ connectionString: databaseUri });
  await client.connect();
  try {
    const { snapshot, report } = await extractSnapshot(client, { zone: values.zone });
    console.log(formatExtractionReport(report));
    const emails = report.privacy.filter((finding) => finding.kind === "email");
    if (values.strict && emails.length > 0) {
      console.error(
        `Strict mode: ${emails.length} e-mail address(es) found; snapshot not written.`,
      );
      return 1;
    }
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, serializeSnapshot(snapshot));
    console.log(`Snapshot written to ${out}`);
    return 0;
  } finally {
    await client.end();
  }
}

async function fetchMediaCommand(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      "base-url": { type: "string" },
      out: { type: "string" },
      snapshot: { type: "string" },
      concurrency: { type: "string", default: "4" },
    },
  });
  const baseUrl = requireOption(values["base-url"], "base-url");
  const concurrency = Number.parseInt(values.concurrency, 10);
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new UsageError("--concurrency must be a positive integer");
  }
  const outDir = resolve(values.out ?? DEFAULT_MEDIA_DIR);
  const report = await fetchMedia({
    snapshot: loadSnapshot(values.snapshot === undefined ? undefined : resolve(values.snapshot)),
    baseUrl,
    outDir,
    concurrency,
  });
  console.log(
    `Media: ${report.total} referenced, ${report.downloaded} downloaded, ${report.skipped} already present, ${report.failed.length} failed (into ${outDir})`,
  );
  for (const failure of report.failed) {
    console.log(`  - ${failure.legacyId} ${failure.url}: ${failure.error}`);
  }
  return report.failed.length > 0 ? 1 : 0;
}

async function filterTocCommand(args: string[]): Promise<number> {
  parseArgs({ args, options: {} });
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  const result = filterTocDetailed(Buffer.concat(chunks).toString("utf8"), ALLOW_LIST);
  if (result.restored.length === 0) {
    console.error("No allow-listed table data found in the TOC read from stdin");
    return 1;
  }
  process.stdout.write(result.toc.endsWith("\n") ? result.toc : `${result.toc}\n`);
  console.error(
    `Kept data of ${result.restored.length} tables, excluded ${result.excluded.length} data entries, skipped ${result.rejected.length} unrecognised lines`,
  );
  return 0;
}

const COMMANDS: Record<string, (args: string[]) => Promise<number>> = {
  restore: restoreCommand,
  extract: extractCommand,
  "fetch-media": fetchMediaCommand,
  "filter-toc": filterTocCommand,
};

export async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv.filter((arg) => arg !== "--");
  const handler = command === undefined ? undefined : COMMANDS[command];
  if (handler === undefined) {
    console.error(USAGE);
    return 1;
  }
  try {
    return await handler(rest);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${redactSecrets(message)}`);
    if (
      error instanceof UsageError ||
      (error as { code?: string }).code?.startsWith("ERR_PARSE_ARGS")
    ) {
      console.error(USAGE);
    }
    return 1;
  }
}

process.exitCode = await main(process.argv.slice(2));
