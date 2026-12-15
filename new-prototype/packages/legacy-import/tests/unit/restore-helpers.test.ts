import { describe, expect, it } from "vitest";
import {
  connectionForTools,
  formatRestoreReport,
  isTruncationMessage,
  redactUri,
} from "../../src/restore/restore";
import { quoteIdent } from "../../src/sql";

describe("redactUri", () => {
  it("hides the password", () => {
    expect(redactUri("postgresql://legacy:s3cr%40t@127.0.0.1:5432/legacy_full")).toBe(
      "postgresql://legacy:***@127.0.0.1:5432/legacy_full",
    );
  });

  it("keeps URIs without password and refuses garbage", () => {
    expect(redactUri("postgresql://legacy@host/db")).toBe("postgresql://legacy@host/db");
    expect(redactUri("not a uri :// secret")).toBe("<invalid database URI>");
  });
});

describe("connectionForTools", () => {
  it("moves the password into PGPASSWORD", () => {
    const tool = connectionForTools("postgresql://lab:p%40ss%3Aword@127.0.0.1:5432/db");
    expect(tool.uri).toBe("postgresql://lab@127.0.0.1:5432/db");
    expect(tool.env.PGPASSWORD).toBe("p@ss:word");
  });

  it("refuses other protocols and invalid URIs", () => {
    expect(() => connectionForTools("mysql://a@b/c")).toThrow("postgresql://");
    expect(() => connectionForTools("::::")).toThrow("Invalid database URI");
  });
});

describe("isTruncationMessage", () => {
  it.each([
    "pg_restore: error: could not read from input file: end of file",
    "pg_restore: error: unexpected end of file",
  ])("detects %j", (message) => expect(isTruncationMessage(message)).toBe(true));

  it("ignores other errors", () => {
    expect(isTruncationMessage('pg_restore: error: relation "x" does not exist')).toBe(false);
  });
});

describe("quoteIdent", () => {
  it.each([
    ["box", '"box"'],
    ["box-dynamic", '"box-dynamic"'],
    ['a"b', '"a""b"'],
    ["AnswerTexts", '"AnswerTexts"'],
  ])("%j -> %j", (input, expected) => expect(quoteIdent(input)).toBe(expected));
});

describe("formatRestoreReport", () => {
  it("states truncation and empty tables clearly", () => {
    const text = formatRestoreReport({
      tables: [
        { name: "themes", rows: 17 },
        { name: "box", rows: 0 },
      ],
      emptyTables: ["box"],
      missingTables: ["answer"],
      excludedTables: ["contact", "order"],
      rejectedTocLines: [],
      errors: ["pg_restore: error: could not read from input file: end of file"],
      truncated: true,
    });
    expect(text).toContain("  themes: 17");
    expect(text).toContain("Empty allow-listed tables: box");
    expect(text).toContain("missing from the archive: answer");
    expect(text).toContain("Tables restored without data: 2");
    expect(text).toContain("ERROR: the archive is truncated");
  });
});
