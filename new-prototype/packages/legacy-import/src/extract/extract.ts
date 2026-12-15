import type {
  LegacySnapshot,
  MediaRef,
  SnapshotContenu,
  SnapshotProduit,
  SnapshotQuestion,
  SnapshotTheme,
} from "../snapshot";
import { parseSnapshot } from "../snapshot";
import { quoteIdent } from "../sql";
import { buildSurMesureBox, mergeThematicBoxes, type LegacyBox, type LegacyBoxItem } from "./boxes";
import { lintTexts, type LintableText, type PrivacyFinding } from "./privacy-lint";
import { mapQuestionAnswers } from "./questions";
import { comparisonKey, slugify } from "./slugify";
import { normalizeRichText, normalizeTitle } from "./text";

export interface Queryable {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface ExtractOptions {
  zone?: string;
}

export type ReportEntity = "theme" | "contenu" | "question" | "produit" | "box" | "box-item";

export interface ReportEntry {
  entity: ReportEntity;
  legacyId: number;
  message: string;
}

export interface ExtractionReport {
  zone: string;
  counts: {
    themes: number;
    contenus: number;
    questions: number;
    produits: number;
    boxes: number;
    media: number;
  };
  skipped: ReportEntry[];
  warnings: ReportEntry[];
  privacy: PrivacyFinding[];
}

export const REQUIRED_TABLES = [
  "environnements",
  "themes",
  "contents",
  "questions",
  "questions_components",
  "responses",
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

const HOME_ORDER = ["Découvre ton corps", "Explore ta sexualité", "Les premières fois"].map(
  comparisonKey,
);
const LAST_THEME = comparisonKey("SOS à qui t'adresser");

async function rows<T>(db: Queryable, text: string, values: unknown[] = []): Promise<T[]> {
  return (await db.query(text, values)).rows as T[];
}

async function assertTablesHaveRows(db: Queryable): Promise<void> {
  const empty: string[] = [];
  for (const table of REQUIRED_TABLES) {
    let present: { present: boolean }[];
    try {
      present = await rows(db, `select exists (select 1 from ${quoteIdent(table)}) as present`);
    } catch (error) {
      throw new Error(`Required legacy table ${table} is missing or unreadable: ${String(error)}`, {
        cause: error,
      });
    }
    if (present[0]?.present !== true) empty.push(table);
  }
  if (empty.length > 0) {
    throw new Error(
      `Required legacy table(s) without any row (truncated or partial backup?): ${empty.join(", ")}`,
    );
  }
}

function isHttpUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export function themeRank(titre: string): number {
  const key = comparisonKey(titre);
  if (key === LAST_THEME) return Number.MAX_SAFE_INTEGER;
  const index = HOME_ORDER.indexOf(key);
  return index === -1 ? HOME_ORDER.length : index;
}

interface MediaRow {
  related_type: string;
  related_id: number;
  field: string;
  id: number;
  name: string | null;
  alternativeText: string | null;
  mime: string | null;
  width: number | null;
  height: number | null;
  url: string | null;
}

type MediaIndex = Map<string, MediaRef>;

export function normalizeMime(mime: string | null): string | null {
  const clean = (mime ?? "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim()
    .toLowerCase();
  return /^[a-z]+\/[a-z0-9][a-z0-9.+-]*$/.test(clean) ? clean : null;
}

async function loadMedia(db: Queryable): Promise<MediaIndex> {
  const mediaRows = await rows<MediaRow>(
    db,
    `select m.${quoteIdent("related_type")}, m.${quoteIdent("related_id")}, m.${quoteIdent("field")},
            f.${quoteIdent("id")}, f.${quoteIdent("name")}, f.${quoteIdent("alternativeText")},
            f.${quoteIdent("mime")}, f.${quoteIdent("width")}, f.${quoteIdent("height")}, f.${quoteIdent("url")}
       from ${quoteIdent("upload_file_morph")} m
       join ${quoteIdent("upload_file")} f on f.${quoteIdent("id")} = m.${quoteIdent("upload_file_id")}
      where m.${quoteIdent("related_type")} = any($1::text[])
      order by m.${quoteIdent("related_type")}, m.${quoteIdent("related_id")}, m.${quoteIdent("field")},
               m.${quoteIdent("order")} nulls last, m.${quoteIdent("id")}`,
    [["themes", "contents", "questions", "produits", "box", "box-dynamic"]],
  );
  const index: MediaIndex = new Map();
  for (const row of mediaRows) {
    const key = `${row.related_type}:${row.related_id}:${row.field}`;
    if (index.has(key) || row.url === null || row.url.trim() === "") continue;
    const alt = normalizeTitle(row.alternativeText);
    index.set(key, {
      legacyId: row.id,
      url: row.url.trim(),
      nom: normalizeTitle(row.name),
      alt: alt === "" ? null : alt,
      mime: normalizeMime(row.mime),
      largeur: row.width,
      hauteur: row.height,
    });
  }
  return index;
}

function media(index: MediaIndex, type: string, id: number, field: string): MediaRef | null {
  return index.get(`${type}:${id}:${field}`) ?? null;
}

/** Maps contents of other zones or drafts to the unique kept contenu with the same theme and title. */
async function resolveRelatedContents(
  db: Queryable,
  ids: readonly number[],
  contenus: readonly SnapshotContenu[],
  themes: readonly SnapshotTheme[],
): Promise<Map<number, number>> {
  const resolved = new Map<number, number>();
  if (ids.length === 0) return resolved;
  const themeTitles = new Map(themes.map((theme) => [theme.legacyId, theme.titre]));
  const keptByKey = new Map<string, number[]>();
  for (const contenu of contenus) {
    const key = `${comparisonKey(themeTitles.get(contenu.themeLegacyId) ?? "")}|${comparisonKey(contenu.titre)}`;
    keptByKey.set(key, [...(keptByKey.get(key) ?? []), contenu.legacyId]);
  }
  const related = await rows<{ id: number; title: string | null; theme_title: string | null }>(
    db,
    `select c.${quoteIdent("id")}, c.${quoteIdent("title")}, t.${quoteIdent("title")} as theme_title
       from ${quoteIdent("contents")} c
       left join ${quoteIdent("themes")} t on t.${quoteIdent("id")} = c.${quoteIdent("theme")}
      where c.${quoteIdent("id")} = any($1::int[])`,
    [[...new Set(ids)]],
  );
  for (const row of related) {
    const key = `${comparisonKey(normalizeTitle(row.theme_title))}|${comparisonKey(normalizeTitle(row.title))}`;
    const matches = keptByKey.get(key) ?? [];
    if (matches.length === 1 && matches[0] !== undefined) resolved.set(row.id, matches[0]);
  }
  return resolved;
}

export async function extractSnapshot(
  db: Queryable,
  options: ExtractOptions = {},
): Promise<{ snapshot: LegacySnapshot; report: ExtractionReport }> {
  const zone = options.zone ?? "guyane";
  const skipped: ReportEntry[] = [];
  const warnings: ReportEntry[] = [];
  const skip = (entity: ReportEntity, legacyId: number, message: string) =>
    skipped.push({ entity, legacyId, message });
  const warn = (entity: ReportEntity, legacyId: number, message: string) =>
    warnings.push({ entity, legacyId, message });

  await assertTablesHaveRows(db);

  const zones = await rows<{ id: number }>(
    db,
    `select ${quoteIdent("id")} from ${quoteIdent("environnements")} where ${quoteIdent("slug")} = $1 order by ${quoteIdent("id")}`,
    [zone],
  );
  const zoneId = zones[0]?.id;
  if (zoneId === undefined) throw new Error(`Zone ${zone} not found in environnements`);

  const settings = await rows<{
    nb_points_wrong_answer: number | null;
    nb_points_neutral_answer: number | null;
    nb_points_right_answer: number | null;
  }>(
    db,
    `select ${quoteIdent("nb_points_wrong_answer")}, ${quoteIdent("nb_points_neutral_answer")}, ${quoteIdent("nb_points_right_answer")}
       from ${quoteIdent("settings")} order by ${quoteIdent("id")} limit 1`,
  );
  const setting = settings[0];
  if (
    setting === undefined ||
    setting.nb_points_right_answer === null ||
    setting.nb_points_wrong_answer === null ||
    setting.nb_points_neutral_answer === null
  ) {
    throw new Error("Table settings has no complete points row");
  }

  const mediaIndex = await loadMedia(db);

  const themeRows = await rows<{ id: number; title: string | null; display_quiz: boolean | null }>(
    db,
    `select ${quoteIdent("id")}, ${quoteIdent("title")}, ${quoteIdent("display_quiz")}
       from ${quoteIdent("themes")}
      where ${quoteIdent("environnement")} = $1 and ${quoteIdent("published_at")} is not null
      order by ${quoteIdent("id")}`,
    [zoneId],
  );
  const themes: SnapshotTheme[] = themeRows
    .flatMap((row) => {
      const titre = normalizeTitle(row.title);
      if (titre === "") {
        skip("theme", row.id, "empty title");
        return [];
      }
      return [
        {
          legacyId: row.id,
          titre,
          slug: slugify(titre) || `theme-${row.id}`,
          ordre: 0,
          quizActif: row.display_quiz === true,
          image: media(mediaIndex, "themes", row.id, "image"),
          audio: media(mediaIndex, "themes", row.id, "sound"),
        },
      ];
    })
    .sort((a, b) => themeRank(a.titre) - themeRank(b.titre) || a.legacyId - b.legacyId)
    .map((theme, index) => ({ ...theme, ordre: index }));
  if (themes.length === 0) throw new Error(`No published theme in zone ${zone}`);
  const themeIds = themes.map((theme) => theme.legacyId);

  const contentRows = await rows<{
    id: number;
    title: string | null;
    text: string | null;
    theme: number;
    external_link: string | null;
  }>(
    db,
    `select ${quoteIdent("id")}, ${quoteIdent("title")}, ${quoteIdent("text")}, ${quoteIdent("theme")}, ${quoteIdent("external_link")}
       from ${quoteIdent("contents")}
      where ${quoteIdent("theme")} = any($1::int[]) and ${quoteIdent("published_at")} is not null
      order by ${quoteIdent("theme")}, ${quoteIdent("id")}`,
    [themeIds],
  );
  const contenus: SnapshotContenu[] = [];
  const ordreByTheme = new Map<number, number>();
  for (const row of contentRows) {
    const titre = normalizeTitle(row.title);
    const texte = normalizeRichText(row.text);
    if (titre === "" || texte === "") {
      skip("contenu", row.id, titre === "" ? "empty title" : "empty text after normalisation");
      continue;
    }
    const link = (row.external_link ?? "").trim();
    let lienExterne: string | null = null;
    if (link !== "") {
      if (isHttpUrl(link)) lienExterne = link;
      else warn("contenu", row.id, `invalid external_link dropped: ${JSON.stringify(link)}`);
    }
    const ordre = ordreByTheme.get(row.theme) ?? 0;
    ordreByTheme.set(row.theme, ordre + 1);
    contenus.push({
      legacyId: row.id,
      themeLegacyId: row.theme,
      titre,
      texte,
      lienExterne,
      image: media(mediaIndex, "contents", row.id, "image"),
      audio: media(mediaIndex, "contents", row.id, "sound"),
      ordre,
    });
  }
  contenus.sort((a, b) => a.legacyId - b.legacyId);
  const contenuIds = new Set(contenus.map((contenu) => contenu.legacyId));

  const questionRows = await rows<{
    id: number;
    text_question: string | null;
    text_answer: string | null;
    theme: number;
    related_content: number | null;
  }>(
    db,
    `select ${quoteIdent("id")}, ${quoteIdent("text_question")}, ${quoteIdent("text_answer")}, ${quoteIdent("theme")}, ${quoteIdent("related_content")}
       from ${quoteIdent("questions")}
      where ${quoteIdent("theme")} = any($1::int[]) and ${quoteIdent("published_at")} is not null
      order by ${quoteIdent("id")}`,
    [themeIds],
  );
  const responseRows = await rows<{
    question_id: number;
    component_id: number;
    response_A: string | null;
    response_B: string | null;
    response_C: string | null;
    response_A_neutral: boolean | null;
    response_B_neutral: boolean | null;
    response_C_neutral: boolean | null;
    right_answer: string | null;
  }>(
    db,
    `select qc.${quoteIdent("question_id")}, qc.${quoteIdent("component_id")}, r.${quoteIdent("response_A")}, r.${quoteIdent("response_B")}, r.${quoteIdent("response_C")},
            r.${quoteIdent("response_A_neutral")}, r.${quoteIdent("response_B_neutral")}, r.${quoteIdent("response_C_neutral")},
            r.${quoteIdent("right_answer")}
       from ${quoteIdent("questions_components")} qc
       join ${quoteIdent("responses")} r on r.${quoteIdent("id")} = qc.${quoteIdent("component_id")}
      where qc.${quoteIdent("question_id")} = any($1::int[])
        and qc.${quoteIdent("field")} = $2 and qc.${quoteIdent("component_type")} = $3
      order by qc.${quoteIdent("question_id")}, qc.${quoteIdent("order")} nulls last, qc.${quoteIdent("id")}`,
    [questionRows.map((row) => row.id), "responses", "responses"],
  );
  const responsesByQuestion = new Map<number, typeof responseRows>();
  for (const row of responseRows) {
    const list = responsesByQuestion.get(row.question_id) ?? [];
    if (!list.some((other) => other.component_id === row.component_id)) list.push(row);
    responsesByQuestion.set(row.question_id, list);
  }
  const relatedContents = await resolveRelatedContents(
    db,
    questionRows.flatMap((row) =>
      row.related_content !== null && !contenuIds.has(row.related_content)
        ? [row.related_content]
        : [],
    ),
    contenus,
    themes,
  );
  const questions: SnapshotQuestion[] = [];
  for (const row of questionRows) {
    const enonce = normalizeRichText(row.text_question);
    if (enonce === "") {
      skip("question", row.id, "empty question text");
      continue;
    }
    const mapping = mapQuestionAnswers(
      (responsesByQuestion.get(row.id) ?? []).map((response) => ({
        responseA: response.response_A,
        responseB: response.response_B,
        responseC: response.response_C,
        neutralA: response.response_A_neutral,
        neutralB: response.response_B_neutral,
        neutralC: response.response_C_neutral,
        rightAnswer: response.right_answer,
      })),
    );
    if (!mapping.ok) {
      skip("question", row.id, mapping.reason);
      continue;
    }
    for (const message of mapping.warnings) warn("question", row.id, message);
    const explication = normalizeRichText(row.text_answer);
    if (explication === "") warn("question", row.id, "empty explanation");
    let contenuLieLegacyId: number | null = null;
    if (row.related_content !== null) {
      const remapped = relatedContents.get(row.related_content);
      if (contenuIds.has(row.related_content)) contenuLieLegacyId = row.related_content;
      else if (remapped !== undefined) {
        contenuLieLegacyId = remapped;
        warn(
          "question",
          row.id,
          `related content ${row.related_content} (other zone) remapped to ${remapped} by title`,
        );
      } else warn("question", row.id, `related content ${row.related_content} not in the snapshot`);
    }
    questions.push({
      legacyId: row.id,
      themeLegacyId: row.theme,
      enonce,
      type: mapping.type,
      bonneReponse: mapping.bonneReponse,
      reponses: mapping.reponses,
      explication,
      contenuLieLegacyId,
      image: media(mediaIndex, "questions", row.id, "image"),
      audioQuestion: media(mediaIndex, "questions", row.id, "sound_question"),
      audioReponse: media(mediaIndex, "questions", row.id, "sound_answer"),
    });
  }

  const boxRows = await rows<{
    id: number;
    title: string | null;
    description: string | null;
    number: number | null;
  }>(
    db,
    `select ${quoteIdent("id")}, ${quoteIdent("title")}, ${quoteIdent("description")}, ${quoteIdent("number")}
       from ${quoteIdent("box")}
      where ${quoteIdent("environnement")} = $1 and ${quoteIdent("published_at")} is not null
        and ${quoteIdent("available")} is true
      order by ${quoteIdent("id")}`,
    [zoneId],
  );
  const boxItemRows = await rows<{
    box_id: number;
    component_id: number;
    quantity: number | null;
    produit: number | null;
  }>(
    db,
    `select bc.${quoteIdent("box_id")}, bc.${quoteIdent("component_id")}, s.${quoteIdent("quantity")}, s.${quoteIdent("produit")}
       from ${quoteIdent("box_components")} bc
       join ${quoteIdent("components_stocks_box_produits")} s on s.${quoteIdent("id")} = bc.${quoteIdent("component_id")}
      where bc.${quoteIdent("box_id")} = any($1::int[])
        and bc.${quoteIdent("field")} = $2 and bc.${quoteIdent("component_type")} = $3
      order by bc.${quoteIdent("box_id")}, bc.${quoteIdent("order")} nulls last, bc.${quoteIdent("id")}`,
    [boxRows.map((row) => row.id), "products", "components_stocks_box_produits"],
  );
  const customBoxRows = await rows<{
    id: number;
    title: string | null;
    description: string | null;
  }>(
    db,
    `select ${quoteIdent("id")}, ${quoteIdent("title")}, ${quoteIdent("description")}
       from ${quoteIdent("box-dynamic")}
      where ${quoteIdent("published_at")} is not null
      order by ${quoteIdent("id")}`,
  );
  if (customBoxRows.length === 0) throw new Error("Table box-dynamic has no published row");
  const customItemRows = await rows<{ component_id: number; produit: number | null }>(
    db,
    `select c.${quoteIdent("component_id")}, s.${quoteIdent("produit")}
       from ${quoteIdent("box-dynamic_components")} c
       join ${quoteIdent("components_stocks_box_produit_sur_mesures")} s on s.${quoteIdent("id")} = c.${quoteIdent("component_id")}
      where c.${quoteIdent("box-dynamic_id")} = any($1::int[]) and c.${quoteIdent("component_type")} = $2
      order by c.${quoteIdent("box-dynamic_id")}, c.${quoteIdent("order")} nulls last, c.${quoteIdent("id")}`,
    [customBoxRows.map((row) => row.id), "components_stocks_box_produit_sur_mesures"],
  );

  const referencedIds = new Set<number>();
  for (const row of boxItemRows) if (row.produit !== null) referencedIds.add(row.produit);
  const customIds = new Set<number>();
  for (const row of customItemRows) if (row.produit !== null) customIds.add(row.produit);
  const produitRows = await rows<{ id: number; title: string | null; description: string | null }>(
    db,
    `select ${quoteIdent("id")}, ${quoteIdent("title")}, ${quoteIdent("description")}
       from ${quoteIdent("produits")} where ${quoteIdent("id")} = any($1::int[]) order by ${quoteIdent("id")}`,
    [[...new Set([...referencedIds, ...customIds])]],
  );
  const produits: SnapshotProduit[] = [];
  for (const row of produitRows) {
    const nom = normalizeTitle(row.title);
    if (nom === "") {
      skip("produit", row.id, "empty title");
      continue;
    }
    produits.push({
      legacyId: row.id,
      nom,
      description: normalizeRichText(row.description) || null,
      image: media(mediaIndex, "produits", row.id, "image"),
      disponibleSurMesure: customIds.has(row.id),
    });
  }
  const produitIds = new Set(produits.map((produit) => produit.legacyId));
  for (const row of customItemRows) {
    if (row.produit === null || !produitIds.has(row.produit)) {
      skip(
        "box-item",
        row.component_id,
        `sur-mesure item without a usable product (${row.produit})`,
      );
    }
  }

  const itemsByBox = new Map<number, LegacyBoxItem[]>();
  const seenBoxItems = new Set<string>();
  for (const row of boxItemRows) {
    const linkKey = `${row.box_id}:${row.component_id}`;
    if (seenBoxItems.has(linkKey)) continue;
    seenBoxItems.add(linkKey);
    if (row.produit === null || !produitIds.has(row.produit)) {
      skip("box-item", row.component_id, `box ${row.box_id}: missing product (${row.produit})`);
      continue;
    }
    if (row.quantity === null || !Number.isInteger(row.quantity) || row.quantity <= 0) {
      skip("box-item", row.component_id, `box ${row.box_id}: invalid quantity (${row.quantity})`);
      continue;
    }
    const items = itemsByBox.get(row.box_id) ?? [];
    items.push({ produitLegacyId: row.produit, quantite: row.quantity });
    itemsByBox.set(row.box_id, items);
  }
  const legacyBoxes: LegacyBox[] = [];
  for (const row of boxRows) {
    const items = itemsByBox.get(row.id) ?? [];
    if (normalizeTitle(row.title) === "") {
      skip("box", row.id, "empty title");
      continue;
    }
    if (items.length === 0) {
      skip("box", row.id, "no product");
      continue;
    }
    legacyBoxes.push({
      legacyId: row.id,
      title: row.title ?? "",
      description: row.description,
      number: row.number,
      image: media(mediaIndex, "box", row.id, "image"),
      items,
    });
  }
  const thematic = mergeThematicBoxes(legacyBoxes, themes);
  const boxes = [
    ...thematic,
    buildSurMesureBox(
      customBoxRows.map((row) => ({
        legacyId: row.id,
        title: row.title ?? "",
        description: row.description,
        image: media(mediaIndex, "box-dynamic", row.id, "image"),
      })),
      thematic.length,
    ),
  ];
  const keptProduitIds = new Set([
    ...customIds,
    ...thematic.flatMap((box) => box.contenu.map((item) => item.produitLegacyId)),
  ]);
  for (const box of thematic) {
    if (box.themeLegacyId === null)
      warn("box", box.legacyIds[0] ?? 0, `no theme matches ${box.titre}`);
  }

  const snapshot = parseSnapshot({
    version: 1,
    parametres: {
      pointsBonneReponse: setting.nb_points_right_answer,
      pointsMauvaiseReponse: setting.nb_points_wrong_answer,
      pointsReponseNeutre: setting.nb_points_neutral_answer,
    },
    themes,
    contenus,
    questions,
    produits: produits.filter((produit) => keptProduitIds.has(produit.legacyId)),
    boxes,
  } satisfies LegacySnapshot);

  const mediaIds = new Set<number>();
  for (const ref of collectMedia(snapshot)) mediaIds.add(ref.legacyId);

  return {
    snapshot,
    report: {
      zone,
      counts: {
        themes: snapshot.themes.length,
        contenus: snapshot.contenus.length,
        questions: snapshot.questions.length,
        produits: snapshot.produits.length,
        boxes: snapshot.boxes.length,
        media: mediaIds.size,
      },
      skipped,
      warnings,
      privacy: lintTexts(lintableTexts(snapshot)),
    },
  };
}

export function collectMedia(snapshot: LegacySnapshot): MediaRef[] {
  const refs = [
    ...snapshot.themes.flatMap((theme) => [theme.image, theme.audio]),
    ...snapshot.contenus.flatMap((contenu) => [contenu.image, contenu.audio]),
    ...snapshot.questions.flatMap((question) => [
      question.image,
      question.audioQuestion,
      question.audioReponse,
    ]),
    ...snapshot.produits.map((produit) => produit.image),
    ...snapshot.boxes.map((box) => box.image),
  ];
  const byId = new Map<number, MediaRef>();
  for (const ref of refs) if (ref !== null && !byId.has(ref.legacyId)) byId.set(ref.legacyId, ref);
  return [...byId.values()].sort((a, b) => a.legacyId - b.legacyId);
}

export function lintableTexts(snapshot: LegacySnapshot): LintableText[] {
  return [
    ...snapshot.themes.map((theme) => ({
      location: `theme ${theme.legacyId} titre`,
      text: theme.titre,
    })),
    ...snapshot.contenus.flatMap((contenu) => [
      { location: `contenu ${contenu.legacyId} titre`, text: contenu.titre },
      { location: `contenu ${contenu.legacyId} texte`, text: contenu.texte },
      { location: `contenu ${contenu.legacyId} lienExterne`, text: contenu.lienExterne },
    ]),
    ...snapshot.questions.flatMap((question) => [
      { location: `question ${question.legacyId} enonce`, text: question.enonce },
      { location: `question ${question.legacyId} explication`, text: question.explication },
      ...question.reponses.map((reponse, index) => ({
        location: `question ${question.legacyId} reponse ${index + 1}`,
        text: reponse.libelle,
      })),
    ]),
    ...snapshot.produits.flatMap((produit) => [
      { location: `produit ${produit.legacyId} nom`, text: produit.nom },
      { location: `produit ${produit.legacyId} description`, text: produit.description },
    ]),
    ...snapshot.boxes.flatMap((box) => [
      { location: `box ${box.slug} titre`, text: box.titre },
      { location: `box ${box.slug} description`, text: box.description },
    ]),
  ];
}
