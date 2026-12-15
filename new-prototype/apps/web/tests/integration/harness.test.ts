import { describe, expect, it } from "vitest";
import { query, sql } from "@/server/db";

describe("integration harness", () => {
  it("runs against a *_test database whose schema was pushed by getPayload()", async () => {
    const [database] = await query<{ name: string }>(sql`select current_database() as name`);
    expect(database?.name).toMatch(/_test$/);
    const [push] = await query<{ batch: number }>(
      sql`select batch::int as batch from payload_migrations where name = 'dev'`,
    );
    expect(push?.batch).toBe(-1);
    const indexes = await query<{ indexname: string }>(
      sql`select indexname from pg_indexes where indexname in
            ('commandes_une_active_par_numero', 'stocks_referent_produit', 'limites_debit_cle_idx')`,
    );
    expect(indexes).toHaveLength(3);
  });
});
