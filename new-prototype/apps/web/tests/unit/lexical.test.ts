import { describe, expect, it } from "vitest";
import { plainTextToRichText } from "@/seed/lexical";

type Node = { type: string; text?: string; tag?: string; listType?: string; children?: Node[] };

function shape(text: string): unknown[] {
  const simplify = (node: Node): unknown => {
    if (node.type === "text") return node.text;
    if (node.type === "linebreak") return "<br>";
    const children = (node.children ?? []).map(simplify);
    if (node.type === "list") return { [`${node.tag}`]: children };
    if (node.type === "listitem") return children.join("");
    return { [node.type === "paragraph" ? "p" : `${node.tag}`]: children };
  };
  return (plainTextToRichText(text).root.children as Node[]).map(simplify);
}

describe("plainTextToRichText", () => {
  it("keeps a single line as one paragraph", () => {
    expect(shape("Une seule phrase.")).toEqual([{ p: ["Une seule phrase."] }]);
  });

  it("keeps a single line break inside the paragraph", () => {
    expect(shape("Première ligne.\nDeuxième ligne.")).toEqual([
      { p: ["Première ligne.", "<br>", "Deuxième ligne."] },
    ]);
  });

  it("starts a new paragraph after a blank line, including one made of spaces", () => {
    expect(shape("Un.\n\nDeux.\n  \nTrois.")).toEqual([
      { p: ["Un."] },
      { p: ["Deux."] },
      { p: ["Trois."] },
    ]);
  });

  it("turns consecutive bullet lines into one bulleted list between paragraphs", () => {
    expect(
      shape("Il existe deux méthodes :\n• la première ;\n• la seconde.\nAvant tout,\nparles-en."),
    ).toEqual([
      { p: ["Il existe deux méthodes :"] },
      { ul: ["la première ;", "la seconde."] },
      { p: ["Avant tout,", "<br>", "parles-en."] },
    ]);
  });

  it("starts a new list after a blank line", () => {
    expect(shape("• a\n• b\n\n• c")).toEqual([{ ul: ["a", "b"] }, { ul: ["c"] }]);
  });

  it("does not take a bullet character inside a sentence for a list item", () => {
    expect(shape("Note • importante")).toEqual([{ p: ["Note • importante"] }]);
    expect(shape("•sans espace")).toEqual([{ p: ["•sans espace"] }]);
  });

  it("normalises Windows line endings and trims lines", () => {
    expect(shape("  Un  \r\n• deux \r\n\r\nTrois")).toEqual([
      { p: ["Un"] },
      { ul: ["deux"] },
      { p: ["Trois"] },
    ]);
  });

  it("returns an empty document for blank text", () => {
    expect(shape(" \n \n")).toEqual([]);
  });

  it("builds valid Lexical list nodes", () => {
    const [list] = plainTextToRichText("• a\n• b").root.children as unknown as {
      type: string;
      listType: string;
      tag: string;
      children: { type: string; value: number }[];
    }[];
    expect(list).toMatchObject({ type: "list", listType: "bullet", tag: "ul" });
    expect(list?.children.map((item) => [item.type, item.value])).toEqual([
      ["listitem", 1],
      ["listitem", 2],
    ]);
  });
});
