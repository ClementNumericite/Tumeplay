import { describe, expect, it } from "vitest";
import { fingerprint } from "@/server/crypto";
import { query, sql, withTransaction } from "@/server/db";
import { getPayload } from "@/server/payload";
import {
  creditPoints,
  ensureSession,
  getSession,
  getSessionById,
  SESSION_COOKIE,
  setTrancheAge,
  spendPoints,
  VIA_COOKIE,
} from "@/server/session";
import { createSession, MemoryCookieJar, uid } from "./factories";

async function eventsOf(type: string, sessionId: number) {
  return query<{ origine: string | null; tranche_age: string | null }>(
    sql`select origine::text as origine, tranche_age::text as tranche_age
          from evenements where type = ${type} and session = ${String(sessionId)}`,
  );
}

describe("anonymous session", () => {
  it("round-trips through the tmp_session cookie and stores only the token's fingerprint", async () => {
    const jar = new MemoryCookieJar();
    expect(await getSession(jar)).toBeNull();

    const created = await ensureSession(jar);
    const token = jar.get(SESSION_COOKIE)?.value ?? "";
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(jar.options.get(SESSION_COOKIE)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 180 * 24 * 60 * 60,
    });
    expect(created).toMatchObject({ points: 0, origine: "seul", trancheAge: null, relais: null });

    expect(await getSession(jar)).toEqual(created);
    expect((await ensureSession(jar)).id).toBe(created.id);

    const [row] = await query<{ jeton_hash: string }>(
      sql`select jeton_hash from sessions_jeunes where id = ${created.id}`,
    );
    expect(row?.jeton_hash).toBe(fingerprint("session", token));
    expect(row?.jeton_hash).not.toContain(token);
    expect(await eventsOf("session_creee", created.id)).toHaveLength(1);
  });

  it("ignores unknown or malformed cookies", async () => {
    const jar = new MemoryCookieJar();
    jar.set(SESSION_COOKIE, "x".repeat(43));
    expect(await getSession(jar)).toBeNull();
    jar.set(SESSION_COOKIE, "short");
    expect(await getSession(jar)).toBeNull();
    const created = await ensureSession(jar);
    expect(jar.get(SESSION_COOKIE)?.value).not.toBe("short");
    expect(await getSession(jar)).toEqual(created);
  });

  it("captures a valid relay code from tmp_via and clears the cookie", async () => {
    const payload = await getPayload();
    const code = `R${uid()
      .slice(-8)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")}`.slice(0, 12);
    const relais = await payload.create({
      collection: "relais",
      data: { nom: "Pair éducateur test", type: "pair", code, actif: true },
      depth: 0,
    });

    const jar = new MemoryCookieJar();
    jar.set(VIA_COOKIE, code.toLowerCase());
    const session = await ensureSession(jar);
    expect(session).toMatchObject({ origine: "pair", relais: relais.id });
    expect(jar.get(VIA_COOKIE)).toBeUndefined();
    expect(await eventsOf("session_creee", session.id)).toEqual([
      { origine: "pair", tranche_age: null },
    ]);

    const later = new MemoryCookieJar();
    const plain = await ensureSession(later);
    expect(plain.origine).toBe("seul");
    later.set(VIA_COOKIE, code);
    expect(await ensureSession(later)).toMatchObject({ id: plain.id, origine: "pair" });

    const unknown = new MemoryCookieJar();
    unknown.set(VIA_COOKIE, "INCONNU999");
    expect(await ensureSession(unknown)).toMatchObject({ origine: "seul", relais: null });
    expect(unknown.get(VIA_COOKIE)).toBeUndefined();
  });

  it("sets the age band once and logs it", async () => {
    const jar = new MemoryCookieJar();
    expect(await setTrancheAge("12-13", jar)).toMatchObject({
      ok: false,
      code: "tranche_invalide",
    });
    const result = await setTrancheAge("15-17", jar);
    if (!result.ok) throw new Error(result.message);
    expect(result.session.trancheAge).toBe("15-17");
    await setTrancheAge("15-17", jar);
    expect(await eventsOf("age_renseigne", result.session.id)).toEqual([
      { origine: "seul", tranche_age: "15-17" },
    ]);
    const changed = await setTrancheAge("25-plus", jar);
    expect(changed.ok && changed.session.trancheAge).toBe("25-plus");
    expect(await eventsOf("age_renseigne", result.session.id)).toHaveLength(2);
  });
});

describe("points", () => {
  it("credits and spends atomically", async () => {
    const { session } = await createSession({ points: 0 });
    expect(await creditPoints(session.id, 100)).toEqual({ ok: true, solde: 100 });
    expect(await creditPoints(session.id, 25)).toEqual({ ok: true, solde: 125 });
    expect(await spendPoints(session.id, 125)).toEqual({ ok: true, solde: 0 });
    expect(await spendPoints(session.id, 1)).toMatchObject({
      ok: false,
      code: "points_insuffisants",
    });
    expect(await creditPoints(999_999_999, 10)).toMatchObject({
      ok: false,
      code: "session_introuvable",
    });
    expect(await spendPoints(999_999_999, 10)).toMatchObject({
      ok: false,
      code: "session_introuvable",
    });
    await expect(creditPoints(session.id, 0)).rejects.toThrow(RangeError);
    await expect(spendPoints(session.id, -5)).rejects.toThrow(RangeError);
    await expect(spendPoints(session.id, 1.5)).rejects.toThrow(RangeError);
  });

  it("never goes negative under 20 concurrent spends", async () => {
    const { session } = await createSession({ points: 1000 });
    const results = await Promise.all(
      Array.from({ length: 20 }, () => spendPoints(session.id, 100)),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(10);
    expect(results.filter((result) => !result.ok)).toHaveLength(10);
    const balances = results.flatMap((result) => (result.ok ? [result.solde] : []));
    expect(new Set(balances).size).toBe(10);
    expect(Math.min(...balances)).toBe(0);
    expect((await getSessionById(session.id))?.points).toBe(0);
  });

  it("follows the caller's transaction", async () => {
    const { session } = await createSession({ points: 500 });
    await expect(
      withTransaction(async (tx) => {
        expect(await spendPoints(session.id, 300, tx)).toEqual({ ok: true, solde: 200 });
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect((await getSessionById(session.id))?.points).toBe(500);
  });
});
