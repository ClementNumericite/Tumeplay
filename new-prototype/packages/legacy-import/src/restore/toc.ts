/** Editorial tables whose data may be restored; every other table is restored empty. */
export const ALLOW_LIST = [
  "environnements",
  "themes",
  "contents",
  "questions",
  "questions_components",
  "responses",
  "AnswerTexts",
  "answer",
  "produits",
  "box",
  "box_components",
  "components_stocks_box_produits",
  "box-dynamic",
  "box-dynamic_components",
  "components_stocks_box_produit_sur_mesures",
  "settings",
  "upload_file",
  "upload_file_morph",
] as const;

export interface TocEntry {
  dumpId: number;
  description: string;
  schema: string | null;
  name: string;
  owner: string | null;
}

const DATA_DESCRIPTIONS = ["TABLE DATA", "BLOBS", "BLOB DATA", "BLOB", "LARGE OBJECT"] as const;
const ENTRY_PATTERN = /^\s*(\d+);\s*\d+\s+\d+\s+(.*)$/;
const DATA_LIKE_PATTERN = /\b(?:DATA|BLOBS?|LARGE OBJECTS?)\b/;
/** pg_restore --use-list reads a dump id from any line that starts with digits. */
const ID_LINE_PATTERN = /^\s*[+-]?\d/;

export function unquoteIdentifier(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/""/g, '"');
  }
  return trimmed;
}

/**
 * Parses a data line of `pg_restore --list`; returns null for comments and schema entries. A data
 * line that cannot be parsed strictly gets a null schema, so no allow-list entry matches it.
 */
export function parseTocDataEntry(line: string): TocEntry | null {
  const match = ENTRY_PATTERN.exec(line);
  if (match === null) return null;
  const dumpId = Number(match[1]);
  const rest = (match[2] ?? "").trim();
  const description = DATA_DESCRIPTIONS.find(
    (candidate) => rest === candidate || rest.startsWith(`${candidate} `),
  );
  if (description === undefined) {
    if (!DATA_LIKE_PATTERN.test(rest)) return null;
    return { dumpId, description: "DATA", schema: null, name: rest, owner: null };
  }
  const tokens = rest.slice(description.length).trim().split(/\s+/).filter(Boolean);
  if (description !== "TABLE DATA") {
    return { dumpId, description, schema: null, name: description, owner: null };
  }
  if (tokens.length < 2) {
    return { dumpId, description, schema: null, name: tokens.join(" "), owner: null };
  }
  const schema = tokens[0] ?? "";
  const owner = tokens.length >= 3 ? (tokens[tokens.length - 1] ?? null) : null;
  const nameTokens = tokens.slice(1, owner === null ? undefined : -1);
  return {
    dumpId,
    description,
    schema: unquoteIdentifier(schema),
    name: unquoteIdentifier(nameTokens.join(" ")),
    owner,
  };
}

/** An unqualified allow-list name only matches the public schema. */
function isAllowed(entry: TocEntry, allowList: readonly string[]): boolean {
  if (entry.description !== "TABLE DATA" || entry.schema === null) return false;
  const qualified = `${entry.schema}.${entry.name}`;
  return allowList.some((allowed) => {
    const unquoted = unquoteIdentifier(allowed);
    return unquoted === qualified || (entry.schema === "public" && unquoted === entry.name);
  });
}

export interface TocFilterResult {
  toc: string;
  restored: TocEntry[];
  excluded: TocEntry[];
  /** Lines carrying a dump id that are not valid TOC entries; commented out. */
  rejected: string[];
}

/** Comments out the data of every table outside the allow-list (and large objects). */
export function filterTocDetailed(tocText: string, allowList: readonly string[]): TocFilterResult {
  const restored: TocEntry[] = [];
  const excluded: TocEntry[] = [];
  const rejected: string[] = [];
  const lines = tocText.split(/\r?\n/).map((line) => {
    if (!ID_LINE_PATTERN.test(line)) return line;
    if (!ENTRY_PATTERN.test(line)) {
      rejected.push(line.trim());
      return `;${line}`;
    }
    const entry = parseTocDataEntry(line);
    if (entry === null) return line;
    if (isAllowed(entry, allowList)) {
      restored.push(entry);
      return line;
    }
    excluded.push(entry);
    return `;${line}`;
  });
  return { toc: lines.join("\n"), restored, excluded, rejected };
}

export function filterToc(tocText: string, allowList: readonly string[]): string {
  return filterTocDetailed(tocText, allowList).toc;
}
