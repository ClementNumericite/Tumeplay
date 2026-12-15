import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/** Renders to static markup and parses it with a tiny attribute-aware query helper. */
export function render(element: ReactElement): string {
  return renderToStaticMarkup(element);
}

/** Attributes of the first start tag matching `tag` and containing `marker` (e.g. `id="x"`). */
export function attributes(html: string, tag: string, marker = ""): Record<string, string> {
  const pattern = new RegExp(`<${tag}\\b([^>]*)>`, "g");
  for (const match of html.matchAll(pattern)) {
    const raw = match[1] ?? "";
    if (!raw.includes(marker)) continue;
    const attrs: Record<string, string> = {};
    for (const attr of raw.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) {
      const name = attr[1];
      if (name) attrs[name] = attr[2] ?? "";
    }
    return attrs;
  }
  throw new Error(`No <${tag}> containing ${marker} in ${html}`);
}

export function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/[ \t\n]+/g, " ")
    .trim();
}
