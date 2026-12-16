import { addDays, formatDateLong, PHONE_ERROR_MESSAGES } from "@repo/domain";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Box, Produit } from "@/payload-types";
import {
  createOrder,
  getSessionOrderStatus,
  listReferents,
  MESSAGES,
  readPanier,
  writePanier,
} from "@/server/commandes";
import { query, sql } from "@/server/db";
import { loadParametres, PARAMETRES_PAR_DEFAUT } from "@/server/parametres";
import { getPayload } from "@/server/payload";
import {
  boxWithLanguages,
  createLieu,
  e164,
  firstSlot,
  type Lieu,
  orderInput,
  orderRow,
  player,
  setParametres,
} from "./commande-helpers";
import {
  createBox,
  createOrder as createOrderRow,
  fictionalPhone,
  MemoryCookieJar,
} from "./factories";

let box: Box;
let produits: Produit[];
let lieu: Lieu;

beforeAll(async () => {
  ({ box, produits } = await boxWithLanguages());
  lieu = await createLieu();
});

// Back to the defaults: other files expect the global to hold them.
afterEach(async () => {
  const { commandesOuvertes, seuilPointsCommande, messageCommandesFermees } = PARAMETRES_PAR_DEFAUT;
  await setParametres({ commandesOuvertes, seuilPointsCommande, messageCommandesFermees });
});

describe("createOrder guards", () => {
  it("needs a session", async () => {
    const result = await createOrder(await orderInput(box, lieu), { jar: new MemoryCookieJar() });
    expect(result).toMatchObject({ ok: false, code: "session_introuvable" });
  });

  it("refuses when orders are closed, with the back-office message", async () => {
    await setParametres({
      commandesOuvertes: false,
      messageCommandesFermees: "Les commandes reprennent lundi.",
    });
    const { jar } = await player();
    const result = await createOrder(await orderInput(box, lieu), { jar });
    expect(result).toEqual({
      ok: false,
      code: "commandes_fermees",
      message: "Les commandes reprennent lundi.",
    });
  });

  it("refuses the 25 and over", async () => {
    const { jar } = await player({ trancheAge: "25-plus" });
    const result = await createOrder(await orderInput(box, lieu), { jar });
    expect(result).toEqual({ ok: false, code: "hors_age", message: MESSAGES.horsAge });
  });

  it("refuses a balance under the threshold with the 'Presque !' message", async () => {
    const { jar } = await player({ points: 999 });
    const result = await createOrder(await orderInput(box, lieu), { jar });
    expect(result).toMatchObject({ ok: false, code: "points_insuffisants" });
    if (result.ok) return;
    expect(result.message).toMatch(
      /^Pour accéder à la commande de box gratuite, il faut 1\s000 points\. Réponds aux quiz pour en gagner !$/u,
    );
  });
});

