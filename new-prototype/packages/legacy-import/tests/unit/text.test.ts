import { describe, expect, it } from "vitest";
import { decodeHtmlEntities, normalizeRichText, normalizeTitle } from "../../src/extract/text";

describe("decodeHtmlEntities", () => {
  it("decodes named, decimal and hexadecimal entities", () => {
    expect(decodeHtmlEntities("&eacute;t&eacute; &amp; &#233;&#xE9;&#X41; &rsquo;")).toBe(
      "été & ééA ’",
    );
  });

  it("turns no-break spaces into plain spaces", () => {
    expect(decodeHtmlEntities("a&nbsp;b&#160;c&#xa0;d")).toBe("a b c d");
  });

  it("leaves unknown or invalid entities untouched", () => {
    expect(decodeHtmlEntities("&unknown; &#0; &#xD800; &#99999999; & ; &amp")).toBe(
      "&unknown; &#0; &#xD800; &#99999999; & ; &amp",
    );
  });

  it("decodes only once", () => {
    expect(decodeHtmlEntities("&amp;lt;")).toBe("&lt;");
  });
});

describe("normalizeTitle", () => {
  it("trims and collapses whitespace including newlines and no-break spaces", () => {
    expect(normalizeTitle("  Tous  différents \n\t ")).toBe("Tous différents");
  });

  it("handles null and undefined", () => {
    expect(normalizeTitle(null)).toBe("");
    expect(normalizeTitle(undefined)).toBe("");
  });
});

