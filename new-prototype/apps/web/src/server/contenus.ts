import {
  addDays,
  isoWeekday,
  isTrancheAge,
  localDate,
  localDateTime,
  type TrancheAge,
} from "@repo/domain";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { ACCUEIL_TAG } from "@/globals/Accueil";
import { collectionTag } from "@/hooks/revalidate-collection";
import type { Commune, Contenu, LieuxUtile, Media, Referent, Theme } from "@/payload-types";
import { query, sql } from "./db";
import { getPayload } from "./payload";

export type RichText = Contenu["texte"];

export type Image = { url: string; alt: string; width: number | null; height: number | null };
export type Son = { url: string; mimeType: string | null };

export type ThemeCarte = {
  id: number;
  slug: string;
  titre: string;
  description: string | null;
  image: Image | null;
  audio: Son | null;
  /** The theme offers a quiz: `quizActif` and at least one active question. */
  quizDisponible: boolean;
};

export type ContenuCarte = {
  id: number;
  titre: string;
  texte: RichText;
  lienExterne: string | null;
  image: Image | null;
  audio: Son | null;
  /** Empty: shown to everybody. */
  tranchesAge: TrancheAge[];
};

export type Diapositive = { titre: string; texte: string; image: Image | null };

export type Accueil = { titre: string; intro: string | null; diapositives: Diapositive[] };

export type PagePublique = { slug: string; titre: string; contenu: RichText };

export type ReferentPublic = {
  id: number;
  structure: string;
  nomContact: string | null;
  typeStructure: Referent["typeStructure"];
  reserveAuxEleves: boolean;
  adresse: string | null;
  horaires: string | null;
};

export type LieuPublic = {
  id: number;
  nom: string;
  categorie: LieuxUtile["categorie"];
  adresse: string | null;
  telephone: string | null;
  horaires: string | null;
  description: string | null;
  url: string | null;
};

export type GroupeLieux = {
  /** null: places that are not tied to one commune. */
  commune: { id: number; nom: string } | null;
  referents: ReferentPublic[];
  lieux: LieuPublic[];
};

export type Statistiques = {
  utilisateurs: { semaine: number; total: number };
  boxRemises: { semaine: number; total: number };
};

const DEFAULT_TITRE_ACCUEIL = "Quel est le thème que tu veux découvrir ?";

function toImage(value: number | Media | null | undefined): Image | null {
  if (!value || typeof value === "number" || !value.url) return null;
  if (!value.mimeType?.startsWith("image/")) return null;
  return {
    url: value.url,
    alt: value.alt ?? "",
    width: value.width ?? null,
    height: value.height ?? null,
  };
}

function toSon(value: number | Media | null | undefined): Son | null {
  if (!value || typeof value === "number" || !value.url) return null;
  if (!value.mimeType?.startsWith("audio/")) return null;
  return { url: value.url, mimeType: value.mimeType };
}

function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const url = URL.parse(value.trim());
  return url && (url.protocol === "https:" || url.protocol === "http:") ? url.href : null;
}

function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

async function themesWithActiveQuestions(): Promise<Set<number>> {
  const rows = await query<{ theme_id: number }>(
    sql`select distinct theme_id from questions where actif is not false`,
  );
  return new Set(rows.map((row) => Number(row.theme_id)));
}

function toThemeCarte(theme: Theme, withQuestions: Set<number>): ThemeCarte {
  return {
    id: theme.id,
    slug: theme.slug,
    titre: theme.titre,
    description: text(theme.description),
    image: toImage(theme.image),
    audio: toSon(theme.audio),
    quizDisponible: theme.quizActif !== false && withQuestions.has(theme.id),
  };
}

/** Published themes in display order. */
export async function loadThemes(): Promise<ThemeCarte[]> {
  const payload = await getPayload();
  const [{ docs }, withQuestions] = await Promise.all([
    payload.find({
      collection: "themes",
      where: { publie: { not_equals: false } },
      sort: ["ordre", "id"],
      depth: 1,
      limit: 100,
      pagination: false,
    }),
    themesWithActiveQuestions(),
  ]);
  return docs.map((theme) => toThemeCarte(theme, withQuestions));
}

