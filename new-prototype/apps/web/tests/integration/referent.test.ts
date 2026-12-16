import { beforeAll, describe, expect, it } from "vitest";
import type { Box, Commande, Produit, Referent } from "@/payload-types";
import { query, sql } from "@/server/db";
import { getPayload } from "@/server/payload";
import {
  cancelByReferent,
  getDashboard,
  getOrder,
  getPlanning,
  getProfile,
  handOver,
  listFreeSlots,
  listStock,
  logCallback,
  markNoShow,
  type RemiseInput,
  reschedule,
  saveProfile,
  saveSlots,
  saveStock,
} from "@/server/referent";
import { getSessionById } from "@/server/session";
import { createBox, createOrder, createReferent, createSession, createTheme } from "./factories";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let box: Box;
let produits: Produit[];
let referentA: Referent;
let referentB: Referent;

const remiseSimple: RemiseInput = {
  type: "box_commandee",
  origineOrientation: "pair",
  sujetsAbordes: ["vie_affective", "consentement"],
  orientations: ["cegidd"],
  dureeEchange: "5_15",
  note: "Échange sur le préservatif interne.",
};

type Row = Record<string, unknown>;

async function orderRow(id: number): Promise<Row> {
  const [row] = await query<Row>(
    sql`select statut::text as statut, prenom, telephone, telephone_hash, jeton_hash, empreinte_ip,
               donnees_effacees_le, remise_type::text as remise_type, remise_note,
               remise_duree_echange::text as remise_duree_echange, annulee_par::text as annulee_par,
               annulation_motif, nb_rappels::int as nb_rappels, creneau_debut, rappel_envoye_le
          from commandes where id = ${id}`,
  );
  if (!row) throw new Error(`Order ${id} not found`);
  return row;
}

async function stockOf(referentId: number, produitId: number): Promise<number> {
  const [row] = await query<{ quantite: number }>(
    sql`select quantite::int as quantite from stocks
         where referent_id = ${referentId} and produit_id = ${produitId}`,
  );
  return row?.quantite ?? -1;
}

async function historique(id: number) {
  const payload = await getPayload();
  const doc = await payload.findByID({ collection: "commandes", id, depth: 0 });
  return doc.historique ?? [];
}

async function lastOutbox(commandeId: number) {
  const [row] = await query<{ gabarit: string; canal: string; corps: string | null }>(
    sql`select gabarit::text as gabarit, canal::text as canal, corps from messages
         where commande_id = ${commandeId} order by id desc limit 1`,
  );
  return row;
}

beforeAll(async () => {
  ({ box, produits } = await createBox({ produits: 2 }));
  ({ referent: referentA } = await createReferent({ produits, quantite: 5 }));
  ({ referent: referentB } = await createReferent({ produits, quantite: 5 }));
});