describe("normalizeRichText", () => {
  it("returns an empty string for empty inputs", () => {
    expect(normalizeRichText(null)).toBe("");
    expect(normalizeRichText(undefined)).toBe("");
    expect(normalizeRichText(" \r\n \n\t")).toBe("");
  });

  it("converts CRLF and lone CR to LF", () => {
    expect(normalizeRichText("a\r\nb\rc")).toBe("a\nb\nc");
  });

  it("keeps single line breaks and paragraph breaks, collapses 3+ newlines", () => {
    expect(normalizeRichText("a\nb\n\nc\n\n\n\n\nd")).toBe("a\nb\n\nc\n\nd");
  });

  it("removes trailing spaces on every line and trims the text", () => {
    expect(normalizeRichText("  \n a  \t\nb  \n\n  ")).toBe("a\nb");
  });

  it("converts HTML line and block breaks to newlines", () => {
    expect(normalizeRichText("a<br>b<BR/>c<br />d<p>e</p><div>f</div>g")).toBe(
      "a\nb\nc\nd\ne\n\nf\ng",
    );
  });

  it("separates consecutive HTML paragraphs with a blank line", () => {
    expect(normalizeRichText("<p>un</p>\n<p>deux</p>")).toBe("un\n\ndeux");
  });

  it("turns list items into bullets", () => {
    expect(normalizeRichText("<ul><li>un</li><li class='x'>deux</li></ul>")).toBe("• un\n• deux");
  });

  it("turns Markdown list markers into bullets", () => {
    expect(normalizeRichText("Liste :\n- un\n* deux\n+ trois\n-pas une liste")).toBe(
      "Liste :\n• un\n• deux\n• trois\n-pas une liste",
    );
  });

  it("strips other tags but keeps their text", () => {
    expect(normalizeRichText('<strong>Non c\'est non !</strong> <span style="x">Il</span>')).toBe(
      "Non c'est non ! Il",
    );
  });

  it("drops scripts, styles and comments with their content", () => {
    expect(normalizeRichText("a<script>alert(1)</script><style>p{}</style><!-- note -->b")).toBe(
      "ab",
    );
  });

  it("decodes entities after stripping tags so escaped markup stays text", () => {
    expect(normalizeRichText("&lt;b&gt;gras&lt;/b&gt; &amp; co")).toBe("<b>gras</b> & co");
  });

  it("does not treat comparisons or hearts as tags", () => {
    expect(normalizeRichText("a < b et je t'aime <3")).toBe("a < b et je t'aime <3");
  });

  it("formats HTML links as text (url)", () => {
    expect(
      normalizeRichText(
        'Va sur <a href="https://www.onsexprime.fr/x_y" target="_blank">ce site</a>.',
      ),
    ).toBe("Va sur ce site (https://www.onsexprime.fr/x_y).");
    expect(normalizeRichText("<a href='http://a.fr'><b>A</b> &amp; B</a>")).toBe(
      "A & B (http://a.fr)",
    );
    expect(normalizeRichText("<a href=https://a.fr>https://a.fr</a>")).toBe("https://a.fr");
    expect(normalizeRichText('<a href="https://a.fr"></a>')).toBe("https://a.fr");
  });

  it("formats Markdown links as text (url)", () => {
    expect(normalizeRichText('Voir [le **site**](https://a.fr/a_b_c "titre") !')).toBe(
      "Voir le site (https://a.fr/a_b_c) !",
    );
    expect(normalizeRichText("[https://a.fr](https://a.fr)")).toBe("https://a.fr");
    expect(normalizeRichText("![image](https://a.fr/i.png)")).toBe("image (https://a.fr/i.png)");
  });

  it("removes emphasis markers without touching URLs or snake_case", () => {
    expect(normalizeRichText("**gras** __gras__ *ital* _ital_ ~~barré~~ ***les deux***")).toBe(
      "gras gras ital ital barré les deux",
    );
    expect(normalizeRichText("https://a.fr/_x_/*y* et mon_nom_de_variable")).toBe(
      "https://a.fr/_x_/*y* et mon_nom_de_variable",
    );
    expect(normalizeRichText("2 * 3 * 4 et IST*")).toBe("2 * 3 * 4 et IST*");
  });

  it("removes heading hashes and blockquote markers", () => {
    expect(normalizeRichText("# Titre\n## Sous-titre ##\n> citation\n>> double\n#hashtag")).toBe(
      "Titre\nSous-titre\ncitation\ndouble\n#hashtag",
    );
  });

  it("removes horizontal rules", () => {
    expect(normalizeRichText("a\n\n---\n\nb")).toBe("a\n\nb");
  });

  it("removes NUL characters", () => {
    expect(normalizeRichText("a\u0000b")).toBe("ab");
  });

  it("is idempotent on already plain text", () => {
    const plain = "Première ligne\nDeuxième ligne\n\n• point (https://a.fr)";
    expect(normalizeRichText(plain)).toBe(plain);
    expect(normalizeRichText(normalizeRichText(plain))).toBe(plain);
  });

  it("handles the legacy mixed Markdown/HTML shape", () => {
    const legacy =
      "Si tu es victime :\r\n- <strong>A Saint Laurent</strong> : Aides ;\r\n- <strong>A Cayenne</strong> : Le Refuge.\r\n";
    expect(normalizeRichText(legacy)).toBe(
      "Si tu es victime :\n• A Saint Laurent : Aides ;\n• A Cayenne : Le Refuge.",
    );
  });

  it("keeps angle-bracketed words that are not HTML tags", () => {
    expect(normalizeRichText("Écris à <ton prénom> ou <Prénom.Nom>")).toBe(
      "Écris à <ton prénom> ou <Prénom.Nom>",
    );
  });

  it("does not leave blank lines between HTML list items written on separate lines", () => {
    expect(normalizeRichText("<ul>\n<li>un</li>\n<li>deux</li>\n</ul>\nSuite")).toBe(
      "• un\n• deux\n\nSuite",
    );
  });

  it("keeps parentheses inside Markdown link targets", () => {
    expect(
      normalizeRichText("Voir [Wikipédia](https://fr.wikipedia.org/wiki/Clitoris_(anatomie))."),
    ).toBe("Voir Wikipédia (https://fr.wikipedia.org/wiki/Clitoris_(anatomie)).");
  });

  it("keeps every word of a long text", () => {
    const long = "Un mot très long. ".repeat(20_000);
    expect(normalizeRichText(long)).toBe(long.trim());
  });
});
