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

export function unquoteIdentifier(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/""/g, '"');
  }
  return trimmed;
}

/** Parses a data line of `pg_restore --list`; returns null for comments and schema entries. */
export function parseTocDataEntry(line: string): TocEntry | null {
  const match = ENTRY_PATTERN.exec(line);
  if (match === null) return null;
  const rest = match[2] ?? "";
  const description = DATA_DESCRIPTIONS.find(
    (candidate) => rest === candidate || rest.startsWith(`${candidate} `),
  );
  if (description === undefined) return null;
  const tokens = rest.slice(description.length).trim().split(/\s+/).filter(Boolean);
  if (description !== "TABLE DATA") {
    return { dumpId: Number(match[1]), description, schema: null, name: description, owner: null };
  }
  if (tokens.length < 2) return null;
  const schema = tokens[0] ?? null;
  const owner = tokens.length >= 3 ? (tokens[tokens.length - 1] ?? null) : null;
  const nameTokens = tokens.slice(1, owner === null ? undefined : -1);
  return {
    dumpId: Number(match[1]),
    description,
    schema: schema === null ? null : unquoteIdentifier(schema),
    name: unquoteIdentifier(nameTokens.join(" ")),
    owner,
  };
}

function isAllowed(entry: TocEntry, allowList: readonly string[]): boolean {
  if (entry.description !== "TABLE DATA") return false;
  return allowList.some((allowed) => {
    const unquoted = unquoteIdentifier(allowed);
    if (unquoted === entry.name) return true;
    return entry.schema !== null && unquoted === `${entry.schema}.${entry.name}`;
  });
}

export interface TocFilterResult {
  toc: string;
  restored: TocEntry[];
  excluded: TocEntry[];
}

/** Comments out the data of every table outside the allow-list (and large objects). */
export function filterTocDetailed(tocText: string, allowList: readonly string[]): TocFilterResult {
  const restored: TocEntry[] = [];
  const excluded: TocEntry[] = [];
  const lines = tocText.split(/\r?\n/).map((line) => {
    if (line.trimStart().startsWith(";")) return line;
    const entry = parseTocDataEntry(line);
    if (entry === null) return line;
    if (isAllowed(entry, allowList)) {
      restored.push(entry);
      return line;
    }
    excluded.push(entry);
    return `;${line}`;
  });
  return { toc: lines.join("\n"), restored, excluded };
}

export function filterToc(tocText: string, allowList: readonly string[]): string {
  return filterTocDetailed(tocText, allowList).toc;
}