describe("isolation between référents", () => {
  let orderA: Commande;

  beforeAll(async () => {
    orderA = await createOrder({ statut: "confirmee", referent: referentA, box });
  });

  it("référent B cannot read référent A's order, even with the exact code", async () => {
    expect(await getOrder(referentA.id, orderA.code)).not.toBeNull();
    expect(await getOrder(referentB.id, orderA.code)).toBeNull();
    expect(await getOrder(referentB.id, orderA.code.toLowerCase().replace("-", ""))).toBeNull();
  });

  it("référent B's dashboard never lists référent A's orders", async () => {
    const dashboard = await getDashboard(referentB.id);
    const codes = [
      ...dashboard.aujourdhui,
      ...dashboard.aVenir,
      ...dashboard.aRappeler,
      ...dashboard.remisesRecentes,
    ].map((o) => o.code);
    expect(codes).not.toContain(orderA.code);
    const own = await getDashboard(referentA.id);
    expect(own.aVenir.map((o) => o.code)).toContain(orderA.code);
  });

  it("référent B cannot act on référent A's order", async () => {
    const after = new Date(new Date(orderA.creneauDebut).getTime() + HOUR);
    for (const result of [
      await handOver(referentB.id, orderA.code, remiseSimple),
      await markNoShow(referentB.id, orderA.code, { now: after }),
      await logCallback(referentB.id, orderA.code),
      await reschedule(referentB.id, orderA.code, "2099-01-01T14:00"),
      await cancelByReferent(referentB.id, orderA.code, "Tentative d'un autre référent"),
    ]) {
      expect(result).toMatchObject({ ok: false, code: "introuvable" });
    }
    const row = await orderRow(orderA.id);
    expect(row.statut).toBe("confirmee");
    expect(row.prenom).toBe("Camille");
    expect(await stockOf(referentA.id, produits[0]!.id)).toBe(5);
  });

  it("stock and slots saved by B only change B's own records", async () => {
    const saved = await saveStock(referentB.id, [
      { produitId: produits[0]!.id, quantite: 42, seuilAlerte: 4 },
    ]);
    expect(saved).toEqual({ ok: true });
    expect(await stockOf(referentB.id, produits[0]!.id)).toBe(42);
    expect(await stockOf(referentA.id, produits[0]!.id)).toBe(5);

    const before = await getPlanning(referentA.id);
    expect(
      await saveSlots(referentB.id, [{ jour: 1, debut: "08:00", fin: "09:00", capacite: 1 }], []),
    ).toEqual({ ok: true });
    expect(await getPlanning(referentA.id)).toEqual(before);
    expect((await getPlanning(referentB.id)).creneaux).toEqual([
      { jour: 1, debut: "08:00", fin: "09:00", capacite: 1 },
    ]);
    await saveSlots(
      referentB.id,
      [
        { jour: 2, debut: "14:00", fin: "16:00", capacite: 3 },
        { jour: 4, debut: "09:00", fin: "11:00", capacite: 2 },
      ],
      [],
    );
  });

  it("unknown or malformed codes read as not found", async () => {
    expect(await getOrder(referentA.id, "pas un code")).toBeNull();
    expect(await getOrder(referentA.id, "TMP-ZZZZ")).toBeNull();
  });

  it("an order still awaiting its SMS confirmation reads as not found everywhere", async () => {
    const pending = await createOrder({ statut: "a_confirmer", referent: referentA, box });
    const after = new Date(new Date(pending.creneauDebut).getTime() + HOUR);
    expect(await getOrder(referentA.id, pending.code)).toBeNull();
    for (const result of [
      await handOver(referentA.id, pending.code, remiseSimple),
      await markNoShow(referentA.id, pending.code, { now: after }),
      await logCallback(referentA.id, pending.code),
      await reschedule(referentA.id, pending.code, "2099-01-01T14:00"),
      await cancelByReferent(referentA.id, pending.code, "Le jeune ne viendra pas"),
    ]) {
      expect(result).toMatchObject({ ok: false, code: "introuvable" });
    }
    const dashboard = await getDashboard(referentA.id);
    expect(
      [...dashboard.aujourdhui, ...dashboard.aVenir, ...dashboard.aRappeler].map((o) => o.code),
    ).not.toContain(pending.code);
    expect(await orderRow(pending.id)).toMatchObject({ statut: "a_confirmer", prenom: "Camille" });
    expect(await stockOf(referentA.id, produits[0]!.id)).toBe(5);

    await query(
      sql`update commandes set statut = 'confirmee', confirmee_le = now() where id = ${pending.id}`,
    );
    expect((await getOrder(referentA.id, pending.code))?.prenom).toBe("Camille");
  });
});

describe("order page", () => {
  it("shows the phone while active, the quiz facts and the boxes already handed over to the number", async () => {
    const { session } = await createSession({ points: 340 });
    const payload = await getPayload();
    const { theme } = await createTheme({ questions: 1 });
    await payload.update({
      collection: "sessions-jeunes",
      id: session.id,
      data: { quizTermines: 2, themesTermines: [theme.id] },
    });
    const telephone = "0639981234";
    const past = await createOrder({
      statut: "confirmee",
      referent: referentB,
      box,
      telephone,
    });
    await handOver(referentB.id, past.code, remiseSimple);
    const order = await createOrder({
      statut: "confirmee",
      referent: referentA,
      box,
      telephone,
      session,
    });
    const detail = await getOrder(referentA.id, order.code);
    expect(detail).not.toBeNull();
    expect(detail?.telephone).toEqual({ affiche: "06 39 98 12 34", lien: "tel:+262639981234" });
    expect(detail?.prenom).toBe("Camille");
    expect(detail?.tranche).toBe("15 – 17 ans");
    expect(detail?.produits.map((p) => p.nom).toSorted()).toEqual(
      produits.map((p) => p.nom).toSorted(),
    );
    expect(detail?.quiz).toEqual({ points: 340, quizTermines: 2, themes: [theme.titre] });
    expect(detail?.dejaRemises?.nombre).toBe(1);
    expect(detail?.dejaRemises?.derniereLe).not.toBeNull();
    expect(detail?.actions).toMatchObject({ remettre: true, nonVenu: false, annuler: true });

    await handOver(referentA.id, order.code, remiseSimple);
    const after = await getOrder(referentA.id, order.code);
    expect(after?.telephone).toBeNull();
    expect(after?.prenom).toBeNull();
    expect(after?.remise?.orientations).toEqual(["cegidd"]);
    expect(after?.actions).toEqual({
      remettre: false,
      nonVenu: false,
      rappel: false,
      reprogrammer: false,
      annuler: false,
    });
  });
});