/** A published theme with all its published contents, or null (unknown or unpublished). */
export async function loadThemePage(
  slug: string,
): Promise<{ theme: ThemeCarte; contenus: ContenuCarte[] } | null> {
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "themes",
    where: { and: [{ slug: { equals: slug } }, { publie: { not_equals: false } }] },
    depth: 1,
    limit: 1,
    pagination: false,
  });
  const theme = docs[0];
  if (!theme) return null;
  const [contenus, withQuestions] = await Promise.all([
    payload.find({
      collection: "contenus",
      where: { and: [{ theme: { equals: theme.id } }, { publie: { not_equals: false } }] },
      sort: ["ordre", "id"],
      depth: 1,
      limit: 1000,
      pagination: false,
    }),
    themesWithActiveQuestions(),
  ]);
  return {
    theme: toThemeCarte(theme, withQuestions),
    contenus: contenus.docs.map((contenu) => ({
      id: contenu.id,
      titre: contenu.titre,
      texte: contenu.texte,
      lienExterne: safeUrl(contenu.lienExterne),
      image: toImage(contenu.image),
      audio: toSon(contenu.audio),
      tranchesAge: (contenu.tranchesAge ?? []).filter(isTrancheAge),
    })),
  };
}

/** Contents for everybody, plus those of the visitor's age band once it is known. */
export function visibleContenus(
  contenus: readonly ContenuCarte[],
  trancheAge: TrancheAge | null,
): ContenuCarte[] {
  return contenus.filter(
    (contenu) =>
      contenu.tranchesAge.length === 0 ||
      (trancheAge !== null && contenu.tranchesAge.includes(trancheAge)),
  );
}

export async function loadAccueil(): Promise<Accueil> {
  const payload = await getPayload();
  const accueil = await payload.findGlobal({ slug: "accueil", depth: 1 });
  return {
    titre: text(accueil.titreAccueil) ?? DEFAULT_TITRE_ACCUEIL,
    intro: text(accueil.introAccueil),
    diapositives: (accueil.diapositives ?? []).map((diapositive) => ({
      titre: diapositive.titre,
      texte: diapositive.texte,
      image: toImage(diapositive.image),
    })),
  };
}

export async function loadPage(slug: string): Promise<PagePublique | null> {
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "pages",
    where: { slug: { equals: slug } },
    depth: 0,
    limit: 1,
    pagination: false,
  });
  const page = docs[0];
  return page ? { slug: page.slug, titre: page.titre, contenu: page.contenu } : null;
}

function communeOf(value: number | Commune | null | undefined): Commune | null {
  return value && typeof value === "object" ? value : null;
}

