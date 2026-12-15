import { ValidationError } from "payload";
import { beforeAll, describe, expect, it } from "vitest";
import type { Box, Produit, Referent } from "@/payload-types";
import { getPayload } from "@/server/payload";
import { createBox, createOrder, createReferent, fictionalPhone, uid } from "./factories";

let referent: Referent;
let box: Box;
let produits: Produit[];

beforeAll(async () => {
  ({ box, produits } = await createBox({ produits: 2 }));
  ({ referent } = await createReferent());
});

function messagesOf(error: unknown): string[] {
  if (!(error instanceof ValidationError)) return [String(error)];
  return error.data.errors.map((entry) => `${entry.path}: ${entry.message}`);
}

async function refusal(promise: Promise<unknown>): Promise<string[]> {
  try {
    await promise;
  } catch (error) {
    return messagesOf(error);
  }
  throw new Error("Expected a refusal");
}

describe("one active order per phone number", () => {
  it("lets exactly one of eight concurrent active orders for one number through", async () => {
    const telephone = await fictionalPhone();
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, index) =>
        createOrder({
          referent,
          box,
          telephone,
          statut: index % 2 === 0 ? "a_confirmer" : "confirmee",
        }),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    for (const result of results) {
      if (result.status === "rejected") {
        expect(messagesOf(result.reason).join()).toContain("telephone_hash");
      }
    }
  });

  it("allows any number of final orders next to the active one", async () => {
    const telephone = await fictionalPhone();
    await createOrder({ referent, box, telephone, statut: "non_venu" });
    for (const statut of ["remise", "expiree", "annulee"] as const) {
      await expect(createOrder({ referent, box, telephone, statut })).resolves.toBeTruthy();
    }
    await expect(
      createOrder({ referent, box, telephone, statut: "a_confirmer" }),
    ).rejects.toThrow();
  });
});

describe("stocks", () => {
  it("keeps one line per référent and product, even under concurrency", async () => {
    const payload = await getPayload();
    const { referent: owner } = await createReferent();
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        payload.create({
          collection: "stocks",
          data: { referent: owner.id, produit: produits[0]?.id ?? 0, quantite: 3 },
          depth: 0,
        }),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  });

  it("refuses a negative quantity", async () => {
    const payload = await getPayload();
    const { referent: owner } = await createReferent();
    const errors = await refusal(
      payload.create({
        collection: "stocks",
        data: { referent: owner.id, produit: produits[1]?.id ?? 0, quantite: -1 },
      }),
    );
    expect(errors.join()).toContain("quantite");
  });
});

describe("référent time slots", () => {
  const base = {
    email: "",
    password: "mot-de-passe-de-test-2026",
    structure: "Structure de test",
    commune: 0,
  };

  async function createWith(
    creneaux: { jour: string; debut: string; fin: string; capacite: number }[],
  ) {
    const payload = await getPayload();
    return payload.create({
      collection: "referents",
      data: {
        ...base,
        email: `creneaux-${uid()}@referents.tumeplay.test`,
        commune: typeof referent.commune === "number" ? referent.commune : referent.commune.id,
        creneaux: creneaux.map((creneau) => ({
          ...creneau,
          jour: creneau.jour as "1" | "2" | "3" | "4" | "5" | "6" | "7",
        })),
      },
      depth: 0,
    });
  }

  it.each([
    [
      "an overlap on the same day",
      [
        { jour: "2", debut: "14:00", fin: "16:00", capacite: 3 },
        { jour: "2", debut: "15:00", fin: "17:00", capacite: 3 },
      ],
    ],
    ["an end before the start", [{ jour: "3", debut: "16:00", fin: "14:00", capacite: 3 }]],
    ["a time outside HH:MM", [{ jour: "3", debut: "9h", fin: "11:00", capacite: 3 }]],
    ["a capacity above 50", [{ jour: "3", debut: "09:00", fin: "11:00", capacite: 51 }]],
  ])("refuses %s", async (_, creneaux) => {
    await expect(createWith(creneaux)).rejects.toThrow(ValidationError);
  });

  it("accepts back-to-back slots and the same hours on another day", async () => {
    await expect(
      createWith([
        { jour: "2", debut: "14:00", fin: "16:00", capacite: 3 },
        { jour: "2", debut: "16:00", fin: "18:00", capacite: 3 },
        { jour: "4", debut: "14:00", fin: "16:00", capacite: 3 },
      ]),
    ).resolves.toBeTruthy();
  });

  it("refuses a password shorter than 12 characters", async () => {
    const payload = await getPayload();
    const errors = await refusal(
      payload.create({
        collection: "referents",
        data: {
          ...base,
          password: "court",
          email: `court-${uid()}@referents.tumeplay.test`,
          commune: typeof referent.commune === "number" ? referent.commune : referent.commune.id,
        },
      }),
    );
    expect(errors.join()).toContain("12 caractères");
  });
});

