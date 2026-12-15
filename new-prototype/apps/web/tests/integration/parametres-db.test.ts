import { describe, expect, it } from "vitest";
import { inTransaction, query, sql, withTransaction } from "@/server/db";
import { loadParametres, PARAMETRES_PAR_DEFAUT } from "@/server/parametres";
import { getPayload } from "@/server/payload";
import { createCommune } from "./factories";

describe("loadParametres", () => {
  it("returns the defaults before the global is saved, then the saved values", async () => {
    expect(await loadParametres()).toEqual(PARAMETRES_PAR_DEFAUT);
    const payload = await getPayload();
    await payload.updateGlobal({
      slug: "parametres",
      data: { seuilPointsCommande: 800, emailContact: "contact@example.org" },
      context: { disableRevalidate: true },
    });
    expect(await loadParametres()).toEqual({
      ...PARAMETRES_PAR_DEFAUT,
      seuilPointsCommande: 800,
      emailContact: "contact@example.org",
    });
    await payload.updateGlobal({
      slug: "parametres",
      data: { seuilPointsCommande: PARAMETRES_PAR_DEFAUT.seuilPointsCommande, emailContact: null },
      context: { disableRevalidate: true },
    });
  });

  it("sees uncommitted values inside the caller's transaction", async () => {
    const payload = await getPayload();
    await expect(
      withTransaction(async (tx) => {
        await payload.updateGlobal({
          slug: "parametres",
          data: { nbQuestionsParQuiz: 7 },
          context: { disableRevalidate: true },
          req: tx.req,
        });
        expect((await loadParametres(tx)).nbQuestionsParQuiz).toBe(7);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect((await loadParametres()).nbQuestionsParQuiz).toBe(10);
  });
});

describe("transactions", () => {
  it("commits Local API writes and raw SQL together", async () => {
    const payload = await getPayload();
    const commune = await withTransaction(async (tx) => {
      const created = await payload.create({
        collection: "communes",
        data: { nom: `Commune tx ${Date.now()}` },
        depth: 0,
        req: tx.req,
      });
      await query(sql`update communes set ordre = 42 where id = ${created.id}`, tx);
      return created;
    });
    const [row] = await query<{ ordre: number }>(
      sql`select ordre::int as ordre from communes where id = ${commune.id}`,
    );
    expect(row?.ordre).toBe(42);
  });

  it("rolls both back when the callback throws", async () => {
    const payload = await getPayload();
    const existing = await createCommune();
    const nom = `Commune annulée ${Date.now()}`;
    await expect(
      withTransaction(async (tx) => {
        await payload.create({ collection: "communes", data: { nom }, depth: 0, req: tx.req });
        await query(sql`update communes set ordre = 7 where id = ${existing.id}`, tx);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    const { totalDocs } = await payload.count({
      collection: "communes",
      where: { nom: { equals: nom } },
    });
    expect(totalDocs).toBe(0);
    const [row] = await query<{ ordre: number | null }>(
      sql`select ordre from communes where id = ${existing.id}`,
    );
    expect(row?.ordre).toBeNull();
  });

  it("joins an open transaction with inTransaction", async () => {
    const payload = await getPayload();
    const nom = `Commune jointe ${Date.now()}`;
    await expect(
      withTransaction(async (outer) => {
        await inTransaction(outer, (inner) =>
          payload.create({ collection: "communes", data: { nom }, depth: 0, req: inner.req }),
        );
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(
      (await payload.count({ collection: "communes", where: { nom: { equals: nom } } })).totalDocs,
    ).toBe(0);
  });
});