describe("createOrder validation", () => {
  it("refuses a box closed to the band", async () => {
    const payload = await getPayload();
    const { box: majeurs } = await createBox();
    await payload.update({
      collection: "boxes",
      id: majeurs.id,
      data: { tranchesAge: ["18-24"] },
      depth: 0,
    });
    const { jar } = await player({ trancheAge: "11-14" });
    const result = await createOrder(await orderInput(majeurs, lieu, { langueLivret: null }), {
      jar,
    });
    expect(result).toMatchObject({ code: "box_invalide", message: MESSAGES.boxIndisponible });
  });

  it("asks for the booklet language when the box has several", async () => {
    const { jar } = await player();
    const result = await createOrder(await orderInput(box, lieu, { langueLivret: null }), { jar });
    expect(result).toMatchObject({
      code: "box_invalide",
      message: MESSAGES.langue,
      champ: "langueLivret",
    });
  });

  it("checks the sur-mesure selection", async () => {
    const payload = await getPayload();
    const surMesure = await payload.create({
      collection: "boxes",
      data: {
        titre: "Box sur mesure test",
        slug: `sur-mesure-${Date.now()}`,
        type: "sur_mesure",
        nbProduitsAuChoix: 4,
        maxParProduit: 2,
        tranchesAge: ["11-14", "15-17", "18-24"],
        actif: true,
      },
      depth: 0,
    });
    const [a, b] = produits;
    const { jar } = await player();
    const base = { langueLivret: null };
    const tooFew = await createOrder(
      await orderInput(surMesure, lieu, {
        ...base,
        produitsChoisis: [{ produitId: a?.id as number, quantite: 1 }],
      }),
      { jar },
    );
    expect(tooFew).toMatchObject({ message: "Choisis exactement 4 articles." });
    const tooMany = await createOrder(
      await orderInput(surMesure, lieu, {
        ...base,
        produitsChoisis: [
          { produitId: a?.id as number, quantite: 3 },
          { produitId: b?.id as number, quantite: 1 },
        ],
      }),
      { jar },
    );
    expect(tooMany).toMatchObject({
      message: "Tu peux prendre au maximum 2 fois le même article.",
    });
    const ok = await createOrder(
      await orderInput(surMesure, lieu, {
        ...base,
        produitsChoisis: [
          { produitId: a?.id as number, quantite: 2 },
          { produitId: b?.id as number, quantite: 2 },
        ],
      }),
      { jar },
    );
    expect(ok.ok).toBe(true);
  });

  it("refuses an unknown slot and an inactive référent", async () => {
    const { jar } = await player();
    const unknown = await createOrder(
      await orderInput(box, lieu, { creneauCle: "2020-01-01T14:00" }),
      { jar },
    );
    expect(unknown).toMatchObject({
      code: "creneau_indisponible",
      message: MESSAGES.creneauIndisponible,
    });

    const ferme = await createLieu();
    const creneauCle = await firstSlot(ferme);
    const payload = await getPayload();
    await payload.update({
      collection: "referents",
      id: ferme.referent.id,
      data: { actif: false },
    });
    const inactive = await createOrder(await orderInput(box, ferme, { creneauCle }), { jar });
    expect(inactive).toMatchObject({
      code: "referent_invalide",
      message: MESSAGES.referentIndisponible,
    });
  });

  it("checks the first name, the phone number, the quartier and the consent", async () => {
    const { jar } = await player();
    const cases: [Partial<Parameters<typeof orderInput>[2]>, string, string][] = [
      [{ prenom: "<script>" }, "prenom", "Indique ton prénom ou un surnom (lettres uniquement)."],
      [{ telephone: "" }, "telephone", PHONE_ERROR_MESSAGES.vide],
      [{ telephone: "06 94 12" }, "telephone", PHONE_ERROR_MESSAGES.format],
      [{ telephone: "05 94 12 34 56" }, "telephone", PHONE_ERROR_MESSAGES.non_mobile],
      [{ communeId: 999_999 }, "commune", MESSAGES.commune],
      [{ consentementSms: false }, "consentementSms", MESSAGES.consentement],
    ];
    for (const [override, champ, message] of cases) {
      const result = await createOrder(await orderInput(box, lieu, override), { jar });
      expect(result).toMatchObject({ ok: false, champ, message });
    }
    const autre = await createLieu();
    const result = await createOrder(
      await orderInput(box, lieu, { quartierId: autre.quartier.id }),
      { jar },
    );
    expect(result).toMatchObject({ champ: "quartier", message: MESSAGES.quartier });
  });
});

