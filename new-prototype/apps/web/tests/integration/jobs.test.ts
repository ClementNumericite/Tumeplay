import { localDateTime } from "@repo/domain";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/cron/[job]/route";
import { CONSERVATION_MESSAGES_JOURS, EMPREINTE_EFFACEE, runPurge } from "@/jobs/purge";
import { HEURE_PREMIER_RAPPEL, runRappelsVeille } from "@/jobs/rappels-veille";
import { runSuiviCommandes } from "@/jobs/suivi-commandes";
import type { Box, Commande, Referent } from "@/payload-types";
import { fingerprint, newToken } from "@/server/crypto";
import { query, sql } from "@/server/db";
import { getPayload } from "@/server/payload";
import type { SmsDriver } from "@/server/notifications";
import { createBox, createOrder, createReferent, createSession } from "./factories";

const CRON_SECRET = vi.hoisted(() => {
  const secret = "integration-tests-cron-secret-0123456789abcdef";
  process.env.CRON_SECRET = secret;
  return secret;
});

let referent: Referent;
let box: Box;

/** Guyane wall-clock time, so every rule is checked against the local day. */
const at = (date: string, hhmm: string) => localDateTime(date, hhmm);

type Row = {
  statut: string;
  prenom: string | null;
  telephone: string | null;
  telephone_hash: string;
  jeton_hash: string | null;
  rappel_envoye_le: string | null;
  donnees_effacees_le: string | null;
  annulee_par: string | null;
};

async function row(id: number): Promise<Row> {
  const [found] = await query<Row>(
    sql`select statut::text as statut, prenom, telephone, telephone_hash, jeton_hash,
               rappel_envoye_le, donnees_effacees_le, annulee_par::text as annulee_par
          from commandes where id = ${id}`,
  );
  if (!found) throw new Error(`Order ${id} not found`);
  return found;
}

async function history(id: number) {
  return query<{ statut: string; acteur: string; detail: string | null }>(
    sql`select statut::text as statut, acteur::text as acteur, detail
          from commandes_historique where _parent_id = ${id} order by _order`,
  );
}

async function order(statut: Commande["statut"], debut: Date, jetonExpireLe?: Date | null) {
  const { session } = await createSession({ points: 0 });
  return createOrder({ statut, referent, box, creneauDebut: debut, session, jetonExpireLe });
}

beforeAll(async () => {
  ({ box } = await createBox());
  ({ referent } = await createReferent());
});

