import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  defaultSnapshotPath,
  legacySnapshotSchema,
  loadSnapshot,
  parseSnapshot,
  serializeSnapshot,
} from "../../src/snapshot";
import { sampleSnapshot } from "./fixtures";

function issues(data: unknown): string[] {
  const result = legacySnapshotSchema.safeParse(data);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("legacySnapshotSchema", () => {
  it("accepts a consistent snapshot", () => {
    expect(issues(sampleSnapshot())).toEqual([]);
  });

  it("rejects unknown keys and wrong versions", () => {
    expect(issues({ ...sampleSnapshot(), extra: 1 })).not.toEqual([]);
    expect(issues({ ...sampleSnapshot(), version: 2 })).not.toEqual([]);
  });

  it("rejects dangling references", () => {
    const snapshot = sampleSnapshot();
    snapshot.contenus[0]!.themeLegacyId = 99;
    snapshot.questions[0]!.contenuLieLegacyId = 98;
    snapshot.boxes[0]!.contenu[0]!.produitLegacyId = 97;
    snapshot.boxes[0]!.themeLegacyId = 96;
    expect(issues(snapshot)).toEqual([
      "contenu 2: unknown theme",
      "question 3: unknown contenuLie",
      "box decouvre-ton-corps: unknown theme",
      "box decouvre-ton-corps: unknown produit",
    ]);
  });

  it("rejects duplicates", () => {
    const snapshot = sampleSnapshot();
    snapshot.questions[1]!.legacyId = 3;
    snapshot.boxes.push({ ...snapshot.boxes[0]!, ordre: 1 });
    expect(issues(snapshot)).toEqual(["duplicate question legacyId", "duplicate box slug"]);
  });

  it("enforces the shape of each question type", () => {
    const snapshot = sampleSnapshot();
    snapshot.questions[0]!.bonneReponse = null;
    snapshot.questions[1]!.reponses = [{ libelle: "A", correcte: false, neutre: false }];
    expect(issues(snapshot)).toHaveLength(2);
  });

  it("rejects non-http external links", () => {
    const snapshot = sampleSnapshot();
    snapshot.contenus[0]!.lienExterne = "javascript:alert(1)";
    expect(issues(snapshot)).not.toEqual([]);
  });
});

describe("serializeSnapshot / loadSnapshot", () => {
  it("round-trips through a 2-space JSON file ending with a newline", () => {
    const directory = mkdtempSync(join(tmpdir(), "snapshot-"));
    const path = join(directory, "snapshot.json");
    const text = serializeSnapshot(sampleSnapshot());
    expect(text.endsWith("}\n")).toBe(true);
    expect(text.split("\n")[1]).toBe('  "version": 1,');
    writeFileSync(path, text);
    expect(loadSnapshot(path)).toEqual(sampleSnapshot());
  });

  it("prints short primitive arrays inline and long ones one item per line", () => {
    const snapshot = sampleSnapshot();
    const text = serializeSnapshot(snapshot);
    expect(text).toContain('      "legacyIds": [6, 7],\n');
    expect(text).toContain('      "languesLivret": ["fr", "nenge"],\n');
    expect(text).toContain('"reponses": [],');
    snapshot.boxes[0]!.legacyIds = Array.from({ length: 40 }, (_, index) => index + 1);
    expect(serializeSnapshot(snapshot)).toContain('      "legacyIds": [\n        1,\n        2,\n');
  });

  it("keeps the committed snapshot in canonical form", () => {
    const path = defaultSnapshotPath();
    expect(readFileSync(path, "utf8")).toBe(serializeSnapshot(loadSnapshot(path)));
  });

  it("refuses an invalid snapshot", () => {
    expect(() => parseSnapshot({ version: 1 })).toThrow();
  });

  it("loads the committed snapshot by default", () => {
    expect(defaultSnapshotPath()).toMatch(/legacy-import[\\/]data[\\/]guyane\.snapshot\.json$/);
    const snapshot = loadSnapshot();
    expect(snapshot.version).toBe(1);
    expect(snapshot.themes.length).toBeGreaterThan(0);
  });
});