describe("createOrder success", () => {
  it("creates an order awaiting confirmation and sends the SMS link", async () => {
    const { session, jar } = await player();
    const telephone = await fictionalPhone();
    const result = await createOrder(await orderInput(box, lieu, { telephone, quartierId: null }), {
      jar,
      demo: true,
      ip: "198.51.100.20",
    });
    expect(result).toMatchObject({ ok: true, smsEnvoye: true });
    if (!result.ok) return;
    expect(result.code).toMatch(/^TMP-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);
    expect(result.telephoneMasque).toMatch(/^06 39 •• •• \d\d$/);
    expect(result.lienDemo).toMatch(/^\/c\/[A-Za-z0-9_-]{43}$/);

    const row = await orderRow(result.code);
    expect(row).toMatchObject({
      statut: "a_confirmer",
      prenom: "Camille",
      telephone: e164(telephone),
    });
    expect(row.points_depenses).toBe(0);
    expect(row.empreinte_ip).toMatch(/^[0-9a-f]{64}$/);
    expect(await getSessionOrderStatus(jar)).toEqual({ statut: "a_confirmer", lienExpire: false });

    const [message] = await query<{ destinataire_masque: string; corps: string }>(
      sql`select destinataire_masque, corps from messages
           where commande_id = ${row.id} and gabarit = 'lien_confirmation'`,
    );
    expect(message?.destinataire_masque).toBe(result.telephoneMasque);
    expect(message?.corps).toContain(`http://localhost:3000${result.lienDemo}`);
    const [event] = await query<{ session: string; box_id: number }>(
      sql`select session, box_id from evenements
           where type = 'commande_creee' and session = ${String(session.id)}`,
    );
    expect(event?.box_id).toBe(box.id);
  });

  it("never returns the SMS link outside demo mode", async () => {
    const { jar } = await player();
    const result = await createOrder(await orderInput(box, lieu), { jar, demo: false });
    expect(result).toMatchObject({ ok: true, lienDemo: null });
  });

  it("shows the remaining places in the référent list", async () => {
    const petit = await createLieu({ capacite: 2 });
    const parametres = await loadParametres();
    const before = (await listReferents(parametres, { communeId: petit.commune.id }))[0];
    const slot = before?.creneaux[0];
    expect(slot?.placesRestantes).toBe(2);
    const { jar } = await player();
    await createOrder(await orderInput(box, petit, { creneauCle: slot?.cle }), { jar });
    const after = (await listReferents(parametres, { communeId: petit.commune.id }))[0];
    expect(after?.creneaux[0]?.placesRestantes).toBe(1);
  });
});

describe("createOrder rules", () => {
  it("refuses a number that already has an active order", async () => {
    const telephone = await fictionalPhone();
    await createOrderRow({ statut: "confirmee", telephone });
    const { jar } = await player();
    const result = await createOrder(await orderInput(box, lieu, { telephone }), { jar });
    expect(result).toEqual({
      ok: false,
      code: "commande_active",
      message: MESSAGES.commandeActive,
    });
  });

  it("replaces an order of the same number still awaiting confirmation", async () => {
    const { jar } = await player();
    const telephone = await fictionalPhone();
    const first = await createOrder(await orderInput(box, lieu, { telephone }), { jar });
    const second = await createOrder(await orderInput(box, lieu, { telephone }), { jar });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(await orderRow(first.code)).toMatchObject({
      statut: "annulee",
      annulee_par: "systeme",
      telephone: null,
      prenom: null,
    });
    expect((await orderRow(second.code)).statut).toBe("a_confirmer");
  });

  it("applies the delay between two boxes, with the dates in the message", async () => {
    const telephone = await fictionalPhone();
    const remise = await createOrderRow({ statut: "remise", telephone });
    const remiseLe = new Date(remise.remiseLe as string);
    const { jar } = await player();
    const result = await createOrder(await orderInput(box, lieu, { telephone }), { jar });
    expect(result).toEqual({
      ok: false,
      code: "delai_non_ecoule",
      message: `Tu as déjà reçu une box le ${formatDateLong(remiseLe)}. Tu pourras en commander une nouvelle à partir du ${formatDateLong(addDays(remiseLe, 7))}.`,
    });
    const creneauCle = await firstSlot(lieu, 10);
    const later = await createOrder(await orderInput(box, lieu, { telephone, creneauCle }), {
      jar,
      now: addDays(new Date(), 8),
    });
    expect(later.ok).toBe(true);
  });

  it("limits attempts per IP fingerprint and flags repeated IPs", async () => {
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
    const codes: string[] = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { jar } = await player();
      const result = await createOrder(await orderInput(box, lieu), { jar, ip });
      expect(result.ok).toBe(true);
      if (result.ok) codes.push(result.code);
    }
    const { jar } = await player();
    const refused = await createOrder(await orderInput(box, lieu), { jar, ip });
    expect(refused).toEqual({
      ok: false,
      code: "trop_de_tentatives",
      message: MESSAGES.tropDeTentatives,
    });
    expect((await orderRow(codes[1] as string)).signalee).toBe(false);
    expect((await orderRow(codes[2] as string)).signalee).toBe(true);
  });

  it("limits orders per session per hour and SMS per number per day", async () => {
    const { jar } = await player();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await createOrder(await orderInput(box, lieu), { jar })).ok).toBe(true);
    }
    expect(await createOrder(await orderInput(box, lieu), { jar })).toMatchObject({
      code: "trop_de_tentatives",
    });

    const telephone = await fictionalPhone();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const other = await player();
      expect(
        (await createOrder(await orderInput(box, lieu, { telephone }), { jar: other.jar })).ok,
      ).toBe(true);
    }
    const other = await player();
    expect(
      await createOrder(await orderInput(box, lieu, { telephone }), { jar: other.jar }),
    ).toMatchObject({ code: "trop_de_tentatives", message: MESSAGES.tropDeTentatives });
  });
});

