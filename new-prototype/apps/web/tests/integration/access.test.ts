import { type CollectionSlug, Forbidden, type PayloadRequest, type Where } from "payload";
import { beforeAll, describe, expect, it } from "vitest";
import type { Commande, Referent } from "@/payload-types";
import { getPayload } from "@/server/payload";
import { createBox, createOrder, createReferent, createSession, uid } from "./factories";

type User = NonNullable<PayloadRequest["user"]>;
type Role = "admin" | "contenu" | "pilotage";

const users = {} as Record<Role, User>;
let referent: User;
let otherReferent: Referent;
let order: Commande;

beforeAll(async () => {
  const payload = await getPayload();
  for (const role of ["admin", "contenu", "pilotage"] as const) {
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
    users[role] = { ...doc, collection: "users" } as User;
  }
  const { box } = await createBox();
  const own = await createReferent({ telephoneAlerte: "0639981234", canalAlerte: "sms" });
  referent = { ...own.referent, collection: "referents" } as User;
  ({ referent: otherReferent } = await createReferent());
  const { session } = await createSession({ points: 2000 });
  order = await createOrder({ referent: otherReferent, box, session, statut: "confirmee" });
});

const PERSONAL = [
  "prenom",
  "telephone",
  "telephoneHash",
  "jetonHash",
  "jetonExpireLe",
  "empreinteIp",
  "session",
];

describe("commandes", () => {
  it("hides personal fields and fingerprints from pilotage, and fingerprints from admin", async () => {
    const payload = await getPayload();
    const read = (user: User) =>
      payload.findByID({
        collection: "commandes",
        id: order.id,
        user,
        overrideAccess: false,
        depth: 0,
      });
    const forPilotage = await read(users.pilotage);
    for (const field of PERSONAL) expect(forPilotage).not.toHaveProperty(field);
    const forAdmin = await read(users.admin);
    expect(forAdmin.prenom).toBe("Camille");
    expect(forAdmin.telephone).toMatch(/^\+/);
    for (const field of ["telephoneHash", "jetonHash", "jetonExpireLe", "empreinteIp"]) {
      expect(forAdmin).not.toHaveProperty(field);
    }
  });

  it("refuses pilotage queries and sorts on hidden fields", async () => {
    const payload = await getPayload();
    for (const where of [
      { prenom: { equals: "Camille" } },
      { telephoneHash: { exists: true } },
    ] as Where[]) {
      await expect(
        payload.find({
          collection: "commandes",
          where,
          user: users.pilotage,
          overrideAccess: false,
        }),
      ).rejects.toThrow();
    }
  });

  it("cannot be created or deleted by anyone through the API, nor read by a référent", async () => {
    const payload = await getPayload();
    for (const user of Object.values(users)) {
      await expect(
        payload.delete({ collection: "commandes", id: order.id, user, overrideAccess: false }),
      ).rejects.toThrow(Forbidden);
      await expect(
        payload.create({
          collection: "commandes",
          data: { ...order, id: undefined, code: "TMP-ZZZZ" } as never,
          user,
          overrideAccess: false,
        }),
      ).rejects.toThrow(Forbidden);
    }
    await expect(
      payload.find({ collection: "commandes", user: referent, overrideAccess: false }),
    ).rejects.toThrow(Forbidden);
  });

  it("ignores writes of locked fields by the admin", async () => {
    const payload = await getPayload();
    const updated = await payload.update({
      collection: "commandes",
      id: order.id,
      data: { code: "TMP-ZZZZ", prenom: "Autre", telephoneHash: "x", pointsDepenses: 1 },
      user: users.admin,
      overrideAccess: false,
      depth: 0,
    });
    expect(updated.code).toBe(order.code);
    expect(updated.prenom).toBe("Camille");
    expect(updated.pointsDepenses).toBe(order.pointsDepenses);
  });
});

