import { canTransition, type StatutCommande, STATUTS_COMMANDE } from "@repo/domain";
import { beforeAll, describe, expect, it } from "vitest";
import type { Box, Referent, User } from "@/payload-types";
import { transitionOrder } from "@/server/commandes/etat";
import { query, sql } from "@/server/db";
import { getPayload } from "@/server/payload";
import { createBox, createOrder, createReferent, createSession, uid } from "./factories";

let admin: User;
let pilotage: User;
let referent: Referent;
let box: Box;

async function staff(role: "admin" | "pilotage"): Promise<User> {
  const payload = await getPayload();
  const doc = await payload.create({
    collection: "users",
    data: {
      email: `${role}-${uid()}@tumeplay.example.org`,
      password: "mot-de-passe-de-test-2026",
      nom: role,
      role,
    },
    depth: 0,
  });
  return { ...doc, collection: "users" } as User;
}

beforeAll(async () => {
  admin = await staff("admin");
  pilotage = await staff("pilotage");
  ({ referent } = await createReferent());
  ({ box } = await createBox());
});

type Outcome = {
  statut: string;
  erased: boolean;
  annuleePar: string | null;
  motif: string | null;
  stamped: boolean;
  acteur: string | undefined;
  refund: number;
  events: { type: string; valeur: number | null }[];
};

async function outcome(orderId: number, sessionId: number, to: StatutCommande): Promise<Outcome> {
  const [order] = await query<{
    statut: string;
    prenom: string | null;
    telephone: string | null;
    donnees_effacees_le: string | null;
    annulee_par: string | null;
    annulation_motif: string | null;
    confirmee_le: string | null;
    remise_le: string | null;
    non_venu_le: string | null;
    expiree_le: string | null;
    annulee_le: string | null;
    box_id: number;
  }>(sql`select statut::text as statut, prenom, telephone, donnees_effacees_le,
                annulee_par::text as annulee_par, annulation_motif, confirmee_le, remise_le,
                non_venu_le, expiree_le, annulee_le, box_id
           from commandes where id = ${orderId}`);
  if (!order) throw new Error("missing order");
  const [last] = await query<{ acteur: string }>(
    sql`select acteur::text as acteur from commandes_historique where _parent_id = ${orderId}
         order by _order desc limit 1`,
  );
  const [session] = await query<{ points: number }>(
    sql`select points::int as points from sessions_jeunes where id = ${sessionId}`,
  );
  const events = await query<{ type: string; valeur: number | null }>(
    sql`select type::text as type, valeur::int as valeur from evenements
         where session = ${String(sessionId)} order by id`,
  );
  const stampColumn: Partial<Record<StatutCommande, keyof typeof order>> = {
    confirmee: "confirmee_le",
    remise: "remise_le",
    non_venu: "non_venu_le",
    expiree: "expiree_le",
    annulee: "annulee_le",
  };
  const column = stampColumn[to];
  return {
    statut: order.statut,
    erased: order.prenom === null && order.telephone === null && order.donnees_effacees_le !== null,
    annuleePar: order.annulee_par,
    motif: order.annulation_motif,
    stamped: column ? order[column] !== null : true,
    acteur: last?.acteur,
    refund: session?.points ?? 0,
    events,
  };
}

describe("Commandes edit view: a staff status change follows the order state core", () => {
  for (const from of STATUTS_COMMANDE) {
    for (const to of STATUTS_COMMANDE) {
      if (from === to || !canTransition(from, to)) continue;
      it(`${from} -> ${to} gives the same result as transitionOrder(equipe)`, async () => {
        const payload = await getPayload();
        const viaCore = await createSession({ points: 0 });
        const viaAdmin = await createSession({ points: 0 });
        const coreOrder = await createOrder({
          statut: from,
          referent,
          box,
          session: viaCore.session,
        });
        const adminOrder = await createOrder({
          statut: from,
          referent,
          box,
          session: viaAdmin.session,
        });

        const core = await transitionOrder(coreOrder.id, to, {
          acteur: "equipe",
          motif: "Doublon",
        });
        expect(core.ok).toBe(true);
        await payload.update({
          collection: "commandes",
          id: adminOrder.id,
          data: to === "annulee" ? { statut: to, annulationMotif: "Doublon" } : { statut: to },
          user: admin,
          overrideAccess: false,
          depth: 0,
        });

        const expected = await outcome(coreOrder.id, viaCore.session.id, to);
        const actual = await outcome(adminOrder.id, viaAdmin.session.id, to);
        expect(actual).toEqual(expected);
        expect(actual.acteur).toBe("equipe");
        expect(actual.statut).toBe(to);
      });
    }
  }

  it("keeps the back-office mention and the refund in the history", async () => {
    const payload = await getPayload();
    const { session } = await createSession({ points: 0 });
    const order = await createOrder({ statut: "non_venu", referent, box, session });
    const updated = await payload.update({
      collection: "commandes",
      id: order.id,
      data: { statut: "annulee" },
      user: admin,
      overrideAccess: false,
      depth: 0,
    });
    expect(updated.historique?.at(-1)).toMatchObject({
      statut: "annulee",
      acteur: "equipe",
      detail: "Modifié depuis le back-office · 1000 points rendus",
    });
    expect((await outcome(order.id, session.id, "annulee")).refund).toBe(1000);
  });

  it("refuses a forbidden transition with a French message and changes nothing", async () => {
    const payload = await getPayload();
    const { session } = await createSession({ points: 0 });
    const order = await createOrder({ statut: "expiree", referent, box, session });
    const error = await payload
      .update({
        collection: "commandes",
        id: order.id,
        data: { statut: "confirmee" },
        user: admin,
        overrideAccess: false,
      })
      .then(
        () => null,
        (caught: unknown) => caught as { data?: { errors?: { message: string }[] } },
      );
    expect(error?.data?.errors?.[0]?.message).toBe(
      "Une commande « Expirée » ne peut pas passer à « Confirmée ».",
    );
    expect((await outcome(order.id, session.id, "confirmee")).statut).toBe("expiree");
  });

  it("is not available to the pilotage role", async () => {
    const payload = await getPayload();
    const order = await createOrder({ statut: "confirmee", referent, box });
    await expect(
      payload.update({
        collection: "commandes",
        id: order.id,
        data: { statut: "annulee" },
        user: pilotage,
        overrideAccess: false,
      }),
    ).rejects.toThrow();
    const [row] = await query<{ statut: string }>(
      sql`select statut::text as statut from commandes where id = ${order.id}`,
    );
    expect(row?.statut).toBe("confirmee");
  });
});