describe("hand-over", () => {
  it("sets remise, records the exchange, decrements the stock, erases personal data and keeps history", async () => {
    const { referent } = await createReferent({ produits, quantite: 3 });
    const order = await createOrder({ statut: "confirmee", referent, box });
    const result = await handOver(referent.id, order.code, remiseSimple);
    expect(result).toEqual({ ok: true, stockInsuffisant: [] });

    const row = await orderRow(order.id);
    expect(row).toMatchObject({
      statut: "remise",
      prenom: null,
      telephone: null,
      jeton_hash: null,
      empreinte_ip: null,
      remise_type: "box_commandee",
      remise_duree_echange: "5_15",
      remise_note: "Échange sur le préservatif interne.",
    });
    expect(row.telephone_hash).toBeTruthy();
    expect(row.donnees_effacees_le).not.toBeNull();
    for (const produit of produits) expect(await stockOf(referent.id, produit.id)).toBe(2);

    const last = (await historique(order.id)).at(-1);
    expect(last).toMatchObject({ statut: "remise", acteur: "referent" });
    const [event] = await query<{ total: number }>(
      sql`select count(*)::int as total from evenements
           where type = 'commande_remise' and referent_id = ${referent.id}`,
    );
    expect(event?.total).toBe(1);

    expect(await handOver(referent.id, order.code, remiseSimple)).toMatchObject({
      ok: false,
      code: "transition_interdite",
    });
    for (const produit of produits) expect(await stockOf(referent.id, produit.id)).toBe(2);
  });

  it("never takes the stock below zero and reports the short products", async () => {
    const { referent } = await createReferent({ produits, quantite: 0 });
    const order = await createOrder({ statut: "confirmee", referent, box });
    const result = await handOver(referent.id, order.code, remiseSimple);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.stockInsuffisant.toSorted()).toEqual(produits.map((p) => p.nom).toSorted());
    for (const produit of produits) expect(await stockOf(referent.id, produit.id)).toBe(0);
  });

  it("records another box or a partial kit and decrements what was really handed over", async () => {
    const { box: autre, produits: autres } = await createBox({ produits: 1 });
    const { referent } = await createReferent({ produits: [...produits, ...autres], quantite: 4 });

    const first = await createOrder({ statut: "confirmee", referent, box });
    expect(
      await handOver(referent.id, first.code, {
        ...remiseSimple,
        type: "autre_box",
        boxRemiseId: autre.id,
      }),
    ).toMatchObject({ ok: true });
    expect(await stockOf(referent.id, autres[0]!.id)).toBe(3);
    expect(await stockOf(referent.id, produits[0]!.id)).toBe(4);

    const second = await createOrder({ statut: "confirmee", referent, box });
    expect(
      await handOver(referent.id, second.code, {
        ...remiseSimple,
        type: "kit_partiel",
        produitsRemis: [{ produitId: produits[1]!.id, quantite: 2 }],
      }),
    ).toMatchObject({ ok: true });
    expect(await stockOf(referent.id, produits[1]!.id)).toBe(2);
    expect(await stockOf(referent.id, produits[0]!.id)).toBe(4);
    const detail = await getOrder(referent.id, second.code);
    expect(detail?.remise?.produitsRemis).toEqual([{ nom: produits[1]!.nom, quantite: 2 }]);
  });

  it("refuses incomplete or identifying answers and leaves the order untouched", async () => {
    const order = await createOrder({ statut: "confirmee", referent: referentA, box });
    const cases: [Partial<RemiseInput>, string][] = [
      [{ type: "autre_box", boxRemiseId: null }, "boxRemise"],
      [{ type: "kit_partiel", produitsRemis: [] }, "produitsRemis"],
      [
        { type: "kit_partiel", produitsRemis: [{ produitId: produits[0]!.id, quantite: 0 }] },
        "produitsRemis",
      ],
      [{ orientations: [] }, "orientations"],
      [{ orientations: ["aucune", "pmi"] }, "orientations"],
      [{ note: "Rappeler au 06 94 12 34 56" }, "note"],
      [{ note: "Écrire à camille@example.org" }, "note"],
      [{ note: "x".repeat(501) }, "note"],
    ];
    for (const [change, champ] of cases) {
      expect(
        await handOver(referentA.id, order.code, { ...remiseSimple, ...change }),
      ).toMatchObject({
        ok: false,
        code: "remise_invalide",
        champ,
      });
    }
    expect((await orderRow(order.id)).statut).toBe("confirmee");
  });

  it("reports every invalid field of the hand-over form at once", async () => {
    const order = await createOrder({ statut: "confirmee", referent: referentA, box });
    const stockAvant = await stockOf(referentA.id, produits[0]!.id);
    const result = await handOver(referentA.id, order.code, {
      type: "",
      origineOrientation: "",
      sujetsAbordes: ["inconnu"],
      orientations: [],
      dureeEchange: "",
      note: "Son numéro : 06 94 12 34 56",
    });
    expect(result).toMatchObject({
      ok: false,
      code: "remise_invalide",
      champ: "type",
      message: "5 champs sont à corriger : ils sont signalés dans le formulaire.",
      erreurs: {
        type: "Indiquez ce qui a été remis.",
        origineOrientation: "Indiquez l'origine de l'orientation.",
        orientations: "Indiquez l'orientation proposée (ou « Aucune »).",
        dureeEchange: "Indiquez la durée de l'échange.",
        note: "La note ne doit contenir ni numéro de téléphone ni adresse e-mail.",
      },
    });

    const payload = await getPayload();
    const retire = await payload.create({
      collection: "produits",
      data: { nom: "Article retiré", actif: false },
      depth: 0,
    });
    const kit = await handOver(referentA.id, order.code, {
      ...remiseSimple,
      type: "kit_partiel",
      produitsRemis: [{ produitId: retire.id, quantite: 1 }],
      orientations: ["aucune", "pmi"],
    });
    expect(kit).toMatchObject({
      ok: false,
      champ: "produitsRemis",
      erreurs: {
        produitsRemis: "Un des articles choisis n'est plus disponible.",
        orientations: "« Aucune » ne peut pas être cochée avec une autre orientation.",
      },
    });
    expect((await orderRow(order.id)).statut).toBe("confirmee");
    expect(await stockOf(referentA.id, produits[0]!.id)).toBe(stockAvant);
  });
});

