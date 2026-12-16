import { addDays, formatDateLong } from "@repo/domain";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// refresh() throws outside a Server Action request; the actions are called directly here.
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  refresh: vi.fn(),
}));

import {
  annulerParLienAction,
  confirmerParLienAction,
} from "@/app/(frontend)/(jeunes)/c/[jeton]/actions";
import LienCommandePage from "@/app/(frontend)/(jeunes)/c/[jeton]/page";
import type { Box } from "@/payload-types";
import {
  CLE_PLAFOND_SMS,
  createOrder,
  getOrderByToken,
  getSessionOrderStatus,
  MESSAGES,
  resendConfirmation,
} from "@/server/commandes";
import { transitionOrder } from "@/server/commandes/etat";
import { query, sql, withTransaction } from "@/server/db";
import { PARAMETRES_PAR_DEFAUT } from "@/server/parametres";
import { getPayload } from "@/server/payload";
import {
  boxWithLanguages,
  createLieu,
  type Lieu,
  orderInput,
  orderRow,
  player,
  pointsOf,
  setParametres,
  tokenOf,
} from "./commande-helpers";
import { createOrder as createOrderRow, fictionalPhone } from "./factories";

let box: Box;
let lieu: Lieu;

beforeAll(async () => {
  ({ box } = await boxWithLanguages());
  lieu = await createLieu();
});

afterAll(async () => {
  await setParametres({ plafondSmsParJour: PARAMETRES_PAR_DEFAUT.plafondSmsParJour });
  await query(sql`delete from limites_debit where cle = ${CLE_PLAFOND_SMS}`);
});

async function placed() {
  const joueur = await player();
  const telephone = await fictionalPhone();
  const result = await createOrder(await orderInput(box, lieu, { telephone }), {
    jar: joueur.jar,
    demo: true,
  });
  if (!result.ok) throw new Error(result.message);
  return { ...joueur, telephone, code: result.code, jeton: tokenOf(result.lienDemo) };
}

async function outbox(code: string): Promise<string[]> {
  const rows = await query<{ gabarit: string }>(
    sql`select m.gabarit::text as gabarit from messages m
          join commandes c on c.id = m.commande_id
         where c.code = ${code} order by m.id`,
  );
  return rows.map((row) => row.gabarit);
}

/** The URL a Server Action redirected to (Next throws to redirect). */
async function redirectOf(action: Promise<unknown>): Promise<string> {
  const error = await action.then(
    () => null,
    (thrown: unknown) => thrown as { digest?: string },
  );
  const digest = error?.digest ?? "";
  if (!digest.startsWith("NEXT_REDIRECT")) throw new Error(`No redirect: ${String(error)}`);
  return digest.split(";").slice(2, -2).join(";");
}

function render(jeton: string, query: Record<string, string> = {}) {
  return LienCommandePage({
    params: Promise.resolve({ jeton }),
    searchParams: Promise.resolve(query),
  });
}