describe("createOrder under concurrency", () => {
  it("books exactly 5 of 30 concurrent orders on a 5-place slot", async () => {
    const cinq = await createLieu({ capacite: 5 });
    const creneauCle = await firstSlot(cinq);
    const phones = new Set<string>();
    while (phones.size < 30) phones.add(await fictionalPhone());
    const inputs = [];
    for (const telephone of phones) {
      inputs.push({
        jar: (await player()).jar,
        input: await orderInput(box, cinq, { creneauCle, telephone }),
      });
    }
    const results = await Promise.all(inputs.map(({ jar, input }) => createOrder(input, { jar })));
    expect(results.filter((result) => result.ok)).toHaveLength(5);
    const refusals = results.filter((result) => !result.ok);
    expect(refusals).toHaveLength(25);
    for (const refusal of refusals) {
      expect(refusal).toMatchObject({ code: "creneau_complet", message: MESSAGES.creneauComplet });
    }
    const [row] = await query<{ total: number }>(
      sql`select count(*)::int as total from commandes
           where referent_id = ${cinq.referent.id} and statut = 'a_confirmer'`,
    );
    expect(row?.total).toBe(5);
  });

  it("accepts one of two concurrent orders with the same number", async () => {
    const telephone = await fictionalPhone();
    const [a, b] = [await createLieu(), await createLieu()];
    const orders = [
      { jar: (await player()).jar, input: await orderInput(box, a, { telephone }) },
      { jar: (await player()).jar, input: await orderInput(box, b, { telephone }) },
    ];
    const results = await Promise.all(orders.map(({ jar, input }) => createOrder(input, { jar })));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({
      code: "commande_active",
      message: MESSAGES.commandeActive,
    });
  });
});

describe("tmp_panier cookie", () => {
  it("keeps the draft choices and drops anything unexpected", async () => {
    const jar = new MemoryCookieJar();
    await writePanier({ boxId: 3, langueLivret: "nenge", communeId: 2, quartierId: null }, jar);
    expect(await readPanier(jar)).toEqual({
      boxId: 3,
      langueLivret: "nenge",
      communeId: 2,
      quartierId: null,
    });
    expect(jar.options.get("tmp_panier")).toMatchObject({ httpOnly: true, maxAge: 7200 });
    jar.set(
      "tmp_panier",
      Buffer.from('{"telephone":"0694123456","boxId":-1}').toString("base64url"),
    );
    expect(await readPanier(jar)).toEqual({});
  });
});