/** Active référents (public fields only) and active useful places, grouped by commune. */
export async function loadLieuxUtiles(): Promise<GroupeLieux[]> {
  const payload = await getPayload();
  const [communes, referents, lieux] = await Promise.all([
    payload.find({
      collection: "communes",
      sort: ["ordre", "nom"],
      depth: 0,
      limit: 200,
      pagination: false,
    }),
    payload.find({
      collection: "referents",
      where: { actif: { not_equals: false } },
      select: {
        structure: true,
        nomContact: true,
        typeStructure: true,
        reserveAuxEleves: true,
        commune: true,
        adresse: true,
        horaires: true,
      },
      sort: "structure",
      depth: 0,
      limit: 500,
      pagination: false,
    }),
    payload.find({
      collection: "lieux-utiles",
      where: { actif: { not_equals: false } },
      sort: ["ordre", "nom"],
      depth: 0,
      limit: 500,
      pagination: false,
    }),
  ]);

  const groupes = new Map<number | null, GroupeLieux>(
    communes.docs.map((commune) => [
      commune.id,
      { commune: { id: commune.id, nom: commune.nom }, referents: [], lieux: [] },
    ]),
  );
  const groupe = (communeId: number | null): GroupeLieux => {
    const existing = groupes.get(communeId);
    if (existing) return existing;
    const created: GroupeLieux = { commune: null, referents: [], lieux: [] };
    groupes.set(null, created);
    return created;
  };
  const idOf = (value: number | Commune | null | undefined) =>
    typeof value === "number" ? value : (communeOf(value)?.id ?? null);

  for (const referent of referents.docs) {
    groupe(idOf(referent.commune)).referents.push({
      id: referent.id,
      structure: referent.structure,
      nomContact: text(referent.nomContact),
      typeStructure: referent.typeStructure ?? null,
      reserveAuxEleves: referent.reserveAuxEleves === true,
      adresse: text(referent.adresse),
      horaires: text(referent.horaires),
    });
  }
  for (const lieu of lieux.docs) {
    groupe(idOf(lieu.commune)).lieux.push({
      id: lieu.id,
      nom: lieu.nom,
      categorie: lieu.categorie ?? null,
      adresse: text(lieu.adresse),
      telephone: text(lieu.telephone),
      horaires: text(lieu.horaires),
      description: text(lieu.description),
      url: safeUrl(lieu.url),
    });
  }

  const ordered = [...groupes.entries()].filter(([id]) => id !== null).map(([, value]) => value);
  const sansCommune = groupes.get(null);
  return [...ordered, ...(sansCommune ? [sansCommune] : [])].filter(
    (entry) => entry.referents.length > 0 || entry.lieux.length > 0,
  );
}

/** Monday 00:00 (Cayenne) of the week that contains `now`. */
export function startOfLocalWeek(now: Date): Date {
  const today = localDate(now);
  return addDays(localDateTime(today, "00:00"), 1 - isoWeekday(today));
}

/** Anonymous aggregates from the append-only events (never from personal data). */
export async function loadStatistiques(now: Date = new Date()): Promise<Statistiques> {
  const debutSemaine = startOfLocalWeek(now);
  const [row] = await query<{
    utilisateurs_semaine: number;
    utilisateurs_total: number;
    remises_semaine: number;
    remises_total: number;
  }>(sql`
    select
      count(*) filter (where type = 'session_creee' and created_at >= ${debutSemaine.toISOString()})::int as utilisateurs_semaine,
      count(*) filter (where type = 'session_creee')::int as utilisateurs_total,
      count(*) filter (where type = 'commande_remise' and created_at >= ${debutSemaine.toISOString()})::int as remises_semaine,
      count(*) filter (where type = 'commande_remise')::int as remises_total
    from evenements
    where type in ('session_creee', 'commande_remise') and created_at <= ${now.toISOString()}
  `);
  return {
    utilisateurs: {
      semaine: Number(row?.utilisateurs_semaine ?? 0),
      total: Number(row?.utilisateurs_total ?? 0),
    },
    boxRemises: {
      semaine: Number(row?.remises_semaine ?? 0),
      total: Number(row?.remises_total ?? 0),
    },
  };
}

const HOUR = 3600;
const CONTENT_TAGS = ["themes", "contenus", "questions", "media"].map(collectionTag);

export const getThemes = cache(
  unstable_cache(loadThemes, ["public-themes"], { tags: CONTENT_TAGS, revalidate: HOUR }),
);

export const getThemePage = cache(
  unstable_cache(loadThemePage, ["public-theme-page"], { tags: CONTENT_TAGS, revalidate: HOUR }),
);

export const getAccueil = cache(
  unstable_cache(loadAccueil, ["public-accueil"], {
    tags: [ACCUEIL_TAG, collectionTag("media")],
    revalidate: HOUR,
  }),
);

export const getPage = cache(
  unstable_cache(loadPage, ["public-page"], { tags: [collectionTag("pages")], revalidate: HOUR }),
);

export const getLieuxUtiles = cache(
  unstable_cache(loadLieuxUtiles, ["public-lieux-utiles"], {
    tags: ["lieux-utiles", "referents", "communes"].map(collectionTag),
    revalidate: HOUR,
  }),
);

export const getStatistiques = cache(
  unstable_cache(() => loadStatistiques(), ["public-statistiques"], { revalidate: 15 * 60 }),
);
