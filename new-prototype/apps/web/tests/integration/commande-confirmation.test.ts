import { beforeAll, describe, expect, it } from "vitest";
import type { Box } from "@/payload-types";
import {
  cancelOrderByYouth,
  confirmOrder,
  createOrder,
  getActiveOrderForSession,
  getOrderByToken,
  MESSAGES,
  resendConfirmation,
} from "@/server/commandes";
import { query, sql } from "@/server/db";
import { spendPoints } from "@/server/session";
import {
  boxWithLanguages,
  createLieu,
  e164,
  type Lieu,
  orderInput,
  orderRow,
  player,
  pointsOf,
  tokenOf,
} from "./commande-helpers";
import { fictionalPhone } from "./factories";

let box: Box;
let lieu: Lieu;

beforeAll(async () => {
  ({ box } = await boxWithLanguages());
  lieu = await createLieu({ canalAlerte: "email_sms", telephoneAlerte: "06 39 98 00 01" });
});

async function placed(options: { lieu?: Lieu; telephone?: string } = {}) {
  const joueur = await player();
  const telephone = options.telephone ?? (await fictionalPhone());
  const result = await createOrder(
    await orderInput(box, options.lieu ?? lieu, { telephone, prenom: "Maëlys" }),
    { jar: joueur.jar, demo: true },
  );
  if (!result.ok) throw new Error(result.message);
  return { ...joueur, telephone, code: result.code, jeton: tokenOf(result.lienDemo) };
}

async function messagesOf(orderId: number) {
  return query<{
    canal: string;
    gabarit: string;
    destinataire_masque: string;
    corps: string | null;
    referent_id: number | null;
  }>(
    sql`select canal::text as canal, gabarit::text as gabarit, destinataire_masque, corps, referent_id
          from messages where commande_id = ${orderId} order by id`,
  );
}

