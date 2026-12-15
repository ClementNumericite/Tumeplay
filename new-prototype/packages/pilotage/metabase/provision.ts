/**
 * Provisions Metabase for TuMePlay Guyane: admin account, read-only database connection,
 * collection, one question per pilotage view and one dashboard. Idempotent: a second run
 * changes nothing. Configuration comes from the environment (see packages/pilotage/README.md).
 *
 *   pnpm --filter @repo/pilotage metabase:provision [--verify]
 */
import {
  COLLECTION_DESCRIPTION,
  COLLECTION_NAME,
  DASHBOARD_DESCRIPTION,
  DASHBOARD_NAME,
  DATABASE_NAME,
  QUESTIONS,
  type Question,
} from "./questions";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

type Config = {
  url: string;
  adminEmail: string;
  adminPassword: string;
  siteName: string;
  waitSeconds: number;
  database: {
    host: string;
    port: number;
    dbname: string;
    user: string;
    password: string;
    ssl: boolean;
  };
  embedSecret: string | null;
};

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const get = (name: string) => env[name] || undefined;
  const need = (name: string) => {
    const value = get(name);
    if (!value) throw new Error(`Variable d'environnement manquante : ${name}`);
    return value;
  };
  const embedSecret = get("METABASE_EMBED_SECRET") ?? null;
  if (embedSecret !== null && !/^[0-9a-f]{64}$/i.test(embedSecret)) {
    throw new Error("METABASE_EMBED_SECRET doit contenir 64 caractères hexadécimaux.");
  }
  return {
    url: (get("METABASE_URL") ?? "http://localhost:3001").replace(/\/+$/, ""),
    adminEmail: need("METABASE_ADMIN_EMAIL"),
    adminPassword: need("METABASE_ADMIN_PASSWORD"),
    siteName: get("METABASE_SITE_NAME") ?? "TuMePlay Guyane – pilotage",
    waitSeconds: Number(get("METABASE_WAIT_SECONDS") ?? 300),
    database: {
      host: get("PILOTAGE_DB_HOST") ?? "localhost",
      port: Number(get("PILOTAGE_DB_PORT") ?? 5432),
      dbname: need("PILOTAGE_DB_NAME"),
      user: get("PILOTAGE_DB_USER") ?? "pilotage_lecture",
      password: need("PILOTAGE_DB_PASSWORD"),
      ssl: get("PILOTAGE_DB_SSL") === "true",
    },
    embedSecret,
  };
}

class Metabase {
  private session: string | null = null;

  constructor(private readonly base: string) {}

  async request<T = Json>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (this.session) headers["x-metabase-session"] = this.session;
    const response = await fetch(`${this.base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${method} ${path} : HTTP ${response.status} ${text.slice(0, 300)}`);
    }
    const json = response.headers.get("content-type")?.includes("json") ?? false;
    return (text && json ? JSON.parse(text) : text || null) as T;
  }

  get = <T = Json>(path: string) => this.request<T>("GET", path);
  post = <T = Json>(path: string, body?: unknown) => this.request<T>("POST", path, body ?? {});
  put = <T = Json>(path: string, body: unknown) => this.request<T>("PUT", path, body);

  useSession(id: string) {
    this.session = id;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHealth(mb: Metabase, seconds: number) {
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    try {
      const health = await mb.get<{ status?: string }>("/api/health");
      if (health?.status === "ok") return;
    } catch {
      // Not started yet.
    }
    if (Date.now() > deadline) throw new Error(`Metabase ne répond pas après ${seconds} s.`);
    await sleep(2000);
  }
}

type Log = (message: string) => void;

async function signIn(mb: Metabase, config: Config, log: Log) {
  const properties = await mb.get<{ "has-user-setup"?: boolean; "setup-token"?: string | null }>(
    "/api/session/properties",
  );
  if (!properties["has-user-setup"] && properties["setup-token"]) {
    const result = await mb.post<{ id: string }>("/api/setup", {
      token: properties["setup-token"],
      user: {
        email: config.adminEmail,
        password: config.adminPassword,
        first_name: "Administration",
        last_name: "TuMePlay",
      },
      prefs: { site_name: config.siteName, site_locale: "fr" },
    });
    mb.useSession(result.id);
    log("Compte administrateur Metabase créé (premier démarrage).");
    return;
  }
  const session = await mb.post<{ id: string }>("/api/session", {
    username: config.adminEmail,
    password: config.adminPassword,
  });
  mb.useSession(session.id);
  log("Connexion à Metabase avec le compte administrateur.");
}