describe("référents", () => {
  it("cannot read any référent record, its own included, nor the alert phone outside admin", async () => {
    const payload = await getPayload();
    await expect(
      payload.findByID({
        collection: "referents",
        id: referent.id,
        user: referent,
        overrideAccess: false,
      }),
    ).rejects.toThrow(Forbidden);
    const forPilotage = await payload.findByID({
      collection: "referents",
      id: referent.id,
      user: users.pilotage,
      overrideAccess: false,
    });
    expect(forPilotage).not.toHaveProperty("telephoneAlerte");
    expect(forPilotage).not.toHaveProperty("notesInternes");
    expect(forPilotage).not.toHaveProperty("hash");
  });

  it("are refused by the admin panel", async () => {
    const payload = await getPayload();
    const canEnter = payload.collections.users.config.access.admin;
    const asRequest = (user: User) => ({ req: { user } as PayloadRequest });
    expect(await canEnter?.(asRequest(referent))).toBe(false);
    expect(await canEnter?.(asRequest(users.pilotage))).toBe(true);
  });

  it("cannot reach staff-only collections", async () => {
    const payload = await getPayload();
    const slugs: CollectionSlug[] = [
      "themes",
      "contenus",
      "questions",
      "boxes",
      "produits",
      "stocks",
      "communes",
      "messages",
      "evenements",
      "sessions-jeunes",
      "limites-debit",
      "users",
    ];
    for (const collection of slugs) {
      await expect(
        payload.find({ collection, user: referent, overrideAccess: false }),
      ).rejects.toThrow(Forbidden);
    }
  });
});

describe("staff roles", () => {
  it("do not let a non-admin change a role, and keep sessions-jeunes admin-only", async () => {
    const payload = await getPayload();
    const self = await payload.update({
      collection: "users",
      id: users.contenu.id,
      data: { role: "admin" },
      user: users.contenu,
      overrideAccess: false,
      depth: 0,
    });
    expect(self.role).toBe("contenu");
    await expect(
      payload.find({ collection: "sessions-jeunes", user: users.pilotage, overrideAccess: false }),
    ).rejects.toThrow(Forbidden);
    const sessions = await payload.find({
      collection: "sessions-jeunes",
      user: users.admin,
      overrideAccess: false,
      limit: 1,
    });
    expect(sessions.docs[0]).not.toHaveProperty("jetonHash");
  });
});

describe("back-office status changes", () => {
  it("refund the session, log the event and erase personal data like transitionOrder", async () => {
    const payload = await getPayload();
    const { box } = await createBox();
    const { session } = await createSession({ points: 0 });
    const commande = await createOrder({
      referent: otherReferent,
      box,
      session,
      statut: "confirmee",
      pointsDepenses: 1000,
    });
    const updated = await payload.update({
      collection: "commandes",
      id: commande.id,
      data: { statut: "annulee" },
      user: users.admin,
      overrideAccess: false,
      depth: 0,
    });
    expect(updated.annuleePar).toBe("equipe");
    expect(updated.prenom ?? null).toBeNull();
    expect(updated.donneesEffaceesLe).toBeTruthy();
    expect(updated.historique?.at(-1)).toMatchObject({
      statut: "annulee",
      acteur: "equipe",
      detail: "Modifié depuis le back-office · 1000 points rendus",
    });
    const refreshed = await payload.findByID({ collection: "sessions-jeunes", id: session.id });
    expect(refreshed.points).toBe(1000);
    const events = await payload.find({
      collection: "evenements",
      where: { type: { equals: "commande_annulee" }, session: { equals: String(session.id) } },
    });
    expect(events.docs).toHaveLength(1);
    expect(events.docs[0]?.valeur).toBe(1000);
  });

  it("refuse leaving a final state, without any refund", async () => {
    const payload = await getPayload();
    const { box } = await createBox();
    const { session } = await createSession({ points: 0 });
    const commande = await createOrder({ referent: otherReferent, box, session, statut: "remise" });
    await expect(
      payload.update({
        collection: "commandes",
        id: commande.id,
        data: { statut: "annulee" },
        user: users.admin,
        overrideAccess: false,
      }),
    ).rejects.toThrow();
    const refreshed = await payload.findByID({ collection: "sessions-jeunes", id: session.id });
    expect(refreshed.points).toBe(0);
  });
});