describe("questions", () => {
  async function createQuestion(data: Record<string, unknown>) {
    const payload = await getPayload();
    const theme = await payload.create({
      collection: "themes",
      data: { titre: "Thème", slug: `theme-${uid()}` },
      depth: 0,
    });
    return payload.create({
      collection: "questions",
      data: { enonce: "Énoncé", explication: "Explication.", theme: theme.id, ...data } as never,
      depth: 0,
    });
  }

  it.each([
    ["a oui_non question without its answer", { type: "oui_non" }],
    ["a single choice", { type: "choix", reponses: [{ libelle: "A", correcte: true }] }],
    [
      "two correct choices",
      {
        type: "choix",
        reponses: [
          { libelle: "A", correcte: true },
          { libelle: "B", correcte: true },
        ],
      },
    ],
    [
      "a choice both correct and neutral",
      {
        type: "choix",
        reponses: [{ libelle: "A", correcte: true, neutre: true }, { libelle: "B" }],
      },
    ],
    [
      "five choices",
      {
        type: "choix",
        reponses: ["A", "B", "C", "D", "E"].map((libelle, index) => ({
          libelle,
          correcte: index === 0,
        })),
      },
    ],
  ])("refuses %s", async (_, data) => {
    await expect(createQuestion(data)).rejects.toThrow(ValidationError);
  });

  it("drops the choices of a oui_non question", async () => {
    const question = await createQuestion({
      type: "oui_non",
      bonneReponse: "non",
      reponses: [{ libelle: "A", correcte: true }],
    });
    expect(question.reponses).toEqual([]);
  });
});

describe("boxes", () => {
  async function createBoxWith(data: Record<string, unknown>) {
    const payload = await getPayload();
    return payload.create({
      collection: "boxes",
      data: { titre: "Box", slug: `box-${uid()}`, tranchesAge: ["15-17"], ...data } as never,
      depth: 0,
    });
  }

  const ligne = (langue?: "fr" | "nenge") => () => ({
    produit: produits[0]?.id,
    quantite: 1,
    ...(langue ? { langue } : {}),
  });

  it.each<[string, Record<string, unknown>, (() => object)[]]>([
    ["a thematic box without content", { type: "thematique" }, []],
    [
      "a booklet language missing from languesLivret",
      { type: "thematique", languesLivret: ["fr"] },
      [ligne("nenge")],
    ],
    [
      "a sur_mesure box with fixed content",
      { type: "sur_mesure", nbProduitsAuChoix: 4, maxParProduit: 2 },
      [ligne()],
    ],
    [
      "a sur_mesure box whose maximum exceeds the number of items",
      { type: "sur_mesure", nbProduitsAuChoix: 2, maxParProduit: 3 },
      [],
    ],
  ])("refuses %s", async (_, data, contenu) => {
    await expect(
      createBoxWith({ ...data, contenu: contenu.map((build) => build()) }),
    ).rejects.toThrow(ValidationError);
  });

  it("refuses an invalid slug", async () => {
    const errors = await refusal(
      createBoxWith({ type: "thematique", contenu: [ligne()()], slug: "Pas Bon" }),
    );
    expect(errors.join()).toContain("slug");
  });
});