type Setting = { key: string; value: Json; is_env_setting?: boolean };

/** Sets an admin setting unless it already has the value or is fixed by an MB_* variable. */
async function ensureSettings(
  mb: Metabase,
  wanted: Record<string, Json>,
  log: Log,
  secrets: string[] = [],
) {
  const settings = await mb.get<Setting[]>("/api/setting");
  for (const [key, value] of Object.entries(wanted)) {
    const current = settings.find((s) => s.key === key);
    if (current?.is_env_setting) continue;
    if (current && JSON.stringify(current.value) === JSON.stringify(value)) continue;
    await mb.put(`/api/setting/${key}`, { value });
    log(`Réglage ${key} mis à jour${secrets.includes(key) ? "" : ` : ${JSON.stringify(value)}`}.`);
  }
}

type Database = { id: number; name: string; engine: string; details: JsonObject };

function databaseDetails(config: Config): JsonObject {
  const { host, port, dbname, user, password } = config.database;
  return {
    host,
    port,
    dbname,
    user,
    password,
    "schema-filters-type": "inclusion",
    "schema-filters-patterns": "pilotage",
    "tunnel-enabled": false,
    "advanced-options": false,
  };
}

const COMPARED_DETAILS = [
  "host",
  "port",
  "dbname",
  "user",
  "schema-filters-type",
  "schema-filters-patterns",
];

async function ensureDatabase(mb: Metabase, config: Config, log: Log): Promise<number> {
  const list = await mb.get<{ data: Database[] }>("/api/database");
  const existing = list.data.find((db) => db.name === DATABASE_NAME);
  // Without PILOTAGE_DB_SSL=true, Metabase picks TLS itself when the server offers it: keep its choice.
  const ssl = config.database.ssl ? true : (existing?.details.ssl ?? null);
  const details: JsonObject = { ...databaseDetails(config), ...(ssl === null ? {} : { ssl }) };
  if (!existing) {
    const created = await mb.post<Database>("/api/database", {
      name: DATABASE_NAME,
      engine: "postgres",
      details,
      is_full_sync: true,
    });
    log(`Connexion « ${DATABASE_NAME} » créée (rôle ${config.database.user}).`);
    await mb.post(`/api/database/${created.id}/sync_schema`);
    return created.id;
  }
  const differs = [...COMPARED_DETAILS, "ssl"].filter(
    (key) => JSON.stringify(existing.details[key] ?? null) !== JSON.stringify(details[key] ?? null),
  );
  // The stored password is never returned: a failing health check means it must be sent again.
  const health = await mb
    .get<{ status?: string }>(`/api/database/${existing.id}/healthcheck`)
    .catch(() => null);
  if (differs.length > 0 || health?.status !== "ok") {
    await mb.put(`/api/database/${existing.id}`, { engine: "postgres", details });
    await mb.post(`/api/database/${existing.id}/sync_schema`);
    const reason =
      differs.length > 0 ? differs.join(", ") : `test de connexion : ${health?.status ?? "échec"}`;
    log(`Connexion « ${DATABASE_NAME} » mise à jour (${reason}).`);
  }
  return existing.id;
}

type Collection = {
  id: number | string;
  name: string;
  archived?: boolean;
  personal_owner_id?: number | null;
  location?: string;
  description?: string | null;
};

async function ensureCollection(mb: Metabase, log: Log): Promise<number> {
  const collections = await mb.get<Collection[]>("/api/collection");
  const existing = collections.find(
    (c) =>
      typeof c.id === "number" && c.name === COLLECTION_NAME && !c.archived && !c.personal_owner_id,
  );
  if (!existing) {
    const created = await mb.post<{ id: number }>("/api/collection", {
      name: COLLECTION_NAME,
      description: COLLECTION_DESCRIPTION,
    });
    log(`Collection « ${COLLECTION_NAME} » créée.`);
    return created.id;
  }
  const id = existing.id as number;
  if ((existing.description ?? null) !== COLLECTION_DESCRIPTION) {
    await mb.put(`/api/collection/${id}`, { description: COLLECTION_DESCRIPTION });
    log(`Collection « ${COLLECTION_NAME} » mise à jour.`);
  }
  return id;
}

