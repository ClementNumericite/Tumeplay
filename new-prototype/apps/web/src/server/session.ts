import { isTrancheAge, type TrancheAge } from "@repo/domain";
import { cookies } from "next/headers";
import { env } from "@/env";
import type { SessionsJeune } from "@/payload-types";
import { fingerprint, newToken } from "./crypto";
import { query, sql, type Tx } from "./db";
import { logEvent } from "./evenements";
import { getPayload } from "./payload";

export const SESSION_COOKIE = "tmp_session";
export const VIA_COOKIE = "tmp_via";
const SESSION_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

export type Origine = "seul" | "pair" | "partenaire";

export type SessionJeune = {
  id: number;
  points: number;
  trancheAge: TrancheAge | null;
  origine: Origine;
  relais: number | null;
  quizTermines: number;
  themesTermines: number[];
};

type CookieOptions = {
  httpOnly?: boolean;
  sameSite?: "lax" | "strict" | "none";
  secure?: boolean;
  path?: string;
  maxAge?: number;
};

/** The subset of Next's `cookies()` store used here; tests pass an in-memory jar. */
export type CookieJar = {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: CookieOptions): unknown;
  delete(name: string): unknown;
};

export type PointsResult =
  | { ok: true; solde: number }
  | { ok: false; code: "session_introuvable" | "points_insuffisants"; message: string };

const SESSION_INTROUVABLE = {
  ok: false,
  code: "session_introuvable",
  message: "Ta session a expiré. Recharge la page pour continuer.",
} as const;

function relationId(value: number | { id: number } | null | undefined): number | null {
  if (value == null) return null;
  return typeof value === "number" ? value : value.id;
}

function toSession(doc: SessionsJeune): SessionJeune {
  return {
    id: doc.id,
    points: Number(doc.points ?? 0),
    trancheAge: doc.trancheAge ?? null,
    origine: doc.origine ?? "seul",
    relais: relationId(doc.relais),
    quizTermines: Number(doc.quizTermines ?? 0),
    themesTermines: (doc.themesTermines ?? []).map((theme) =>
      typeof theme === "number" ? theme : theme.id,
    ),
  };
}

async function jarOrRequestCookies(jar: CookieJar | undefined): Promise<CookieJar> {
  return jar ?? ((await cookies()) as CookieJar);
}

export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

async function findByToken(token: string): Promise<SessionJeune | null> {
  if (token.length < 20 || token.length > 100) return null;
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "sessions-jeunes",
    where: { jetonHash: { equals: fingerprint("session", token) } },
    depth: 0,
    limit: 1,
    pagination: false,
  });
  return docs[0] ? toSession(docs[0]) : null;
}

export async function getSessionById(id: number, tx?: Tx): Promise<SessionJeune | null> {
  const payload = await getPayload();
  const doc = await payload.findByID({
    collection: "sessions-jeunes",
    id,
    depth: 0,
    disableErrors: true,
    req: tx?.req,
  });
  return doc ? toSession(doc) : null;
}

/** Read-only: usable from Server Components. */
export async function getSession(jar?: CookieJar): Promise<SessionJeune | null> {
  const token = (await jarOrRequestCookies(jar)).get(SESSION_COOKIE)?.value;
  return token ? findByToken(token) : null;
}

async function relayFromCookie(
  jar: CookieJar,
): Promise<{ origine: "pair" | "partenaire"; relais: number } | null> {
  const raw = jar.get(VIA_COOKIE)?.value;
  if (!raw) return null;
  jar.delete(VIA_COOKIE);
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{3,12}$/.test(code)) return null;
  const payload = await getPayload();
  const { docs } = await payload.find({
    collection: "relais",
    where: { code: { equals: code }, actif: { not_equals: false } },
    depth: 0,
    limit: 1,
    pagination: false,
  });
  const relais = docs[0];
  return relais ? { origine: relais.type, relais: relais.id } : null;
}

