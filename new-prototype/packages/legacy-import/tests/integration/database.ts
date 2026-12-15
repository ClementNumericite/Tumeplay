import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

export const TEST_DATABASE_URI =
  process.env.TEST_DATABASE_URI ?? "postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_test";

export const FIXTURES = join(import.meta.dirname, "..", "fixtures");

export function fixture(name: string): string {
  return readFileSync(join(FIXTURES, name), "utf8");
}

export async function databaseAvailable(label: string): Promise<boolean> {
  const client = new pg.Client({
    connectionString: TEST_DATABASE_URI,
    connectionTimeoutMillis: 3000,
  });
  try {
    await client.connect();
    await client.query("select 1");
    return true;
  } catch (error) {
    console.warn(
      `[${label}] skipped: test database unreachable (${(error as Error).message}). Set TEST_DATABASE_URI.`,
    );
    return false;
  } finally {
    await client.end().catch(() => undefined);
  }
}

export function uniqueName(prefix: string): string {
  return `${prefix}_${process.pid}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
}