describe("SMS link page", () => {
  it("only displays: opening it, even twice, changes no status, points or outbox", async () => {
    const { session, code, jeton } = await placed();
    const before = await orderRow(code);

    await render(jeton);
    await render(jeton);
    const vue = await getOrderByToken(jeton);

    expect(vue).toMatchObject({ code, statut: "a_confirmer", lienExpire: false });
    expect(await orderRow(code)).toEqual(before);
    expect(await pointsOf(session.id)).toBe(1500);
    expect(await outbox(code)).toEqual(["lien_confirmation"]);
  });

  it("confirms on the explicit POST, once, then shows the confirmed order", async () => {
    const { session, code, jeton } = await placed();
    expect(await redirectOf(confirmerParLienAction(jeton))).toBe(`/c/${jeton}`);
    expect(await orderRow(code)).toMatchObject({ statut: "confirmee", points_depenses: 1000 });
    expect(await pointsOf(session.id)).toBe(500);

    expect(await redirectOf(confirmerParLienAction(jeton))).toBe(`/c/${jeton}`);
    expect(await pointsOf(session.id)).toBe(500);
    expect(await outbox(code)).toEqual([
      "lien_confirmation",
      "commande_confirmee",
      "alerte_referent",
    ]);
    expect(await getOrderByToken(jeton)).toMatchObject({ statut: "confirmee", annulable: true });
  });

  it("spends the points once when the button is submitted twice at the same time", async () => {
    const { session, code, jeton } = await placed();
    const urls = await Promise.all([
      redirectOf(confirmerParLienAction(jeton)),
      redirectOf(confirmerParLienAction(jeton)),
    ]);
    expect(urls).toEqual([`/c/${jeton}`, `/c/${jeton}`]);
    expect(await pointsOf(session.id)).toBe(500);
    expect((await outbox(code)).filter((gabarit) => gabarit === "commande_confirmee")).toHaveLength(
      1,
    );
  });

  it("sends an expired or unknown link back with its error, changing nothing", async () => {
    const { session, code, jeton } = await placed();
    await query(
      sql`update commandes set jeton_expire_le = now() - interval '1 minute' where code = ${code}`,
    );
    expect((await getOrderByToken(jeton))?.lienExpire).toBe(true);
    expect(await redirectOf(confirmerParLienAction(jeton))).toBe(`/c/${jeton}?erreur=lien_expire`);
    expect((await orderRow(code)).statut).toBe("a_confirmer");
    expect(await pointsOf(session.id)).toBe(1500);

    const inconnu = "x".repeat(43);
    expect(await getOrderByToken(inconnu)).toBeNull();
    expect(await redirectOf(confirmerParLienAction(inconnu))).toBe(
      `/c/${inconnu}?erreur=lien_invalide`,
    );
    expect(MESSAGES.lienInvalide).toBe(
      "Ce lien n'est plus valable. Si tu as reçu un SMS plus récent, utilise son lien.",
    );
  });

  it("still lets the young person cancel from the link once confirmed", async () => {
    const { session, code, jeton } = await placed();
    await redirectOf(confirmerParLienAction(jeton));
    expect(await redirectOf(annulerParLienAction(jeton))).toBe(`/c/${jeton}?annulee=rendus`);
    expect((await orderRow(code)).statut).toBe("annulee");
    expect(await pointsOf(session.id)).toBe(1500);
  });
});

describe("waiting screen polling", () => {
  it("tells an order killed by its expired link from one still waiting", async () => {
    const { jar, code } = await placed();
    expect(await getSessionOrderStatus(jar)).toEqual({ statut: "a_confirmer", lienExpire: false });
    await query(
      sql`update commandes set jeton_expire_le = now() - interval '1 minute' where code = ${code}`,
    );
    expect(await getSessionOrderStatus(jar)).toEqual({ statut: "a_confirmer", lienExpire: true });
    const { id } = await orderRow(code);
    await transitionOrder(id, "annulee", { acteur: "systeme", motif: "Commande non confirmée" });
    expect(await getSessionOrderStatus(jar)).toEqual({ statut: "annulee", lienExpire: true });
  });
});