/**
 * Server Actions and Route Handlers only (sets a cookie). Returns the visitor's session, creating
 * it when missing; a relay code captured in the `tmp_via` cookie sets `origine` and `relais`.
 */
export async function ensureSession(jar?: CookieJar): Promise<SessionJeune> {
  const store = await jarOrRequestCookies(jar);
  const token = store.get(SESSION_COOKIE)?.value;
  const existing = token ? await findByToken(token) : null;
  const relay = await relayFromCookie(store);
  const payload = await getPayload();
  const now = new Date().toISOString();

  if (existing) {
    if (!relay || existing.relais !== null) return existing;
    const updated = await payload.update({
      collection: "sessions-jeunes",
      id: existing.id,
      data: { ...relay, derniereActiviteLe: now },
      depth: 0,
    });
    return toSession(updated);
  }

  const newSessionToken = newToken();
  const created = await payload.create({
    collection: "sessions-jeunes",
    data: {
      jetonHash: fingerprint("session", newSessionToken),
      points: 0,
      origine: relay?.origine ?? "seul",
      relais: relay?.relais ?? null,
      derniereActiviteLe: now,
    },
    depth: 0,
  });
  store.set(SESSION_COOKIE, newSessionToken, sessionCookieOptions());
  const session = toSession(created);
  await logEvent("session_creee", { session: session.id, origine: session.origine });
  return session;
}

export async function setTrancheAge(
  tranche: unknown,
  jar?: CookieJar,
): Promise<
  { ok: true; session: SessionJeune } | { ok: false; code: "tranche_invalide"; message: string }
> {
  if (!isTrancheAge(tranche)) {
    return { ok: false, code: "tranche_invalide", message: "Choisis ta tranche d'âge." };
  }
  const session = await ensureSession(jar);
  if (session.trancheAge === tranche) return { ok: true, session };
  const payload = await getPayload();
  const updated = await payload.update({
    collection: "sessions-jeunes",
    id: session.id,
    data: { trancheAge: tranche, derniereActiviteLe: new Date().toISOString() },
    depth: 0,
  });
  await logEvent("age_renseigne", {
    session: session.id,
    trancheAge: tranche,
    origine: session.origine,
  });
  return { ok: true, session: toSession(updated) };
}

function assertPositiveInteger(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new RangeError(`Points must be a positive integer, got ${amount}`);
  }
}

/** Atomic `points = points + amount`; returns the new balance. */
export async function creditPoints(
  sessionId: number,
  amount: number,
  tx?: Tx,
): Promise<PointsResult> {
  assertPositiveInteger(amount);
  const rows = await query<{ points: number }>(
    sql`update sessions_jeunes
           set points = coalesce(points, 0) + ${amount}, derniere_activite_le = now(), updated_at = now()
         where id = ${sessionId}
     returning points::int as points`,
    tx,
  );
  return rows[0] ? { ok: true, solde: rows[0].points } : SESSION_INTROUVABLE;
}

/** Atomic `points = points - amount` only when the balance covers it: never negative under concurrency. */
export async function spendPoints(
  sessionId: number,
  amount: number,
  tx?: Tx,
): Promise<PointsResult> {
  assertPositiveInteger(amount);
  const rows = await query<{ points: number }>(
    sql`update sessions_jeunes
           set points = points - ${amount}, derniere_activite_le = now(), updated_at = now()
         where id = ${sessionId} and points >= ${amount}
     returning points::int as points`,
    tx,
  );
  if (rows[0]) return { ok: true, solde: rows[0].points };
  const exists = await query<{ id: number }>(
    sql`select id from sessions_jeunes where id = ${sessionId}`,
    tx,
  );
  if (!exists[0]) return SESSION_INTROUVABLE;
  return {
    ok: false,
    code: "points_insuffisants",
    message: "Tu n'as pas assez de points pour cette commande.",
  };
}
