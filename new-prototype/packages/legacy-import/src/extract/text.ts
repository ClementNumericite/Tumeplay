const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  shy: "",
  zwnj: "",
  zwj: "",
  laquo: "«",
  raquo: "»",
  lsaquo: "‹",
  rsaquo: "›",
  lsquo: "‘",
  rsquo: "’",
  sbquo: "‚",
  ldquo: "“",
  rdquo: "”",
  bdquo: "„",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  middot: "·",
  bull: "•",
  deg: "°",
  euro: "€",
  copy: "©",
  reg: "®",
  trade: "™",
  times: "×",
  divide: "÷",
  plusmn: "±",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  sup2: "²",
  sup3: "³",
  iexcl: "¡",
  iquest: "¿",
  sect: "§",
  para: "¶",
  agrave: "à",
  aacute: "á",
  acirc: "â",
  atilde: "ã",
  auml: "ä",
  aring: "å",
  aelig: "æ",
  ccedil: "ç",
  egrave: "è",
  eacute: "é",
  ecirc: "ê",
  euml: "ë",
  igrave: "ì",
  iacute: "í",
  icirc: "î",
  iuml: "ï",
  ntilde: "ñ",
  ograve: "ò",
  oacute: "ó",
  ocirc: "ô",
  otilde: "õ",
  ouml: "ö",
  oslash: "ø",
  oelig: "œ",
  ugrave: "ù",
  uacute: "ú",
  ucirc: "û",
  uuml: "ü",
  yacute: "ý",
  yuml: "ÿ",
  szlig: "ß",
  Agrave: "À",
  Aacute: "Á",
  Acirc: "Â",
  Atilde: "Ã",
  Auml: "Ä",
  Aring: "Å",
  AElig: "Æ",
  Ccedil: "Ç",
  Egrave: "È",
  Eacute: "É",
  Ecirc: "Ê",
  Euml: "Ë",
  Igrave: "Ì",
  Iacute: "Í",
  Icirc: "Î",
  Iuml: "Ï",
  Ntilde: "Ñ",
  Ograve: "Ò",
  Oacute: "Ó",
  Ocirc: "Ô",
  Otilde: "Õ",
  Ouml: "Ö",
  Oslash: "Ø",
  OElig: "Œ",
  Ugrave: "Ù",
  Uacute: "Ú",
  Ucirc: "Û",
  Uuml: "Ü",
  Yacute: "Ý",
  Yuml: "Ÿ",
};

export function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});/g,
    (match, body: string) => {
      if (body.startsWith("#")) {
        const hex = body[1] === "x" || body[1] === "X";
        const codePoint = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
        const valid =
          codePoint > 0 && codePoint <= 0x10ffff && (codePoint < 0xd800 || codePoint > 0xdfff);
        if (!valid) return match;
        return codePoint === 0xa0 ? " " : String.fromCodePoint(codePoint);
      }
      return NAMED_ENTITIES[body] ?? match;
    },
  );
}

export function normalizeTitle(text: string | null | undefined): string {
  return decodeHtmlEntities(text ?? "")
    .replace(/[\s ]+/g, " ")
    .trim();
}

