import { isIP } from "node:net";
import { headers } from "next/headers";
import { env } from "@/env";
import { type FingerprintKind, fingerprint } from "./crypto";
import { query, sql, type Tx } from "./db";

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  limit: number;
  resetAt: Date;
};

/** Storage key for `consume`: the scope in clear, the identifier fingerprinted. */
export function limitKey(scope: string, kind: FingerprintKind, value: string): string {
  return `${scope}:${fingerprint(kind, value)}`;
}

/**
 * Counts one hit in a fixed window (atomic upsert on limites_debit). The hit is counted even when
 * refused, so hammering keeps the caller blocked until the window ends.
 */
export async function consume(
  key: string,
  limit: number,
  windowSeconds: number,
  options: { now?: Date; tx?: Tx } = {},
): Promise<RateLimitResult> {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const expiredBefore = new Date(now.getTime() - windowSeconds * 1000).toISOString();
  const rows = await query<{ compteur: number; fenetre_debut: string | Date }>(
    sql`insert into limites_debit (cle, fenetre_debut, compteur)
        values (${key}, ${nowIso}::timestamptz, 1)
        on conflict (cle) do update set
          compteur = case when limites_debit.fenetre_debut <= ${expiredBefore}::timestamptz
                          then 1 else limites_debit.compteur + 1 end,
          fenetre_debut = case when limites_debit.fenetre_debut <= ${expiredBefore}::timestamptz
                               then ${nowIso}::timestamptz else limites_debit.fenetre_debut end,
          updated_at = now()
        returning compteur::int as compteur, fenetre_debut`,
    options.tx,
  );
  const row = rows[0];
  if (!row) throw new Error("Rate limit upsert returned no row");
  const windowStart = new Date(row.fenetre_debut);
  return {
    allowed: row.compteur <= limit,
    count: row.compteur,
    limit,
    resetAt: new Date(windowStart.getTime() + windowSeconds * 1000),
  };
}

type HeaderReader = { get(name: string): string | null };

/**
 * The client's IP as seen by the trusted reverse proxy (last `x-forwarded-for` hop: earlier hops
 * are written by the client), only when TRUST_PROXY is on; otherwise null (Next exposes no socket
 * address), and callers skip IP-based limits.
 */
export async function clientIp(
  source?: HeaderReader,
  trustProxy: boolean = env.TRUST_PROXY,
): Promise<string | null> {
  if (!trustProxy) return null;
  const reader = source ?? (await headers());
  const last = reader.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!last) return null;
  const withoutPort = /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(last) ? last.replace(/:\d+$/, "") : last;
  const address = withoutPort.replace(/^\[(.*)\]$/, "$1");
  return isIP(address) ? address : null;
}