describe("rappels-veille", () => {
  // Tuesday 11 March 2025 in Guyane: slots of Wednesday 12 March are "tomorrow".
  const today = "2025-03-11";

  it("texts confirmed orders whose slot is tomorrow, once, with a fresh link", async () => {
    const tomorrow = await order("confirmee", at("2025-03-12", "14:00"));
    const later = await order("confirmee", at("2025-03-13", "14:00"));
    const pending = await order("a_confirmer", at("2025-03-12", "09:00"));
    const before = await row(tomorrow.id);
    const now = at(today, "10:00");

    const first = await runRappelsVeille({ now });
    expect(first).toMatchObject({ ok: true, desactive: false, envoyes: 1, echecs: 0 });
    const after = await row(tomorrow.id);
    expect(new Date(after.rappel_envoye_le ?? 0).toISOString()).toBe(now.toISOString());
    expect(after.jeton_hash).not.toBe(before.jeton_hash);
    expect((await row(later.id)).rappel_envoye_le).toBeNull();
    expect((await row(pending.id)).rappel_envoye_le).toBeNull();

    const [sms] = await query<{ corps: string; destinataire_masque: string }>(
      sql`select corps, destinataire_masque from messages
           where commande_id = ${tomorrow.id} and gabarit = 'rappel_veille'`,
    );
    expect(sms?.corps).toContain(`Code ${tomorrow.code}`);
    expect(sms?.corps).toContain("demain mercredi 12 mars, 14 h 00 - 16 h 00");
    expect(sms?.corps).not.toContain("Camille");
    expect(sms?.destinataire_masque).toContain("••");
    const jeton = sms?.corps.match(/\/c\/([A-Za-z0-9_-]{43})/)?.[1] ?? "";
    expect(fingerprint("jeton", jeton)).toBe(after.jeton_hash);

    const second = await runRappelsVeille({ now: at(today, "11:00") });
    expect(second.envoyes).toBe(0);
  });

  it("waits for the morning and respects the setting", async () => {
    await order("confirmee", at("2025-03-12", "15:00"));
    const night = await runRappelsVeille({ now: at(today, "06:59") });
    expect(night).toMatchObject({ envoyes: 0, desactive: false });
    expect(HEURE_PREMIER_RAPPEL).toBe("09:00");

    const payload = await getPayload();
    await payload.updateGlobal({
      slug: "parametres",
      data: { rappelVeilleActif: false },
      context: { disableRevalidate: true },
    });
    try {
      const disabled = await runRappelsVeille({ now: at(today, "12:00") });
      expect(disabled).toMatchObject({ desactive: true, envoyes: 0 });
    } finally {
      await payload.updateGlobal({
        slug: "parametres",
        data: { rappelVeilleActif: true },
        context: { disableRevalidate: true },
      });
    }
    const resumed = await runRappelsVeille({ now: at(today, "12:00") });
    expect(resumed.envoyes).toBe(1);
  });

  it("releases an order whose SMS failed so the next run retries it", async () => {
    const failing: SmsDriver = {
      name: "http",
      send: () => Promise.reject(new Error("Fournisseur indisponible")),
    };
    const target = await order("confirmee", at("2025-03-12", "17:00"));
    const failed = await runRappelsVeille({ now: at(today, "13:00"), driver: failing });
    expect(failed).toMatchObject({ envoyes: 0, echecs: 1 });
    expect((await row(target.id)).rappel_envoye_le).toBeNull();
    const retried = await runRappelsVeille({ now: at(today, "14:00") });
    expect(retried.envoyes).toBe(1);
  });
});