describe("no-show, call-back, reschedule, hand-over", () => {
  it("follows the whole path and sends the reschedule SMS", async () => {
    const { referent } = await createReferent({ produits, quantite: 5 });
    const debut = new Date(Date.now() - 3 * HOUR);
    const order = await createOrder({ statut: "confirmee", referent, box, creneauDebut: debut });

    expect(
      await markNoShow(referent.id, order.code, { now: new Date(debut.getTime() - HOUR) }),
    ).toMatchObject({ ok: false, code: "trop_tot" });
    expect(await markNoShow(referent.id, order.code)).toEqual({ ok: true });
    expect((await orderRow(order.id)).statut).toBe("non_venu");
    expect((await orderRow(order.id)).telephone).not.toBeNull();
    expect((await getDashboard(referent.id)).aRappeler.map((o) => o.code)).toContain(order.code);

    expect(await logCallback(referent.id, order.code)).toEqual({ ok: true });
    expect((await orderRow(order.id)).nb_rappels).toBe(1);
    expect((await historique(order.id)).at(-1)).toMatchObject({
      statut: "non_venu",
      acteur: "referent",
      detail: "Rappel effectué",
    });

    const slots = await listFreeSlots(referent.id);
    const slot = slots[0];
    if (!slot) throw new Error("The factory référent should offer upcoming slots");
    expect(await reschedule(referent.id, order.code, "1999-01-01T14:00")).toMatchObject({
      ok: false,
      code: "creneau_indisponible",
    });
    const moved = await reschedule(referent.id, order.code, slot.cle);
    expect(moved).toEqual({ ok: true, creneau: slot.libelle });
    const row = await orderRow(order.id);
    expect(row.statut).toBe("confirmee");
    expect(new Date(row.creneau_debut as string).toISOString()).toBe(slot.debut);
    expect(await lastOutbox(order.id)).toMatchObject({
      gabarit: "commande_reprogrammee",
      canal: "sms",
    });
    expect(
      (await listFreeSlots(referent.id)).find((s) => s.cle === slot.cle)?.placesRestantes,
    ).toBe(slot.placesRestantes - 1);

    expect(await handOver(referent.id, order.code, remiseSimple)).toMatchObject({ ok: true });
    expect((await orderRow(order.id)).statut).toBe("remise");
    expect((await historique(order.id)).map((h) => h.statut)).toEqual([
      "confirmee",
      "non_venu",
      "non_venu",
      "confirmee",
      "remise",
    ]);
  });

  it("refuses a reschedule on a full slot and a call-back on a confirmed order", async () => {
    const { referent } = await createReferent();
    const slot = (await listFreeSlots(referent.id))[0];
    if (!slot) throw new Error("The factory référent should offer upcoming slots");
    for (let index = 0; index < slot.placesRestantes; index += 1) {
      await createOrder({ statut: "confirmee", referent, box, creneauDebut: new Date(slot.debut) });
    }
    const noShow = await createOrder({
      statut: "non_venu",
      referent,
      box,
      creneauDebut: new Date(Date.now() - 2 * DAY),
    });
    expect(await reschedule(referent.id, noShow.code, slot.cle)).toMatchObject({
      ok: false,
      code: "creneau_complet",
    });
    expect((await orderRow(noShow.id)).statut).toBe("non_venu");

    const confirmed = await createOrder({ statut: "confirmee", referent, box });
    expect(await logCallback(referent.id, confirmed.code)).toMatchObject({
      ok: false,
      code: "transition_interdite",
    });
    expect(await reschedule(referent.id, confirmed.code, slot.cle)).toMatchObject({
      ok: false,
      code: "transition_interdite",
    });
  });
});

