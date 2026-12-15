import { describe, expect, it } from "vitest";
import {
  ALLOW_LIST,
  filterToc,
  filterTocDetailed,
  parseTocDataEntry,
  unquoteIdentifier,
} from "../../src/restore/toc";

const TOC = `;
; Archive created at 2026-12-15 18:34:11 UTC
;     dbname: legacy
;
; Selected TOC Entries:
;
341; 1259 21764 TABLE public AnswerTexts owner
8268; 0 21764 TABLE DATA public AnswerTexts owner
8270; 0 21770 TABLE DATA public Feedback owner
8274; 0 21786 TABLE DATA public box owner
8275; 0 21793 TABLE DATA public box-dynamic owner
8276; 0 21800 TABLE DATA public box-dynamic_components owner
8324; 0 21958 TABLE DATA public order owner
8388; 0 22187 TABLE DATA public users-permissions_user owner
8389; 0 22188 TABLE DATA public "Weird Name" owner
8390; 0 22189 TABLE DATA public "quoted""table" owner
7831; 0 19442 TABLE DATA public spatial_ref_sys postgres
8391; 0 0 BLOBS - BLOBS
8400; 0 0 SEQUENCE SET public order_id_seq owner
8401; 0 0 SEQUENCE OWNED BY public AnswerTexts_id_seq owner
8402; 2606 22200 CONSTRAINT public order order_pkey owner
8403; 2606 22201 FK CONSTRAINT public box_components box_id_fk owner
;8404; 0 22190 TABLE DATA public contact owner
`;

describe("unquoteIdentifier", () => {
  it.each([
    ["box", "box"],
    ['"box-dynamic"', "box-dynamic"],
    ['"quoted""table"', 'quoted"table'],
    ['  "AnswerTexts" ', "AnswerTexts"],
    ['"', '"'],
  ])("%j -> %j", (input, expected) => expect(unquoteIdentifier(input)).toBe(expected));
});

describe("parseTocDataEntry", () => {
  it("parses table data entries with hyphenated, mixed-case and quoted names", () => {
    expect(parseTocDataEntry("8275; 0 21793 TABLE DATA public box-dynamic owner")).toEqual({
      dumpId: 8275,
      description: "TABLE DATA",
      schema: "public",
      name: "box-dynamic",
      owner: "owner",
    });
    expect(parseTocDataEntry("8268; 0 21764 TABLE DATA public AnswerTexts owner")?.name).toBe(
      "AnswerTexts",
    );
    expect(parseTocDataEntry('8389; 0 22188 TABLE DATA public "Weird Name" owner')?.name).toBe(
      "Weird Name",
    );
  });

  it("parses large objects", () => {
    expect(parseTocDataEntry("8391; 0 0 BLOBS - BLOBS")?.description).toBe("BLOBS");
  });

  it("ignores schema entries, comments and garbage", () => {
    expect(parseTocDataEntry("341; 1259 21764 TABLE public AnswerTexts owner")).toBeNull();
    expect(parseTocDataEntry("8400; 0 0 SEQUENCE SET public order_id_seq owner")).toBeNull();
    expect(parseTocDataEntry("; 8268; 0 21764 TABLE DATA public box owner")).toBeNull();
    expect(parseTocDataEntry("")).toBeNull();
    expect(parseTocDataEntry("TABLE DATA public box owner")).toBeNull();
  });
});

describe("filterToc", () => {
  const allow = ["box", "box-dynamic", "AnswerTexts", '"quoted""table"'];

  it("comments out only the data of tables outside the allow-list", () => {
    const filtered = filterToc(TOC, allow).split("\n");
    const original = TOC.split("\n");
    expect(filtered).toHaveLength(original.length);
    const changed = original
      .map((line, index) => [line, filtered[index]] as const)
      .filter(([line, after]) => line !== after)
      .map(([line]) => line.split(";")[0]);
    expect(changed).toEqual(["8270", "8276", "8324", "8388", "8389", "7831", "8391"]);
    for (const line of filtered.filter((entry) => /^\d/.test(entry))) {
      expect(line).not.toMatch(/TABLE DATA public (order|Feedback|users-permissions_user) /);
    }
    expect(filtered).toContain("8274; 0 21786 TABLE DATA public box owner");
    expect(filtered).toContain(";8324; 0 21958 TABLE DATA public order owner");
    expect(filtered).toContain('8390; 0 22189 TABLE DATA public "quoted""table" owner');
    expect(filtered).toContain("8402; 2606 22200 CONSTRAINT public order order_pkey owner");
    expect(filtered).toContain(";8404; 0 22190 TABLE DATA public contact owner");
  });

  it("is case-sensitive like quoted PostgreSQL identifiers", () => {
    expect(filterToc("8268; 0 21764 TABLE DATA public AnswerTexts owner", ["answertexts"])).toBe(
      ";8268; 0 21764 TABLE DATA public AnswerTexts owner",
    );
  });

  it("accepts schema-qualified allow-list entries", () => {
    expect(filterToc("8274; 0 21786 TABLE DATA public box owner", ["public.box"])).toBe(
      "8274; 0 21786 TABLE DATA public box owner",
    );
    expect(filterToc("8274; 0 21786 TABLE DATA other box owner", ["public.box"])).toBe(
      ";8274; 0 21786 TABLE DATA other box owner",
    );
  });

  it("does not confuse a table with a prefix of an allowed name", () => {
    expect(filterToc("1; 0 1 TABLE DATA public box_extra owner", ["box"])).toBe(
      ";1; 0 1 TABLE DATA public box_extra owner",
    );
  });

  it("restores no data with an empty allow-list and keeps CRLF input usable", () => {
    const result = filterTocDetailed(TOC.replace(/\n/g, "\r\n"), []);
    expect(result.restored).toEqual([]);
    expect(result.excluded).toHaveLength(11);
  });

  it("reports restored and excluded tables", () => {
    const result = filterTocDetailed(TOC, ALLOW_LIST);
    expect(result.restored.map((entry) => entry.name)).toEqual([
      "AnswerTexts",
      "box",
      "box-dynamic",
      "box-dynamic_components",
    ]);
    expect(result.excluded.map((entry) => entry.name)).toEqual([
      "Feedback",
      "order",
      "users-permissions_user",
      "Weird Name",
      'quoted"table',
      "spatial_ref_sys",
      "BLOBS",
    ]);
  });

  it("never allows personal tables in the default allow-list", () => {
    const personal = [
      "order",
      "contact",
      "Feedback",
      "users-permissions_user",
      "referents",
      "utilisateurs_mobiles",
      "mots",
    ];
    for (const table of personal) expect(ALLOW_LIST).not.toContain(table);
  });
});