describe("suivi-commandes", () => {
  it("cancels orders whose SMS link expired, as the system, and erases their data", async () => {
    const now = at("2025-04-01", "10:00");
    const expired = await order(
      "a_confirmer",
      at("2025-04-03", "14:00"),
      new Date(now.getTime() - 60_000),
    );
    const fresh = await order(
      "a_confirmer",
      at("2025-04-03", "14:00"),
      new Date(now.getTime() + 60_000),
    );
    const result = await runSuiviCommandes({ now });
    expect(result.liensExpires).toBeGreaterThanOrEqual(1);
    expect(await row(expired.id)).toMatchObject({
      statut: "annulee",
      annulee_par: "systeme",
      prenom: null,
      telephone: null,
      jeton_hash: null,
    });
    expect((await history(expired.id)).at(-1)).toEqual({
      statut: "annulee",
      acteur: "systeme",
      detail: "Lien de confirmation expiré",
    });
    expect((await row(fresh.id)).statut).toBe("a_confirmer");
  });

  it("marks a confirmed order as not collected only after the end of its slot's day", async () => {
    const slot = at("2025-05-06", "08:00");
    const confirmed = await order("confirmee", slot);
    await runSuiviCommandes({ now: at("2025-05-06", "23:59") });
    expect((await row(confirmed.id)).statut).toBe("confirmee");

    await runSuiviCommandes({ now: at("2025-05-07", "00:00") });
    const after = await row(confirmed.id);
    expect(after.statut).toBe("non_venu");
    expect(after.telephone).not.toBeNull();
    expect((await history(confirmed.id)).at(-1)).toMatchObject({
      statut: "non_venu",
      acteur: "systeme",
    });
  });

  it("expires a no-show after delaiExpirationJours and erases personal data", async () => {
    const slot = at("2025-06-02", "14:00");
    const noShow = await order("non_venu", slot);
    await runSuiviCommandes({ now: at("2025-06-09", "23:59") });
    expect((await row(noShow.id)).statut).toBe("non_venu");

    const result = await runSuiviCommandes({ now: at("2025-06-10", "00:00") });
    expect(result.expirees).toBeGreaterThanOrEqual(1);
    const after = await row(noShow.id);
    expect(after).toMatchObject({ statut: "expiree", prenom: null, telephone: null });
    expect(after.donnees_effacees_le).not.toBeNull();
    expect(after.telephone_hash).toMatch(/^[0-9a-f]{64}$/);
    const [event] = await query<{ total: number }>(
      sql`select count(*)::int as total from evenements
           where type = 'commande_expiree' and box_id = ${box.id}`,
    );
    expect(event?.total).toBeGreaterThanOrEqual(1);
  });

  it("never touches handed-over orders and never refunds points", async () => {
    const { session } = await createSession({ points: 0 });
    const handed = await createOrder({
      statut: "remise",
      referent,
      box,
      session,
      creneauDebut: at("2025-07-01", "14:00"),
    });
    const confirmed = await createOrder({
      statut: "confirmee",
      referent,
      box,
      session,
      creneauDebut: at("2025-07-01", "14:00"),
    });
    await runSuiviCommandes({ now: at("2025-07-20", "10:00") });
    expect((await row(handed.id)).statut).toBe("remise");
    expect((await row(confirmed.id)).statut).toBe("expiree");
    expect((await history(confirmed.id)).map((entry) => entry.statut)).toEqual([
      "confirmee",
      "non_venu",
      "expiree",
    ]);
    const [points] = await query<{ points: number }>(
      sql`select points::int as points from sessions_jeunes where id = ${session.id}`,
    );
    expect(points?.points).toBe(0);
  });
});

