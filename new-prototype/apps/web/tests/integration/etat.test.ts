import { canTransition, type StatutCommande, STATUTS_COMMANDE } from "@repo/domain";
import { beforeAll, describe, expect, it } from "vitest";
import type { Box, Referent } from "@/payload-types";
import {
  type Acteur,
  countOccupiedPlaces,
  eraseOrderPersonalData,
  lockSlot,
  STATUTS_FINAUX,
  transitionOrder,
} from "@/server/commandes/etat";
import { query, sql, withTransaction } from "@/server/db";
import { logEvent } from "@/server/evenements";
import { getPayload } from "@/server/payload";
import { getSessionById } from "@/server/session";
import { createBox, createOrder, createReferent, createSession } from "./factories";

let referent: Referent;
let box: Box;

beforeAll(async () => {
  ({ box } = await createBox());
  ({ referent } = await createReferent());
});

const DATE_COLUMN: Partial<Record<StatutCommande, string>> = {
  confirmee: "confirmee_le",
  remise: "remise_le",
  non_venu: "non_venu_le",
  expiree: "expiree_le",
  annulee: "annulee_le",
};

type OrderRow = {
  statut: string;
  prenom: string | null;
  telephone: string | null;
  empreinte_ip: string | null;
  jeton_hash: string | null;
  telephone_hash: string | null;
  donnees_effacees_le: string | null;
  annulee_par: string | null;
  annulation_motif: string | null;
  stamped: string | null;
};

async function orderRow(id: number, to: StatutCommande): Promise<OrderRow> {
  const column = sql.raw(DATE_COLUMN[to] ?? "null");
  const [row] = await query<OrderRow>(
    sql`select statut::text as statut, prenom, telephone, empreinte_ip, jeton_hash, telephone_hash,
               donnees_effacees_le, annulee_par::text as annulee_par, annulation_motif,
               ${column} as stamped
          from commandes where id = ${id}`,
  );
  if (!row) throw new Error(`Order ${id} not found`);
  const iso = (value: string | null) => (value === null ? null : new Date(value).toISOString());
  return { ...row, stamped: iso(row.stamped), donnees_effacees_le: iso(row.donnees_effacees_le) };
}

async function historyOf(id: number) {
  return query<{ statut: string; acteur: string; detail: string | null }>(
    sql`select statut::text as statut, acteur::text as acteur, detail
          from commandes_historique where _parent_id = ${id} order by _order`,
  );
}

async function eventsOf(type: string, boxId: number) {
  return query<{ session: string | null; valeur: number | null; referent_id: number | null }>(
    sql`select session, valeur::int as valeur, referent_id from evenements
         where type = ${type} and box_id = ${boxId} order by id`,
  );
}

describe("transitionOrder: every pair of statuses", () => {
  for (const from of STATUTS_COMMANDE) {
    for (const to of STATUTS_COMMANDE) {
      const allowed = canTransition(from, to);
      it(`${from} -> ${to} is ${allowed ? "allowed" : "refused"}`, async () => {
        const order = await createOrder({ statut: from, referent, box });
        const before = await orderRow(order.id, to);
        const now = new Date("2026-12-20T15:00:00Z");
        const result = await transitionOrder(order.id, to, {
          acteur: "equipe",
          detail: "Test",
          now,
        });
        const after = await orderRow(order.id, to);
        const history = await historyOf(order.id);
        if (!allowed) {
          expect(result).toMatchObject({ ok: false, code: "transition_interdite" });
          expect(after).toEqual(before);
          expect(history).toHaveLength(1);
          return;
        }
        expect(result).toMatchObject({ ok: true, from });
        expect(after.statut).toBe(to);
        expect(after.stamped).toBe(now.toISOString());
        expect(history).toEqual([
          { statut: from, acteur: "jeune", detail: null },
          { statut: to, acteur: "equipe", detail: expect.stringMatching(/^Test/) },
        ]);
        if (STATUTS_FINAUX.includes(to)) {
          expect(after).toMatchObject({
            prenom: null,
            telephone: null,
            empreinte_ip: null,
            jeton_hash: null,
            telephone_hash: before.telephone_hash,
          });
          expect(after.donnees_effacees_le).toBe(now.toISOString());
        } else {
          expect(after).toMatchObject({
            prenom: "Camille",
            telephone: before.telephone,
            empreinte_ip: before.empreinte_ip,
            jeton_hash: before.jeton_hash,
            donnees_effacees_le: null,
          });
        }
      });
    }
  }
});

