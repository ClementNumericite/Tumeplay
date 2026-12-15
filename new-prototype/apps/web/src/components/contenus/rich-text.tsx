import { RichText as LexicalRichText } from "@payloadcms/richtext-lexical/react";
import { cx, typo } from "@repo/ui";
import type { RichText } from "@/server/contenus";

type Node = { type?: unknown; text?: unknown; tag?: unknown; children?: unknown };

function mapNodes(nodes: unknown, headingOffset: number): unknown {
  if (!Array.isArray(nodes)) return nodes;
  return nodes.map((raw: Node) => {
    const node: Node = { ...raw };
    if (node.type === "text" && typeof node.text === "string") node.text = typo(node.text);
    if (node.type === "heading" && typeof node.tag === "string" && headingOffset > 0) {
      const level = Math.min(6, Number(node.tag.slice(1)) + headingOffset);
      node.tag = `h${level}`;
    }
    if (node.children) node.children = mapNodes(node.children, headingOffset);
    return node;
  });
}

/** CMS rich text with French typography; `headingOffset` pushes its headings below the page's own. */
export function prepareRichText(data: RichText, headingOffset = 0): RichText {
  return {
    ...data,
    root: {
      ...data.root,
      children: mapNodes(data.root.children, headingOffset) as RichText["root"]["children"],
    },
  };
}

export function plainTextLength(data: RichText): number {
  let length = 0;
  const walk = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes as Node[]) {
      if (typeof node.text === "string") length += node.text.length;
      walk(node.children);
    }
  };
  walk(data.root.children);
  return length;
}

export function blockCount(data: RichText): number {
  return data.root.children.length;
}

export interface RichTextContentProps {
  data: RichText;
  headingOffset?: number;
  className?: string;
  id?: string;
}

export function RichTextContent({ data, headingOffset = 0, className }: RichTextContentProps) {
  return (
    <LexicalRichText
      className={cx("tmp-rich-text", className)}
      data={prepareRichText(data, headingOffset)}
    />
  );
}