describe("purge", () => {
  it("applies the retention periods and nothing else", async () => {
    const days = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    const { session: old } = await createSession();
    const { session: recent } = await createSession();
    await query(
      sql`update sessions_jeunes set updated_at = ${days(200)}::timestamptz,
             derniere_activite_le = ${days(190)}::timestamptz where id = ${old.id}`,
    );
    await query(
      sql`update sessions_jeunes set updated_at = ${days(10)}::timestamptz where id = ${recent.id}`,
    );

    const oldKey = `purge-old-${newToken()}`;
    const recentKey = `purge-recent-${newToken()}`;
    await query(
      sql`insert into limites_debit (cle, fenetre_debut, compteur) values
            (${oldKey}, ${days(3)}::timestamptz, 1), (${recentKey}, ${days(1)}::timestamptz, 1)`,
    );

    const oldRemise = await createOrder({ statut: "remise", referent, box });
    const recentRemise = await createOrder({ statut: "remise", referent, box });
    const oldActive = await createOrder({ statut: "non_venu", referent, box });
    await query(
      sql`update commandes set remise_le = ${days(400)}::timestamptz where id = ${oldRemise.id}`,
    );
    await query(
      sql`update commandes set remise_le = ${days(10)}::timestamptz where id = ${recentRemise.id}`,
    );
    await query(
      sql`update commandes set created_at = ${days(400)}::timestamptz where id = ${oldActive.id}`,
    );

    const [oldMessage] = await query<{ id: number }>(
      sql`insert into messages (canal, gabarit, statut, corps, created_at, updated_at)
          values ('sms', 'rappel_veille', 'simule', 'ancien corps', ${days(8)}::timestamptz, now())
          returning id`,
    );
    const [recentMessage] = await query<{ id: number }>(
      sql`insert into messages (canal, gabarit, statut, corps, created_at, updated_at)
          values ('sms', 'rappel_veille', 'simule', 'corps récent', ${days(2)}::timestamptz, now())
          returning id`,
    );
    const [expiredMessage] = await query<{ id: number }>(
      sql`insert into messages (canal, gabarit, statut, destinataire_masque, created_at, updated_at)
          values ('sms', 'rappel_veille', 'envoye', '06 •• •• •• 12',
                  ${days(CONSERVATION_MESSAGES_JOURS + 1)}::timestamptz, now())
          returning id`,
    );
    const [keptMessage] = await query<{ id: number }>(
      sql`insert into messages (canal, gabarit, statut, destinataire_masque, created_at, updated_at)
          values ('sms', 'rappel_veille', 'envoye', '06 •• •• •• 34',
                  ${days(CONSERVATION_MESSAGES_JOURS - 1)}::timestamptz, now())
          returning id`,
    );

    const result = await runPurge();
    expect(result.ok).toBe(true);
    expect(result.sessions).toBeGreaterThanOrEqual(1);
    expect(result.messages).toBeGreaterThanOrEqual(1);

    const sessions = await query<{ id: number }>(
      sql`select id from sessions_jeunes where id in (${old.id}, ${recent.id})`,
    );
    expect(sessions.map((s) => s.id)).toEqual([recent.id]);
    const keys = await query<{ cle: string }>(
      sql`select cle from limites_debit where cle in (${oldKey}, ${recentKey})`,
    );
    expect(keys.map((k) => k.cle)).toEqual([recentKey]);
    expect((await row(oldRemise.id)).telephone_hash).toBe(EMPREINTE_EFFACEE);
    expect((await row(recentRemise.id)).telephone_hash).toMatch(/^[0-9a-f]{64}$/);
    expect((await row(oldActive.id)).telephone_hash).toMatch(/^[0-9a-f]{64}$/);
    const bodies = await query<{ id: number; corps: string | null }>(
      sql`select id, corps from messages where id in (${oldMessage?.id}, ${recentMessage?.id}) order by id`,
    );
    expect(bodies).toEqual([
      { id: oldMessage?.id, corps: null },
      { id: recentMessage?.id, corps: "corps récent" },
    ]);
    const outbox = await query<{ id: number }>(
      sql`select id from messages where id in (${expiredMessage?.id}, ${keptMessage?.id})`,
    );
    expect(outbox.map((message) => message.id)).toEqual([keptMessage?.id]);

    const again = await runPurge();
    expect(again).toMatchObject({
      sessions: 0,
      limitesDebit: 0,
      empreintes: 0,
      corpsMessages: 0,
      messages: 0,
    });
  });
});

describe("POST /api/cron/[job]", () => {
  const call = (job: string, authorization?: string) =>
    POST(
      new Request(`http://localhost:3000/api/cron/${job}`, {
        method: "POST",
        headers: authorization ? { authorization } : {},
      }),
      { params: Promise.resolve({ job }) },
    );

  it("refuses requests without the CRON_SECRET bearer", async () => {
    expect((await call("purge")).status).toBe(401);
    expect((await call("purge", "Bearer wrong")).status).toBe(401);
    expect((await call("purge", CRON_SECRET)).status).toBe(401);
  });

  it("answers 404 for an unknown job", async () => {
    const response = await call("inconnue", `Bearer ${CRON_SECRET}`);
    expect(response.status).toBe(404);
  });

  it("runs each job through Payload's queue and returns its result", async () => {
    for (const job of ["purge", "suivi-commandes", "rappels-veille"]) {
      const response = await call(job, `Bearer ${CRON_SECRET}`);
      expect(response.status, job).toBe(200);
      const body = (await response.json()) as Record<string, unknown>;
      expect(body).toMatchObject({ tache: job, statut: "termine", ok: true });
    }
    const payload = await getPayload();
    const runs = await payload.find({
      collection: "payload-jobs",
      where: { taskSlug: { equals: "purge" } },
      depth: 0,
    });
    expect(runs.docs.some((doc) => doc.completedAt && !doc.hasError)).toBe(true);
  });
});
