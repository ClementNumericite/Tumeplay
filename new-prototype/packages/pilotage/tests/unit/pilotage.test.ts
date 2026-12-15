import { describe, expect, test } from "vitest";

import { nativeQueryOf, readConfig } from "../../metabase/provision";
import { QUESTIONS } from "../../metabase/questions";
import {
  VIEW_NAMES,
  debutPeriode,
  dropViewsSql,
  installViewsSql,
  isPeriode,
  readonlyRoleSql,
} from "../../src";

describe("installViewsSql", () => {
  const sql = installViewsSql();

  test("creates every view in the pilotage schema, with a comment", () => {
    expect(sql).toContain("create schema if not exists pilotage");
    for (const name of VIEW_NAMES) {
      expect(sql).toContain(`create view pilotage.${name} as`);
      expect(sql).toContain(`comment on view pilotage.${name} is`);
    }
  });

  test("drops the views before recreating them, dependents first", () => {
    const drops = [...sql.matchAll(/drop view if exists pilotage\.(\w+)/g)].map((m) => m[1]);
    expect(drops).toEqual([...VIEW_NAMES].reverse());
    expect(sql.indexOf("drop view")).toBeLessThan(sql.indexOf("create view"));
  });

  test("dropViewsSql removes the whole schema", () => {
    expect(dropViewsSql()).toContain("drop schema if exists pilotage cascade");
  });
});

describe("readonlyRoleSql", () => {
  const input = {
    role: "pilotage_lecture",
    password: "un-mot-de-passe-solide",
    database: "tumeplay",
    owner: "tumeplay",
  };

  test("grants read access to the pilotage schema only", () => {
    const sql = readonlyRoleSql(input);
    expect(sql).toContain("revoke all on schema public from pilotage_lecture");
    expect(sql).toContain("grant select on all tables in schema pilotage to pilotage_lecture");
    expect(sql).toContain("set default_transaction_read_only = on");
    expect(sql).toContain(
      "alter default privileges for role tumeplay in schema pilotage grant select on tables to pilotage_lecture",
    );
  });

  test("escapes the password as a literal", () => {
    const sql = readonlyRoleSql({ ...input, password: "abc'def; drop table x--" });
    expect(sql).toContain("'abc''def; drop table x--'");
  });

  test("refuses short passwords and unsafe identifiers", () => {
    expect(() => readonlyRoleSql({ ...input, password: "court" })).toThrow(RangeError);
    expect(() => readonlyRoleSql({ ...input, role: "x; drop role y" })).toThrow(RangeError);
    expect(() => readonlyRoleSql({ ...input, database: "Tumeplay" })).toThrow(RangeError);
    expect(() => readonlyRoleSql({ ...input, owner: 'a"b' })).toThrow(RangeError);
  });
});

describe("périodes", () => {
  test("accepts 7, 30 and 90 days only", () => {
    expect([7, 30, 90].every(isPeriode)).toBe(true);
    expect([0, 1, 31, "30", null].some(isPeriode)).toBe(false);
  });

  test("debutPeriode goes back whole days", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(debutPeriode(now, 7).toISOString()).toBe("2026-12-15T12:00:00.000Z");
  });
});

describe("Metabase questions", () => {
  test("one question per view, reading the pilotage schema only", () => {
    expect(QUESTIONS.map((q) => q.view).toSorted()).toEqual([...VIEW_NAMES].toSorted());
    for (const question of QUESTIONS) {
      expect(question.query).toContain(`from pilotage.${question.view}`);
      expect(question.query).not.toMatch(/\bpublic\./);
    }
  });

  test("dashboard cards fit the 24-column grid without overlapping", () => {
    const cells = new Set<string>();
    for (const { layout } of QUESTIONS) {
      expect(layout.col + layout.sizeX).toBeLessThanOrEqual(24);
      for (let r = layout.row; r < layout.row + layout.sizeY; r++) {
        for (let c = layout.col; c < layout.col + layout.sizeX; c++) {
          const key = `${r}:${c}`;
          expect(cells.has(key)).toBe(false);
          cells.add(key);
        }
      }
    }
  });

  test("nativeQueryOf reads both query shapes", () => {
    expect(nativeQueryOf({ type: "native", native: { query: "select 1" } })).toBe("select 1");
    expect(nativeQueryOf({ "lib/type": "mbql/query", stages: [{ native: "select 2" }] })).toBe(
      "select 2",
    );
    expect(nativeQueryOf({ type: "query" })).toBeNull();
  });
});

describe("Metabase configuration", () => {
  const env = {
    METABASE_ADMIN_EMAIL: "admin@example.org",
    METABASE_ADMIN_PASSWORD: "secret",
    PILOTAGE_DB_NAME: "tumeplay",
    PILOTAGE_DB_PASSWORD: "secret-password-123",
  };

  test("reads defaults and required variables from the environment", () => {
    const config = readConfig({ ...env, METABASE_URL: "http://mb:3000/" });
    expect(config.url).toBe("http://mb:3000");
    expect(config.database).toMatchObject({
      host: "localhost",
      port: 5432,
      user: "pilotage_lecture",
    });
    expect(config.embedSecret).toBeNull();
  });

  test("names the missing variable", () => {
    expect(() => readConfig({ ...env, PILOTAGE_DB_PASSWORD: "" })).toThrow(/PILOTAGE_DB_PASSWORD/);
  });

  test("rejects an embedding secret that Metabase would refuse", () => {
    expect(() => readConfig({ ...env, METABASE_EMBED_SECRET: "trop-court" })).toThrow(
      /METABASE_EMBED_SECRET/,
    );
    expect(readConfig({ ...env, METABASE_EMBED_SECRET: "a".repeat(64) }).embedSecret).toBe(
      "a".repeat(64),
    );
  });
});