const PLACEHOLDER = "\ue000";
const HTML_TAG_PATTERN = new RegExp(
  `</?(?:${[
    "a",
    "abbr",
    "b",
    "big",
    "blockquote",
    "br",
    "center",
    "cite",
    "code",
    "dd",
    "del",
    "div",
    "dl",
    "dt",
    "em",
    "font",
    "h[1-6]",
    "hr",
    "i",
    "img",
    "ins",
    "kbd",
    "li",
    "mark",
    "ol",
    "p",
    "pre",
    "q",
    "s",
    "small",
    "span",
    "strike",
    "strong",
    "sub",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
  ].join("|")})(?=[\\s/>])[^<>]*>`,
  "gi",
);
const URL_PATTERN = /https?:\/\/[^\s<>()"'\ue000]+[^\s<>()"'.,;:!?\ue000]/g;

function formatLink(label: string, url: string): string {
  const cleanLabel = label.replace(/[\s ]+/g, " ").trim();
  const cleanUrl = url.trim();
  if (cleanLabel === "" || cleanLabel === cleanUrl) return cleanUrl;
  return `${cleanLabel} (${cleanUrl})`;
}

function stripEmphasis(text: string): string {
  let result = text;
  for (let pass = 0; pass < 3; pass += 1) {
    const before = result;
    result = result
      .replace(/(\*\*|__)(?=\S)([^\n]*?\S)\1/g, "$2")
      .replace(/(?<![*\p{L}\p{N}])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![*\p{L}\p{N}])/gu, "$1")
      .replace(/(?<![_\p{L}\p{N}])_(?=[^\s_])([^_\n]*?[^\s_])_(?![_\p{L}\p{N}])/gu, "$1")
      .replace(/~~(?=\S)([^\n]*?\S)~~/g, "$1");
    if (result === before) break;
  }
  return result;
}

function normalizeMarkdownLine(rawLine: string): string {
  let line = rawLine.replace(/^[ \t]{0,3}(?:>[ \t]?)+/, "");
  if (/^[ \t]{0,3}#{1,6}(?:[ \t]|$)/.test(line)) {
    line = line.replace(/^[ \t]{0,3}#{1,6}[ \t]*/, "").replace(/[ \t]+#+[ \t]*$/, "");
  }
  if (/^[ \t]*(?:[-*_][ \t]*){3,}$/.test(line)) return "";
  return line.replace(/^([ \t]*)[-*+][ \t]+(?=\S)/, "$1• ");
}

/**
 * Converts legacy Markdown/HTML to plain text: a blank line separates paragraphs, a single newline
 * is a line break.
 */
export function normalizeRichText(input: string | null | undefined): string {
  if (input === null || input === undefined) return "";
  const protectedParts: string[] = [];
  const protect = (value: string) => {
    protectedParts.push(value);
    return `${PLACEHOLDER}${protectedParts.length - 1}${PLACEHOLDER}`;
  };

  let text = input
    .replaceAll(String.fromCharCode(0), "")
    .replaceAll(PLACEHOLDER, "")
    .replace(/\r\n?/g, "\n");
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  text = text.replace(
    /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi,
    (_match, double?: string, single?: string, bare?: string, inner = "") => {
      const url = decodeHtmlEntities(double ?? single ?? bare ?? "");
      const label = stripEmphasis(decodeHtmlEntities(inner.replace(/<[^>]*>/g, "")));
      return protect(formatLink(label, url));
    },
  );
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<\/li\s*>[ \t]*\n?/gi, "\n");
  text = text.replace(/<\/(p|div|h[1-6]|tr|ul|ol|blockquote)\s*>/gi, "\n");
  text = text.replace(/<(p|div)\b[^>]*>/gi, "\n");
  text = text.replace(/<li\b[^>]*>/gi, "• ");
  text = text.replace(HTML_TAG_PATTERN, "");
  text = decodeHtmlEntities(text);

  text = text.replace(
    /!?\[([^\]\n]*)\]\(\s*<?((?:[^()\s<>]|\([^()\s<>]*\))+)>?(?:\s+"[^"\n]*")?\s*\)/g,
    (_m, label: string, url: string) => protect(formatLink(stripEmphasis(label), url)),
  );
  text = text.replace(/<(https?:\/\/[^\s<>]+)>/g, (_m, url: string) => protect(url));
  text = text.replace(URL_PATTERN, (url) => protect(url));

  text = text.split("\n").map(normalizeMarkdownLine).join("\n");
  text = stripEmphasis(text);

  for (let depth = 0; depth < 3 && text.includes(PLACEHOLDER); depth += 1) {
    text = text.replace(
      /\ue000(\d+)\ue000/g,
      (_m, index: string) => protectedParts[Number(index)] ?? "",
    );
  }
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t ​]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