describe("transitionOrder: rules", () => {
  it("records who cancelled and why, and logs one anonymous event", async () => {
    const { box: ownBox } = await createBox();
    const { session } = await createSession({ points: 0 });
    const order = await createOrder({ statut: "a_confirmer", referent, box: ownBox, session });
    const result = await transitionOrder(order.id, "annulee", {
      acteur: "systeme",
      motif: "Lien expiré",
    });
    expect(result).toMatchObject({ ok: true, pointsRendus: 0 });
    const row = await orderRow(order.id, "annulee");
    expect(row).toMatchObject({ annulee_par: "systeme", annulation_motif: "Lien expiré" });
    expect(await eventsOf("commande_annulee", ownBox.id)).toEqual([
      { session: String(session.id), valeur: null, referent_id: referent.id },
    ]);
  });

  it("reports an unknown order", async () => {
    expect(await transitionOrder(999_999_999, "remise", { acteur: "referent" })).toMatchObject({
      ok: false,
      code: "introuvable",
    });
  });

  it("writes `changes` in the same update (reschedule of a no-show)", async () => {
    const order = await createOrder({ statut: "non_venu", referent, box });
    const debut = new Date("2027-01-05T17:00:00Z");
    const result = await transitionOrder(order.id, "confirmee", {
      acteur: "referent",
      detail: "Reprogrammée",
      changes: {
        creneauDebut: debut.toISOString(),
        creneauFin: new Date(debut.getTime() + 7_200_000).toISOString(),
      },
    });
    if (!result.ok) throw new Error(result.message);
    expect(result.commande.creneauDebut).toBe(debut.toISOString());
    expect(result.commande.statut).toBe("confirmee");
  });

  it("lets only one of concurrent transitions to a final status win", async () => {
    const order = await createOrder({ statut: "confirmee", referent, box });
    // Only final targets: after `non_venu`, a later `remise` or `annulee` would rightly succeed.
    const results = await Promise.all([
      transitionOrder(order.id, "remise", { acteur: "referent" }),
      transitionOrder(order.id, "annulee", { acteur: "referent" }),
      transitionOrder(order.id, "annulee", { acteur: "systeme" }),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await historyOf(order.id)).toHaveLength(2);
  });

  it("is rolled back with the caller's transaction", async () => {
    const { box: ownBox } = await createBox();
    const order = await createOrder({ statut: "confirmee", referent, box: ownBox });
    await expect(
      withTransaction(async (tx) => {
        const result = await transitionOrder(order.id, "remise", { acteur: "referent", tx });
        expect(result.ok).toBe(true);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect((await orderRow(order.id, "remise")).statut).toBe("confirmee");
    expect(await historyOf(order.id)).toHaveLength(1);
    expect(await eventsOf("commande_remise", ownBox.id)).toHaveLength(0);
  });
});

describe("transitionOrder: refunds", () => {
  const future = () => new Date(Date.now() + 2 * 86_400_000);
  const past = () => new Date(Date.now() - 3_600_000);

  async function cancel(
    statut: StatutCommande,
    acteur: Acteur,
    creneauDebut: Date,
    options: { deleteSession?: boolean } = {},
  ) {
    const { session } = await createSession({ points: 40 });
    const order = await createOrder({ statut, referent, box, session, creneauDebut });
    if (options.deleteSession) {
      const payload = await getPayload();
      await payload.delete({ collection: "sessions-jeunes", id: session.id });
    }
    const result = await transitionOrder(order.id, "annulee", { acteur });
    if (!result.ok) throw new Error(result.message);
    return { result, solde: (await getSessionById(session.id))?.points ?? null, order };
  }

  it.each<[StatutCommande, Acteur, "future" | "past", number]>([
    ["confirmee", "jeune", "future", 1000],
    ["confirmee", "jeune", "past", 0],
    ["confirmee", "referent", "past", 1000],
    ["confirmee", "equipe", "future", 1000],
    ["confirmee", "systeme", "future", 0],
    ["non_venu", "jeune", "past", 0],
    ["non_venu", "referent", "past", 1000],
    ["non_venu", "equipe", "past", 1000],
    ["non_venu", "systeme", "past", 0],
    ["a_confirmer", "jeune", "future", 0],
    ["a_confirmer", "systeme", "future", 0],
  ])(
    "%s cancelled by %s (slot in the %s) gives back %i points",
    async (statut, acteur, when, rendus) => {
      const { result, solde, order } = await cancel(
        statut,
        acteur,
        when === "future" ? future() : past(),
      );
      expect(result.pointsRendus).toBe(rendus);
      expect(solde).toBe(40 + rendus);
      const history = await historyOf(order.id);
      expect(history.at(-1)?.detail ?? null).toBe(rendus > 0 ? `${rendus} points rendus` : null);
    },
  );

  it("never refunds twice and survives a deleted session", async () => {
    const { result } = await cancel("confirmee", "referent", future(), { deleteSession: true });
    expect(result.pointsRendus).toBe(0);
    const { session } = await createSession({ points: 0 });
    const order = await createOrder({ statut: "confirmee", referent, box, session });
    await transitionOrder(order.id, "annulee", { acteur: "referent" });
    expect(await transitionOrder(order.id, "annulee", { acteur: "referent" })).toMatchObject({
      ok: false,
    });
    expect((await getSessionById(session.id))?.points).toBe(1000);
  });
});

describe("eraseOrderPersonalData", () => {
  it("erases first name, phone, IP fingerprint and link token but keeps the phone fingerprint", async () => {
    const order = await createOrder({ statut: "confirmee", referent, box });
    await eraseOrderPersonalData(order.id, { now: new Date("2026-12-21T10:00:00Z") });
    const row = await orderRow(order.id, "confirmee");
    expect(row).toMatchObject({
      statut: "confirmee",
      prenom: null,
      telephone: null,
      empreinte_ip: null,
      jeton_hash: null,
      telephone_hash: order.telephoneHash,
    });
    expect(row.donnees_effacees_le).toBe("2026-12-21T10:00:00.000Z");
  });
});

describe("countOccupiedPlaces and lockSlot", () => {
  it("counts confirmed orders and unexpired confirmation links of that slot only", async () => {
    const { referent: own } = await createReferent();
    const debut = new Date("2027-02-02T17:00:00Z");
    const now = new Date("2027-02-01T12:00:00Z");
    const inOneHour = new Date(now.getTime() + 3_600_000);
    const anHourAgo = new Date(now.getTime() - 3_600_000);
    await createOrder({ statut: "confirmee", referent: own, box, creneauDebut: debut });
    await createOrder({
      statut: "a_confirmer",
      referent: own,
      box,
      creneauDebut: debut,
      jetonExpireLe: inOneHour,
    });
    await createOrder({
      statut: "a_confirmer",
      referent: own,
      box,
      creneauDebut: debut,
      jetonExpireLe: anHourAgo,
    });
    await createOrder({ statut: "non_venu", referent: own, box, creneauDebut: debut });
    await createOrder({ statut: "annulee", referent: own, box, creneauDebut: debut });
    await createOrder({ statut: "remise", referent: own, box, creneauDebut: debut });
    await createOrder({
      statut: "confirmee",
      referent: own,
      box,
      creneauDebut: new Date(debut.getTime() + 86_400_000),
    });
    await createOrder({ statut: "confirmee", referent, box, creneauDebut: debut });
    expect(await countOccupiedPlaces(own.id, debut, { now })).toBe(2);
  });

  it("keeps a slot within capacity under 8 concurrent bookings", async () => {
    const { referent: own } = await createReferent();
    const debut = new Date("2027-03-02T17:00:00Z");
    const capacite = 3;
    const book = () =>
      withTransaction(async (tx) => {
        await lockSlot(tx, own.id, debut);
        if ((await countOccupiedPlaces(own.id, debut, { tx })) >= capacite) return false;
        await createOrder({ statut: "confirmee", referent: own, box, creneauDebut: debut, tx });
        return true;
      });
    const results = await Promise.all(Array.from({ length: 8 }, book));
    expect(results.filter(Boolean)).toHaveLength(capacite);
    expect(await countOccupiedPlaces(own.id, debut)).toBe(capacite);
  });
});

describe("logEvent", () => {
  it("never links a quiz answer to its session", async () => {
    const { box: ownBox } = await createBox();
    await logEvent("reponse_quiz", { session: 12, correcte: true, box: ownBox.id });
    await logEvent("quiz_termine", { session: 12, box: ownBox.id });
    expect(await eventsOf("reponse_quiz", ownBox.id)).toEqual([
      { session: null, valeur: null, referent_id: null },
    ]);
    expect(await eventsOf("quiz_termine", ownBox.id)).toEqual([
      { session: "12", valeur: null, referent_id: null },
    ]);
  });
});
