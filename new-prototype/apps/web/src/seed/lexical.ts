import type { Contenu } from "@/payload-types";

export type RichText = Contenu["texte"];
type LexicalNode = RichText["root"]["children"][number];

export type Block =
  | { kind: "p"; text: string }
  | { kind: "h2" | "h3"; text: string }
  | { kind: "ul"; items: string[] };

const element = { direction: "ltr" as const, format: "" as const, indent: 0, version: 1 };

function textNode(text: string): LexicalNode {
  return { type: "text", text, detail: 0, format: 0, mode: "normal", style: "", version: 1 };
}

function inline(text: string): LexicalNode[] {
  return text.split("\n").flatMap((line, index) => {
    const nodes = line === "" ? [] : [textNode(line)];
    return index === 0 ? nodes : [{ type: "linebreak", version: 1 }, ...nodes];
  });
}

function blockNode(block: Block): LexicalNode {
  if (block.kind === "p") {
    return {
      type: "paragraph",
      ...element,
      textFormat: 0,
      textStyle: "",
      children: inline(block.text),
    };
  }
  if (block.kind === "ul") {
    return {
      type: "list",
      ...element,
      listType: "bullet",
      start: 1,
      tag: "ul",
      children: block.items.map((item, index) => ({
        type: "listitem",
        ...element,
        value: index + 1,
        children: inline(item),
      })),
    };
  }
  return { type: "heading", ...element, tag: block.kind, children: inline(block.text) };
}

export function richText(blocks: readonly Block[]): RichText {
  return { root: { type: "root", ...element, children: blocks.map(blockNode) } };
}

const BULLET = /^\s*•\s+/;

function linesToBlocks(lines: readonly string[]): Block[] {
  const blocks: Block[] = [];
  for (const line of lines) {
    const previous = blocks.at(-1);
    if (BULLET.test(line)) {
      const item = line.replace(BULLET, "");
      if (previous?.kind === "ul") previous.items.push(item);
      else blocks.push({ kind: "ul", items: [item] });
    } else if (previous?.kind === "p") {
      previous.text = `${previous.text}\n${line}`;
    } else {
      blocks.push({ kind: "p", text: line });
    }
  }
  return blocks;
}

/** Blank lines separate paragraphs, consecutive "• " lines form a bulleted list, other line breaks are kept. */
export function plainTextToRichText(text: string): RichText {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .map((chunk) =>
      chunk
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== ""),
    )
    .flatMap(linesToBlocks);
  return richText(blocks);
}
