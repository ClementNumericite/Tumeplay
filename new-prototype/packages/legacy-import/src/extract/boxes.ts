import type { MediaRef, SnapshotBox } from "../snapshot";
import { comparisonKey, slugify } from "./slugify";
import { normalizeRichText, normalizeTitle } from "./text";

export type Langue = "fr" | "nenge";

export interface LegacyBoxItem {
  produitLegacyId: number;
  quantite: number;
}

export interface LegacyBox {
  legacyId: number;
  title: string;
  description: string | null;
  number: number | null;
  image: MediaRef | null;
  items: readonly LegacyBoxItem[];
}

export interface ThemeKey {
  legacyId: number;
  titre: string;
}

export interface ParsedBoxTitle {
  famille: string;
  langue: Langue | null;
}

const BOX_TITLE_PATTERN = /^la box\s*:\s*(.+?)\s*\(\s*version\s+(fran[cç]aise|nenge|nengee)\s*\)$/iu;

export function parseBoxTitle(title: string): ParsedBoxTitle {
  const clean = normalizeTitle(title);
  const match = BOX_TITLE_PATTERN.exec(clean);
  if (match === null) return { famille: clean, langue: null };
  const langue: Langue = /^fran/i.test(match[2] ?? "") ? "fr" : "nenge";
  return { famille: normalizeTitle(match[1]), langue };
}

const LANGUE_ORDER: Record<Langue, number> = { fr: 0, nenge: 1 };

function compareBoxes(a: LegacyBox & ParsedBoxTitle, b: LegacyBox & ParsedBoxTitle): number {
  const langueA = a.langue === null ? 2 : LANGUE_ORDER[a.langue];
  const langueB = b.langue === null ? 2 : LANGUE_ORDER[b.langue];
  return langueA - langueB || a.legacyId - b.legacyId;
}

function aggregateItems(items: readonly LegacyBoxItem[]): LegacyBoxItem[] {
  const byProduit = new Map<number, number>();
  for (const item of items) {
    byProduit.set(item.produitLegacyId, (byProduit.get(item.produitLegacyId) ?? 0) + item.quantite);
  }
  return [...byProduit].map(([produitLegacyId, quantite]) => ({ produitLegacyId, quantite }));
}

export function mergeBoxItems(
  versions: readonly { langue: Langue | null; items: readonly LegacyBoxItem[] }[],
): SnapshotBox["contenu"] {
  const pairs = new Map<string, { item: LegacyBoxItem; langues: Set<Langue | null> }>();
  for (const version of versions) {
    for (const item of aggregateItems(version.items)) {
      const key = `${item.produitLegacyId}:${item.quantite}`;
      const entry = pairs.get(key) ?? { item, langues: new Set<Langue | null>() };
      entry.langues.add(version.langue);
      pairs.set(key, entry);
    }
  }
  const allLangues = new Set(versions.map((version) => version.langue));
  return [...pairs.values()].map(({ item, langues }) => {
    const onlyLangue = langues.size === 1 ? [...langues][0] : null;
    const everywhere = langues.size === allLangues.size;
    return {
      produitLegacyId: item.produitLegacyId,
      quantite: item.quantite,
      langue: everywhere || onlyLangue === undefined ? null : onlyLangue,
    };
  });
}

/** Merges the per-language versions of each thematic box; `ordre` starts at 0. */
export function mergeThematicBoxes(
  boxes: readonly LegacyBox[],
  themes: readonly ThemeKey[],
): SnapshotBox[] {
  const families = new Map<string, (LegacyBox & ParsedBoxTitle)[]>();
  for (const box of boxes) {
    const parsed = parseBoxTitle(box.title);
    const key = parsed.langue === null ? `#${box.legacyId}` : comparisonKey(parsed.famille);
    const family = families.get(key) ?? [];
    family.push({ ...box, ...parsed });
    families.set(key, family);
  }

  const merged = [...families.values()].map((members) => {
    const sorted = [...members].sort(compareBoxes);
    const first = sorted[0] as LegacyBox & ParsedBoxTitle;
    const langues = [
      ...new Set(sorted.flatMap((box) => (box.langue === null ? [] : [box.langue]))),
    ].sort((a, b) => LANGUE_ORDER[a] - LANGUE_ORDER[b]);
    const familleKey = comparisonKey(first.famille);
    const theme = themes.find((candidate) => comparisonKey(candidate.titre) === familleKey);
    const description =
      sorted.map((box) => normalizeRichText(box.description)).find((text) => text !== "") ?? null;
    const numbers = sorted.flatMap((box) => (box.number === null ? [] : [box.number]));
    const box: SnapshotBox = {
      legacyIds: sorted.map((member) => member.legacyId).sort((a, b) => a - b),
      titre: first.famille,
      slug: slugify(first.famille),
      description,
      type: "thematique",
      themeLegacyId: theme?.legacyId ?? null,
      languesLivret: langues,
      nbProduitsAuChoix: null,
      maxParProduit: null,
      contenu: mergeBoxItems(sorted),
      image: sorted.find((member) => member.image !== null)?.image ?? null,
      ordre: 0,
    };
    return { box, rank: numbers.length > 0 ? Math.min(...numbers) : Number.MAX_SAFE_INTEGER };
  });

  return merged
    .sort(
      (a, b) =>
        a.rank - b.rank || (a.box.legacyIds[0] as number) - (b.box.legacyIds[0] as number),
    )
    .map(({ box }, index, all) => {
      const taken = all.slice(0, index).some((other) => other.box.slug === box.slug);
      const slug = taken || box.slug === "" ? `${box.slug || "box"}-${box.legacyIds[0]}` : box.slug;
      return { ...box, slug, ordre: index };
    });
}

export interface LegacyCustomBox {
  legacyId: number;
  title: string;
  description: string | null;
  image: MediaRef | null;
}

export const SUR_MESURE_SLUG = "sur-mesure";

export function buildSurMesureBox(boxes: readonly LegacyCustomBox[], ordre: number): SnapshotBox {
  const sorted = [...boxes].sort((a, b) => a.legacyId - b.legacyId);
  const first = sorted[0];
  if (first === undefined) throw new Error("No published sur-mesure box");
  return {
    legacyIds: sorted.map((box) => box.legacyId),
    titre: normalizeTitle(first.title) || "Box sur mesure",
    slug: SUR_MESURE_SLUG,
    description: normalizeRichText(first.description) || null,
    type: "sur_mesure",
    themeLegacyId: null,
    languesLivret: [],
    nbProduitsAuChoix: 4,
    maxParProduit: 2,
    contenu: [],
    image: sorted.find((box) => box.image !== null)?.image ?? null,
    ordre,
  };
}