type Item = { id: number; name: string; model: string };

async function collectionItems(mb: Metabase, collectionId: number): Promise<Item[]> {
  const items = await mb.get<{ data: Item[] }>(
    `/api/collection/${collectionId}/items?models=card&models=dashboard`,
  );
  return items.data;
}

type Card = {
  id: number;
  name: string;
  description: string | null;
  display: string;
  database_id: number | null;
  collection_id: number | null;
  visualization_settings: JsonObject;
  dataset_query: JsonObject;
  archived?: boolean;
};

/** Native SQL of a card, whether Metabase returns the legacy or the pMBQL query shape. */
export function nativeQueryOf(datasetQuery: JsonObject): string | null {
  const legacy = datasetQuery.native;
  if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
    const query = (legacy as JsonObject).query;
    if (typeof query === "string") return query;
  }
  const stages = datasetQuery.stages;
  if (
    Array.isArray(stages) &&
    stages[0] &&
    typeof stages[0] === "object" &&
    !Array.isArray(stages[0])
  ) {
    const native = (stages[0] as JsonObject).native;
    if (typeof native === "string") return native;
  }
  return null;
}

function cardPayload(question: Question, databaseId: number, collectionId: number) {
  return {
    name: question.name,
    description: question.description,
    display: question.display,
    collection_id: collectionId,
    type: "question",
    visualization_settings: question.visualization,
    dataset_query: {
      type: "native",
      database: databaseId,
      native: { query: question.query, "template-tags": {} },
    },
  };
}

async function ensureCards(
  mb: Metabase,
  databaseId: number,
  collectionId: number,
  log: Log,
): Promise<Map<Question, number>> {
  const items = await collectionItems(mb, collectionId);
  const ids = new Map<Question, number>();
  for (const question of QUESTIONS) {
    const payload = cardPayload(question, databaseId, collectionId);
    const item = items.find((i) => i.model === "card" && i.name === question.name);
    if (!item) {
      const created = await mb.post<Card>("/api/card", payload);
      ids.set(question, created.id);
      log(`Question « ${question.name} » créée.`);
      continue;
    }
    const card = await mb.get<Card>(`/api/card/${item.id}`);
    const same =
      card.description === question.description &&
      card.display === question.display &&
      card.database_id === databaseId &&
      nativeQueryOf(card.dataset_query) === question.query &&
      JSON.stringify(card.visualization_settings ?? {}) === JSON.stringify(question.visualization);
    if (!same) {
      await mb.put(`/api/card/${card.id}`, payload);
      log(`Question « ${question.name} » mise à jour.`);
    }
    ids.set(question, card.id);
  }
  return ids;
}

type Dashcard = {
  id: number;
  card_id: number | null;
  row: number;
  col: number;
  size_x: number;
  size_y: number;
};
type Dashboard = {
  id: number;
  description: string | null;
  dashcards: Dashcard[];
  enable_embedding: boolean;
};

const layoutKey = (
  cards: { card_id: number | null; row: number; col: number; size_x: number; size_y: number }[],
) =>
  cards
    .map((c) => `${c.card_id}:${c.row}:${c.col}:${c.size_x}:${c.size_y}`)
    .sort()
    .join("|");