describe("confirmOrder", () => {
  it("confirms once, spends the points once and alerts the référent", async () => {
    const { session, jar, code, jeton, telephone } = await placed();
    expect(await pointsOf(session.id)).toBe(1500);

    const first = await confirmOrder(jeton);
    expect(first).toMatchObject({ ok: true, nouvelle: true });
    if (!first.ok) return;
    expect(first.commande).toMatchObject({ code, statut: "confirmee", annulable: true });
    expect(first.commande.articles.map((a) => a.quantite)).toEqual([2, 1]);
    expect(await pointsOf(session.id)).toBe(500);
    const row = await orderRow(code);
    expect(row).toMatchObject({ statut: "confirmee", points_depenses: 1000 });
    expect(row.alerte_referent_le).not.toBeNull();

    const again = await confirmOrder(jeton);
    expect(again).toMatchObject({ ok: true, nouvelle: false });
    expect(await pointsOf(session.id)).toBe(500);
    expect((await getActiveOrderForSession(jar))?.code).toBe(code);

    const messages = await messagesOf(row.id);
    expect(messages.map((m) => `${m.canal}:${m.gabarit}`)).toEqual([
      "sms:lien_confirmation",
      "sms:commande_confirmee",
      "sms:alerte_referent",
      "email:alerte_referent",
    ]);
    const alerts = messages.filter((m) => m.gabarit === "alerte_referent");
    for (const alert of alerts) {
      expect(alert.referent_id).toBe(lieu.referent.id);
      expect(alert.corps).toContain(code);
      expect(alert.corps).not.toMatch(/Maëlys|Maelys/);
      expect(alert.corps).not.toContain(telephone);
      expect(alert.corps).not.toContain(e164(telephone));
    }
  });

  it("is safe against a double click: two concurrent openings spend the points once", async () => {
    const { session, jeton } = await placed();
    const results = await Promise.all([confirmOrder(jeton), confirmOrder(jeton)]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(results.filter((result) => result.ok && result.nouvelle)).toHaveLength(1);
    expect(await pointsOf(session.id)).toBe(500);
  });

  it("refuses an expired link and an unknown one", async () => {
    const { code, jeton } = await placed();
    await query(
      sql`update commandes set jeton_expire_le = now() - interval '1 minute' where code = ${code}`,
    );
    expect(await confirmOrder(jeton)).toEqual({
      ok: false,
      code: "lien_expire",
      message: MESSAGES.lienExpire,
    });
    expect((await orderRow(code)).statut).toBe("a_confirmer");
    expect(await confirmOrder("x".repeat(43))).toMatchObject({
      code: "lien_invalide",
      message: MESSAGES.lienInvalide,
    });
    expect(await confirmOrder("../../etc")).toMatchObject({ code: "lien_invalide" });
  });

  it("cancels the order when the points were spent meanwhile", async () => {
    const { session, code, jeton } = await placed();
    await spendPoints(session.id, 1000);
    expect(await confirmOrder(jeton)).toEqual({
      ok: false,
      code: "points_insuffisants",
      message: MESSAGES.pointsConfirmation,
    });
    expect(await orderRow(code)).toMatchObject({ statut: "annulee", annulee_par: "systeme" });
    expect(await pointsOf(session.id)).toBe(500);
  });

  it("confirms without a session but flags the order", async () => {
    const { session, code, jeton } = await placed();
    await query(sql`delete from sessions_jeunes where id = ${session.id}`);
    expect(await confirmOrder(jeton)).toMatchObject({ ok: true, nouvelle: true });
    const [row] = await query<{ signalee: boolean; motifs: string[]; points: number }>(
      sql`select c.signalee, c.points_depenses::int as points,
                 array(select value::text from commandes_motifs_signalement where parent_id = c.id) as motifs
            from commandes c where c.code = ${code}`,
    );
    expect(row).toMatchObject({ signalee: true, motifs: ["session_repetee"], points: 0 });
  });
});

describe("cancelOrderByYouth", () => {
  it("refunds a confirmed order cancelled before the slot and erases personal data", async () => {
    const { session, code, jeton } = await placed();
    await confirmOrder(jeton);
    expect(await pointsOf(session.id)).toBe(500);
    const result = await cancelOrderByYouth({ jeton });
    expect(result).toEqual({ ok: true, code, pointsRendus: 1000 });
    expect(await pointsOf(session.id)).toBe(1500);
    const row = await orderRow(code);
    expect(row).toMatchObject({
      statut: "annulee",
      annulee_par: "jeune",
      prenom: null,
      telephone: null,
      jeton_hash: null,
      empreinte_ip: null,
    });
    expect(row.telephone_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.donnees_effacees_le).not.toBeNull();
    expect((await messagesOf(row.id)).map((m) => m.gabarit)).toContain("commande_annulee");
    expect(await getOrderByToken(jeton)).toBeNull();
    expect(await cancelOrderByYouth({ jeton })).toMatchObject({ ok: false, code: "introuvable" });
  });

  it("cancels an order awaiting confirmation from the session, without refund or SMS", async () => {
    const { session, jar, code } = await placed();
    const result = await cancelOrderByYouth({ jar, seulementAConfirmer: true });
    expect(result).toEqual({ ok: true, code, pointsRendus: 0 });
    expect(await pointsOf(session.id)).toBe(1500);
    const row = await orderRow(code);
    expect((await messagesOf(row.id)).map((m) => m.gabarit)).toEqual(["lien_confirmation"]);
    expect(await getActiveOrderForSession(jar)).toBeNull();
  });

  it("refuses once the slot has started, and gives no points back", async () => {
    const { session, code, jeton } = await placed();
    await confirmOrder(jeton);
    const view = await getOrderByToken(jeton);
    const afterStart = new Date(new Date(view?.creneau.debut ?? 0).getTime() + 60_000);
    expect(await cancelOrderByYouth({ jeton }, { now: afterStart })).toEqual({
      ok: false,
      code: "creneau_passe",
      message: MESSAGES.creneauPasse,
    });
    expect((await orderRow(code)).statut).toBe("confirmee");
    expect(await pointsOf(session.id)).toBe(500);
  });
});

describe("resendConfirmation", () => {
  it("respects the cool-down, renews the link and caps SMS per number per day", async () => {
    const { jar, code, jeton } = await placed();
    const early = await resendConfirmation({ jar });
    expect(early).toMatchObject({ ok: false, code: "trop_tot" });

    const t1 = new Date(Date.now() + 61_000);
    const second = await resendConfirmation({ jar, now: t1 });
    expect(second).toMatchObject({ ok: true, prochainRenvoiDans: 60 });
    expect(await confirmOrder(jeton, { now: t1 })).toMatchObject({ code: "lien_invalide" });

    const t2 = new Date(Date.now() + 122_000);
    expect(await resendConfirmation({ jar, now: t2 })).toMatchObject({ ok: true });
    const t3 = new Date(Date.now() + 183_000);
    expect(await resendConfirmation({ jar, now: t3 })).toEqual({
      ok: false,
      code: "trop_de_tentatives",
      message: MESSAGES.tropDeTentatives,
    });

    const row = await orderRow(code);
    const [last] = await query<{ corps: string }>(
      sql`select corps from messages where commande_id = ${row.id} and gabarit = 'lien_confirmation'
           order by id desc limit 1`,
    );
    const nouveau = last?.corps.match(/\/c\/([A-Za-z0-9_-]{43})/)?.[1] as string;
    expect(await confirmOrder(nouveau)).toMatchObject({ ok: true, nouvelle: true });
  });
});

describe("privacy", () => {
  it("keeps first names and phone numbers out of events and of the outbox recipients", async () => {
    const { telephone, jeton } = await placed();
    await confirmOrder(jeton);
    await cancelOrderByYouth({ jeton });
    const digits = e164(telephone).slice(-9);
    const events = await query<{ row: string }>(
      sql`select row_to_json(e)::text as row from evenements e`,
    );
    for (const { row } of events) {
      expect(row).not.toContain("Maëlys");
      expect(row).not.toContain(digits);
    }
    const messages = await query<{
      destinataire_masque: string | null;
      erreur: string | null;
      corps: string | null;
    }>(sql`select destinataire_masque, erreur, corps from messages`);
    for (const message of messages) {
      expect(message.destinataire_masque ?? "").not.toContain(digits);
      expect(message.corps ?? "").not.toContain("Maëlys");
      expect(message.erreur ?? "").not.toContain(digits);
    }
    const [orders] = await query<{ total: number }>(
      sql`select count(*)::int as total from commandes
           where referent_id = ${lieu.referent.id} and statut in ('remise', 'expiree', 'annulee')
             and (prenom is not null or telephone is not null or jeton_hash is not null)`,
    );
    expect(orders?.total).toBe(0);
  });
});