describe("cancellation by the référent", () => {
  it("cancels with a reason, refunds the points, erases personal data and warns the young person", async () => {
    const { session } = await createSession({ points: 0 });
    const order = await createOrder({ statut: "confirmee", referent: referentA, box, session });
    expect(await cancelByReferent(referentA.id, order.code, " ")).toMatchObject({
      ok: false,
      code: "motif_invalide",
    });
    for (const motif of ["Rappeler au 06 94 12 34 56", "Écrire à camille@example.org"]) {
      expect(await cancelByReferent(referentA.id, order.code, motif)).toMatchObject({
        ok: false,
        code: "motif_invalide",
      });
    }
    const result = await cancelByReferent(referentA.id, order.code, "Structure fermée ce jour-là");
    expect(result).toEqual({ ok: true, pointsRendus: 1000 });
    expect((await getSessionById(session.id))?.points).toBe(1000);
    expect(await orderRow(order.id)).toMatchObject({
      statut: "annulee",
      annulee_par: "referent",
      annulation_motif: "Structure fermée ce jour-là",
      prenom: null,
      telephone: null,
    });
    expect(await lastOutbox(order.id)).toMatchObject({ gabarit: "commande_annulee", canal: "sms" });
    expect(await cancelByReferent(referentA.id, order.code, "Deuxième fois")).toMatchObject({
      ok: false,
      code: "transition_interdite",
    });
  });
});

describe("weekly slots and closures", () => {
  it("refuses invalid slots and closures, keeps the previous planning", async () => {
    const { referent } = await createReferent();
    const before = await getPlanning(referent.id);
    const invalid: Parameters<typeof saveSlots>[1][] = [
      [{ jour: 2, debut: "14:00", fin: "13:00", capacite: 2 }],
      [{ jour: 2, debut: "07:00", fin: "09:00", capacite: 2 }],
      [{ jour: 2, debut: "14:00", fin: "16:00", capacite: 0 }],
      [{ jour: 9, debut: "14:00", fin: "16:00", capacite: 2 }],
      [
        { jour: 3, debut: "14:00", fin: "16:00", capacite: 2 },
        { jour: 3, debut: "15:00", fin: "17:00", capacite: 2 },
      ],
    ];
    for (const creneaux of invalid) {
      expect(await saveSlots(referent.id, creneaux, [])).toMatchObject({
        ok: false,
        code: "creneaux_invalides",
      });
    }
    expect(
      await saveSlots(referent.id, before.creneaux, [{ du: "2027-01-10", au: "2027-01-02" }]),
    ).toMatchObject({ ok: false, code: "fermetures_invalides" });
    expect(
      await saveSlots(referent.id, before.creneaux, [{ du: "2027-02-30", au: "2027-03-02" }]),
    ).toMatchObject({ ok: false, code: "fermetures_invalides" });
    expect(await getPlanning(referent.id)).toEqual(before);
  });

  it("saves slots and closures, and closures remove the offered occurrences", async () => {
    const { referent } = await createReferent();
    const slots = await listFreeSlots(referent.id);
    const firstDay = slots[0]?.cle.slice(0, 10);
    if (!firstDay) throw new Error("The factory référent should offer upcoming slots");
    const creneaux = [
      { jour: 2, debut: "14:00", fin: "16:00", capacite: 3 },
      { jour: 4, debut: "09:00", fin: "11:00", capacite: 2 },
    ];
    expect(
      await saveSlots(referent.id, creneaux, [{ du: firstDay, au: firstDay, motif: "Formation" }]),
    ).toEqual({ ok: true });
    expect(await getPlanning(referent.id)).toEqual({
      creneaux,
      fermetures: [{ du: firstDay, au: firstDay, motif: "Formation" }],
    });
    const after = await listFreeSlots(referent.id);
    expect(after.some((s) => s.cle.startsWith(firstDay))).toBe(false);
    expect(after.length).toBe(slots.filter((s) => !s.cle.startsWith(firstDay)).length);
  });
});