async function ensureDashboard(
  mb: Metabase,
  collectionId: number,
  cardIds: Map<Question, number>,
  embedding: boolean,
  log: Log,
): Promise<number> {
  const items = await collectionItems(mb, collectionId);
  const item = items.find((i) => i.model === "dashboard" && i.name === DASHBOARD_NAME);
  const id =
    item?.id ??
    (
      await mb.post<{ id: number }>("/api/dashboard", {
        name: DASHBOARD_NAME,
        description: DASHBOARD_DESCRIPTION,
        collection_id: collectionId,
      })
    ).id;
  if (!item) log(`Tableau de bord « ${DASHBOARD_NAME} » créé.`);

  const dashboard = await mb.get<Dashboard>(`/api/dashboard/${id}`);
  const existingByCard = new Map(dashboard.dashcards.map((d) => [d.card_id, d.id]));
  let nextNewId = -1;
  const dashcards = QUESTIONS.map((question) => {
    const cardId = cardIds.get(question) ?? null;
    return {
      id: existingByCard.get(cardId) ?? nextNewId--,
      card_id: cardId,
      row: question.layout.row,
      col: question.layout.col,
      size_x: question.layout.sizeX,
      size_y: question.layout.sizeY,
      parameter_mappings: [],
      visualization_settings: {},
    };
  });

  const changes: Record<string, unknown> = {};
  if (layoutKey(dashboard.dashcards) !== layoutKey(dashcards)) changes.dashcards = dashcards;
  if (dashboard.description !== DASHBOARD_DESCRIPTION) changes.description = DASHBOARD_DESCRIPTION;
  if (embedding && !dashboard.enable_embedding) {
    changes.enable_embedding = true;
    changes.embedding_params = {};
  }
  if (Object.keys(changes).length > 0) {
    await mb.put(`/api/dashboard/${id}`, changes);
    log(`Tableau de bord mis à jour (${Object.keys(changes).join(", ")}).`);
  }
  return id;
}

type QueryResult = { status?: string; row_count?: number; error?: string };

async function verify(mb: Metabase, databaseId: number, cardIds: Map<Question, number>, log: Log) {
  let failures = 0;
  for (const [question, id] of cardIds) {
    const result = await mb
      .post<QueryResult>(`/api/card/${id}/query`)
      .catch((error: unknown): QueryResult => ({ status: "failed", error: String(error) }));
    const ok = result.status === "completed" && (result.row_count ?? 0) > 0;
    if (!ok) failures++;
    log(
      `${ok ? "OK " : "KO "} ${question.view} « ${question.name} » : ${
        result.status === "completed"
          ? `${result.row_count} ligne(s)`
          : (result.error ?? result.status)
      }`,
    );
  }
  // Metabase answers a failed ad hoc query with HTTP 400 and the database error in the body.
  const probe = await mb
    .post<QueryResult>("/api/dataset", {
      database: databaseId,
      type: "native",
      native: { query: "select count(*) from public.commandes" },
    })
    .then(
      (result) => result.error ?? `requête exécutée (${result.status ?? "?"})`,
      (error: unknown) => String(error),
    );
  const refused = /permission denied/i.test(probe);
  if (!refused) failures++;
  log(
    `${refused ? "OK " : "KO "} lecture du schéma public par le rôle en lecture seule : ${
      refused ? "refusée (permission denied)" : probe.slice(0, 200)
    }`,
  );
  return failures;
}

export async function provision(config: Config, options: { verify?: boolean; log?: Log } = {}) {
  const log = options.log ?? ((message: string) => console.log(message));
  const mb = new Metabase(config.url);
  await waitForHealth(mb, config.waitSeconds);
  await signIn(mb, config, log);

  await ensureSettings(
    mb,
    {
      "anon-tracking-enabled": false,
      "check-for-updates": false,
      "report-timezone": "America/Cayenne",
      ...(config.embedSecret
        ? { "enable-embedding-static": true, "embedding-secret-key": config.embedSecret }
        : {}),
    },
    log,
    ["embedding-secret-key"],
  );

  const databaseId = await ensureDatabase(mb, config, log);
  const collectionId = await ensureCollection(mb, log);
  const cardIds = await ensureCards(mb, databaseId, collectionId, log);
  const dashboardId = await ensureDashboard(
    mb,
    collectionId,
    cardIds,
    config.embedSecret !== null,
    log,
  );
  log(
    `Tableau de bord : ${config.url}/dashboard/${dashboardId} (METABASE_DASHBOARD_ID=${dashboardId})`,
  );

  const failures = options.verify ? await verify(mb, databaseId, cardIds, log) : 0;
  return { databaseId, collectionId, dashboardId, cardIds: [...cardIds.values()], failures };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  Promise.resolve()
    .then(() => provision(readConfig(), { verify: process.argv.includes("--verify") }))
    .then(({ failures }) => {
      if (failures > 0) {
        console.error(`${failures} vérification(s) en échec.`);
        process.exitCode = 1;
      }
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    });
}