describe("daily SMS budget of the service", () => {
  it("refuses new orders and resends once spent, before creating anything, and warns once", async () => {
    await query(sql`delete from limites_debit where cle = ${CLE_PLAFOND_SMS}`);
    await setParametres({ plafondSmsParJour: 2 });
    const payload = await getPayload();
    const warn = vi.spyOn(payload.logger, "warn");
    try {
      const first = await placed();
      const resent = await resendConfirmation({
        jar: first.jar,
        now: new Date(Date.now() + 61_000),
      });
      expect(resent).toMatchObject({ ok: true });

      await redirectOf(confirmerParLienAction(tokenOfLatest(await latestLink(first.code))));
      const [compteur] = await query<{ compteur: number }>(
        sql`select compteur::int as compteur from limites_debit where cle = ${CLE_PLAFOND_SMS}`,
      );
      expect(compteur?.compteur).toBe(2);

      const { jar, session } = await player();
      const telephone = await fictionalPhone();
      const refused = await createOrder(await orderInput(box, lieu, { telephone }), { jar });
      expect(refused).toEqual({ ok: false, code: "plafond_sms", message: MESSAGES.plafondSms });
      expect(MESSAGES.plafondSms).toBe("Trop de demandes aujourd'hui. Réessaie demain.");
      const [created] = await query<{ total: number }>(
        sql`select count(*)::int as total from commandes where session_id = ${session.id}`,
      );
      expect(created?.total).toBe(0);
      expect(await createOrder(await orderInput(box, lieu), { jar })).toMatchObject({
        code: "plafond_sms",
      });

      const pending = await player();
      const waiting = await createOrderRow({ statut: "a_confirmer", session: pending.session });
      expect(
        await resendConfirmation({ jar: pending.jar, now: new Date(Date.now() + 61_000) }),
      ).toEqual({ ok: false, code: "plafond_sms", message: MESSAGES.plafondSms });
      expect(await outbox(waiting.code)).toEqual([]);

      const warnings = warn.mock.calls.filter(([message]) =>
        String(message).includes("Plafond de 2 SMS"),
      );
      expect(warnings).toHaveLength(1);
    } finally {
      warn.mockRestore();
      await setParametres({ plafondSmsParJour: PARAMETRES_PAR_DEFAUT.plafondSmsParJour });
      await query(sql`delete from limites_debit where cle = ${CLE_PLAFOND_SMS}`);
    }
  });
});

async function latestLink(code: string): Promise<string> {
  const [row] = await query<{ corps: string }>(
    sql`select m.corps from messages m join commandes c on c.id = m.commande_id
         where c.code = ${code} and m.gabarit = 'lien_confirmation' order by m.id desc limit 1`,
  );
  return row?.corps ?? "";
}

function tokenOfLatest(corps: string): string {
  return tokenOf(corps.match(/\/c\/[A-Za-z0-9_-]{43}/)?.[0] ?? null);
}

describe("delay between two boxes under concurrency", () => {
  it("sees a hand-over of the same number that commits while the order is being placed", async () => {
    const telephone = await fictionalPhone();
    const active = await createOrderRow({
      statut: "confirmee",
      referent: lieu.referent,
      box,
      telephone,
    });
    const { jar } = await player();
    const input = await orderInput(box, lieu, { telephone });

    let locked!: () => void;
    let release!: () => void;
    const rowLocked = new Promise<void>((resolve) => (locked = resolve));
    const gate = new Promise<void>((resolve) => (release = resolve));
    const handOver = withTransaction(async (tx) => {
      const result = await transitionOrder(active.id, "remise", {
        acteur: "referent",
        tx,
        changes: {
          remise: {
            type: "box_commandee",
            origineOrientation: "seul",
            sujetsAbordes: [],
            orientations: ["aucune"],
            dureeEchange: "moins_5",
          },
        },
      });
      if (!result.ok) throw new Error(result.message);
      locked();
      await gate;
    });
    await rowLocked;

    const placing = createOrder(input, { jar });
    let waiting = false;
    for (let attempt = 0; attempt < 100 && !waiting; attempt += 1) {
      const [row] = await query<{ total: number }>(
        sql`select count(*)::int as total from pg_stat_activity
             where datname = current_database() and wait_event_type = 'Lock'`,
      );
      waiting = (row?.total ?? 0) > 0;
      if (!waiting) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    release();
    await handOver;
    const result = await placing;

    expect(waiting).toBe(true);
    const remiseLe = await orderRemiseLe(active.id);
    expect(result).toEqual({
      ok: false,
      code: "delai_non_ecoule",
      message: `Tu as déjà reçu une box le ${formatDateLong(remiseLe)}. Tu pourras en commander une nouvelle à partir du ${formatDateLong(addDays(remiseLe, 7))}.`,
    });
  });
});

async function orderRemiseLe(id: number): Promise<Date> {
  const [row] = await query<{ remise_le: string | Date }>(
    sql`select remise_le from commandes where id = ${id}`,
  );
  return new Date(row?.remise_le ?? Number.NaN);
}