describe("stock", () => {
  it("lists every active product, flags low stock and refuses invalid quantities", async () => {
    const { referent } = await createReferent({ produits: [produits[0]!], quantite: 2 });
    const lignes = await listStock(referent.id);
    const first = lignes.find((l) => l.produitId === produits[0]!.id);
    const second = lignes.find((l) => l.produitId === produits[1]!.id);
    expect(first).toMatchObject({ quantite: 2, bas: true });
    expect(second).toMatchObject({ quantite: 0, bas: false });
    expect((await getDashboard(referent.id)).stockBas.map((s) => s.produit)).toContain(
      produits[0]!.nom,
    );

    expect(
      await saveStock(referent.id, [
        { produitId: produits[0]!.id, quantite: -1, seuilAlerte: null },
      ]),
    ).toMatchObject({ ok: false, code: "stock_invalide" });
    expect(
      await saveStock(referent.id, [
        { produitId: produits[0]!.id, quantite: 1.5, seuilAlerte: null },
      ]),
    ).toMatchObject({ ok: false, code: "stock_invalide" });

    expect(
      await saveStock(referent.id, [
        { produitId: produits[0]!.id, quantite: 20, seuilAlerte: 5 },
        { produitId: produits[1]!.id, quantite: 7, seuilAlerte: null },
      ]),
    ).toEqual({ ok: true });
    expect(await stockOf(referent.id, produits[0]!.id)).toBe(20);
    expect(await stockOf(referent.id, produits[1]!.id)).toBe(7);
    expect((await getDashboard(referent.id)).stockBas).toEqual([]);
  });
});

describe("account", () => {
  it("validates the alert channel and stores the alert phone in E.164", async () => {
    const { referent } = await createReferent();
    const base = {
      structure: "Infirmerie du collège",
      adresse: "2 rue des Écoles",
      horaires: "Lundi au vendredi, 8 h – 16 h",
    };
    expect(
      await saveProfile(referent.id, { ...base, canalAlerte: "sms", telephoneAlerte: "" }),
    ).toMatchObject({ ok: false, champ: "telephoneAlerte" });
    expect(
      await saveProfile(referent.id, {
        ...base,
        canalAlerte: "sms",
        telephoneAlerte: "0594 12 34 56",
      }),
    ).toMatchObject({ ok: false, champ: "telephoneAlerte" });
    expect(
      await saveProfile(referent.id, {
        ...base,
        structure: " ",
        canalAlerte: "email",
        telephoneAlerte: "",
      }),
    ).toMatchObject({ ok: false, champ: "structure" });
    expect(
      await saveProfile(referent.id, {
        ...base,
        canalAlerte: "email_sms",
        telephoneAlerte: "06 39 98 00 11",
      }),
    ).toEqual({ ok: true });
    const profil = await getProfile(referent.id);
    expect(profil).toMatchObject({
      structure: "Infirmerie du collège",
      canalAlerte: "email_sms",
      telephoneAlerte: "06 39 98 00 11",
    });
    const [row] = await query<{ telephone_alerte: string }>(
      sql`select telephone_alerte from referents where id = ${referent.id}`,
    );
    expect(row?.telephone_alerte).toBe("+262639980011");
  });
});
