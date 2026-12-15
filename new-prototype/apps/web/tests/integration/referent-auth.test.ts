import type { PayloadHandler } from "payload";
import { describe, expect, it } from "vitest";
import { query, sql } from "@/server/db";
import { getPayload } from "@/server/payload";
import {
  authenticateReferent,
  changeReferentPassword,
  MESSAGES,
  referentFromHeaders,
  requestPasswordReset,
  resetReferentPassword,
} from "@/server/referent";
import { createReferent } from "./factories";

const PASSWORD = "mot-de-passe-de-test-2026";

/** What a browser sends on a same-origin navigation (Payload's CSRF check reads Sec-Fetch-Site). */
function cookieHeaders(token: string): Headers {
  return new Headers({ cookie: `payload-token=${token}`, "sec-fetch-site": "same-origin" });
}

async function resetMails(referentId: number) {
  return query<{ corps: string | null; destinataire_masque: string; statut: string }>(
    sql`select corps, destinataire_masque, statut::text as statut from messages
         where referent_id = ${referentId} and gabarit = 'reinitialisation_mot_de_passe'
         order by id`,
  );
}

function tokenFrom(corps: string | null): string {
  const match = /\/referent\/mot-de-passe\/([^\s]+)/.exec(corps ?? "");
  if (!match?.[1]) throw new Error("No reset link in the e-mail");
  return decodeURIComponent(match[1]);
}

async function deactivate(referentId: number) {
  const payload = await getPayload();
  await payload.update({ collection: "referents", id: referentId, data: { actif: false } });
}

describe("login", () => {
  it("logs in an active référent and records the connexion", async () => {
    const { referent } = await createReferent();
    const result = await authenticateReferent(referent.email.toUpperCase(), PASSWORD);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.referentId).toBe(referent.id);
    expect((await referentFromHeaders(cookieHeaders(result.token)))?.id).toBe(referent.id);
    const [event] = await query<{ total: number }>(
      sql`select count(*)::int as total from evenements
           where type = 'referent_connexion' and referent_id = ${referent.id}`,
    );
    expect(event?.total).toBe(1);
  });

  it("answers the same generic error for a wrong password, an unknown address and an inactive account", async () => {
    const { referent } = await createReferent();
    const { referent: inactive } = await createReferent();
    await deactivate(inactive.id);
    const generic = { ok: false, code: "identifiants_invalides", message: MESSAGES.identifiants };
    expect(await authenticateReferent(referent.email, "mauvais-mot-de-passe")).toEqual(generic);
    expect(await authenticateReferent("personne@referents.tumeplay.test", PASSWORD)).toEqual(
      generic,
    );
    expect(await authenticateReferent(inactive.email, PASSWORD)).toEqual(generic);
  });

  it("locks the account after 5 wrong passwords, even for the right password", async () => {
    const { referent } = await createReferent();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await authenticateReferent(referent.email, "mauvais-mot-de-passe")).toMatchObject({
        code: "identifiants_invalides",
      });
    }
    expect(await authenticateReferent(referent.email, PASSWORD)).toEqual({
      ok: false,
      code: "trop_de_tentatives",
      message: MESSAGES.tropDeTentatives,
    });
  });

  it("rate-limits attempts per address, whether the account exists or not", async () => {
    const adresse = "inconnu-limite@referents.tumeplay.test";
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await authenticateReferent(adresse, "x")).ok).toBe(false);
    }
    expect(await authenticateReferent(adresse, "x")).toMatchObject({ code: "trop_de_tentatives" });
  });

  it("answers an unknown address like a locked account past the lockout threshold", async () => {
    const { referent } = await createReferent();
    const inconnue = `inconnue-${referent.id}@referents.tumeplay.test`;
    for (const adresse of [referent.email, inconnue]) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        expect(await authenticateReferent(adresse, "mauvais-mot-de-passe")).toMatchObject({
          code: "identifiants_invalides",
        });
      }
    }
    const locked = await authenticateReferent(referent.email, "mauvais-mot-de-passe");
    expect(await authenticateReferent(inconnue, "mauvais-mot-de-passe")).toEqual(locked);
    expect(locked).toMatchObject({ code: "trop_de_tentatives" });
  });

  it("forgets earlier failures after a successful login", async () => {
    const { referent } = await createReferent();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await authenticateReferent(referent.email, "mauvais-mot-de-passe");
    }
    expect((await authenticateReferent(referent.email, PASSWORD)).ok).toBe(true);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect(await authenticateReferent(referent.email, "mauvais-mot-de-passe")).toMatchObject({
        code: "identifiants_invalides",
      });
    }
    expect((await authenticateReferent(referent.email, PASSWORD)).ok).toBe(true);
  });

  it("rate-limits attempts per IP address when it is known", async () => {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await authenticateReferent(`ip-${attempt}@referents.tumeplay.test`, "x", {
        ip: "203.0.113.9",
      });
    }
    const { referent } = await createReferent();
    expect(
      await authenticateReferent(referent.email, PASSWORD, { ip: "203.0.113.9" }),
    ).toMatchObject({
      code: "trop_de_tentatives",
    });
    expect((await authenticateReferent(referent.email, PASSWORD, { ip: "203.0.113.10" })).ok).toBe(
      true,
    );
  });

  it("drops the session of a référent deactivated after login", async () => {
    const { referent } = await createReferent();
    const result = await authenticateReferent(referent.email, PASSWORD);
    if (!result.ok) throw new Error("Login should succeed");
    expect(await referentFromHeaders(cookieHeaders(result.token))).not.toBeNull();
    await deactivate(referent.id);
    expect(await referentFromHeaders(cookieHeaders(result.token))).toBeNull();
  });

  it("does not accept a staff session as a référent", async () => {
    const payload = await getPayload();
    const email = `staff-${Date.now()}@tumeplay.example.org`;
    await payload.create({
      collection: "users",
      data: { email, password: PASSWORD, nom: "Équipe", role: "pilotage" },
    });
    const { token } = await payload.login({
      collection: "users",
      data: { email, password: PASSWORD },
    });
    expect(await referentFromHeaders(cookieHeaders(token ?? ""))).toBeNull();
  });
});

describe("password reset", () => {
  it("always answers the same sentence and only writes an outbox e-mail for an existing active account", async () => {
    const { referent } = await createReferent();
    const { referent: inactive } = await createReferent();
    await deactivate(inactive.id);
    const same = { ok: true, message: MESSAGES.demandeEnvoyee };
    expect(await requestPasswordReset("personne@referents.tumeplay.test")).toEqual(same);
    expect(await requestPasswordReset(inactive.email)).toEqual(same);
    expect(await requestPasswordReset(` ${referent.email.toUpperCase()} `)).toEqual(same);

    expect(await resetMails(inactive.id)).toEqual([]);
    const mails = await resetMails(referent.id);
    expect(mails).toHaveLength(1);
    expect(mails[0]?.statut).toBe("simule");
    expect(mails[0]?.destinataire_masque).not.toContain(referent.email);
    expect(mails[0]?.corps).toContain("http://localhost:3000/referent/mot-de-passe/");
    expect(mails[0]?.corps).not.toContain("/admin/");
  });

  it("resets the password through the front-office link, once", async () => {
    const { referent } = await createReferent();
    await requestPasswordReset(referent.email);
    const token = tokenFrom((await resetMails(referent.id))[0]?.corps ?? null);
    const nouveau = "un-nouveau-mot-de-passe-solide";

    expect(await resetReferentPassword(token, "court", "court")).toMatchObject({
      code: "mot_de_passe_invalide",
      message: MESSAGES.motDePasseCourt,
    });
    expect(await resetReferentPassword(token, nouveau, `${nouveau}!`)).toMatchObject({
      code: "mot_de_passe_invalide",
      message: MESSAGES.confirmationDifferente,
    });
    expect(await resetReferentPassword(token, nouveau, nouveau)).toEqual({ ok: true });
    expect((await authenticateReferent(referent.email, nouveau)).ok).toBe(true);
    expect((await authenticateReferent(referent.email, PASSWORD)).ok).toBe(false);
    expect(await resetReferentPassword(token, nouveau, nouveau)).toMatchObject({
      code: "lien_invalide",
      message: MESSAGES.lienInvalide,
    });
    expect(await resetReferentPassword("jeton-invente", nouveau, nouveau)).toMatchObject({
      code: "lien_invalide",
    });
  });

  it("rate-limits requests per address and per IP without changing the answer", async () => {
    const { referent } = await createReferent();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await requestPasswordReset(referent.email)).toEqual({
        ok: true,
        message: MESSAGES.demandeEnvoyee,
      });
    }
    expect(await resetMails(referent.id)).toHaveLength(3);

    const { referent: other } = await createReferent();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await requestPasswordReset(`ip-${attempt}@referents.tumeplay.test`, { ip: "198.51.100.20" });
    }
    await requestPasswordReset(other.email, { ip: "198.51.100.20" });
    expect(await resetMails(other.id)).toHaveLength(0);
  });

  it.each(["/forgot-password", "/login"])(
    "closes Payload's open REST %s endpoint for référents",
    async (path) => {
      const payload = await getPayload();
      const endpoint = (payload.collections.referents.config.endpoints || []).find(
        (e) => e.path === path && e.method === "post",
      );
      if (!endpoint) throw new Error(`The référents collection should override ${path}`);
      const handler: PayloadHandler = endpoint.handler;
      const response = await handler({} as Parameters<PayloadHandler>[0]);
      expect(response.status).toBe(403);
    },
  );
});

describe("password change", () => {
  it("checks the current password, applies the policy and opens a new session", async () => {
    const { referent } = await createReferent();
    const login = await authenticateReferent(referent.email, PASSWORD);
    if (!login.ok) throw new Error("Login should succeed");
    const nouveau = "encore-un-mot-de-passe-2027";
    expect(
      await changeReferentPassword(referent.id, { actuel: "faux", nouveau, confirmation: nouveau }),
    ).toMatchObject({ ok: false, code: "mot_de_passe_actuel" });
    expect(
      await changeReferentPassword(referent.id, {
        actuel: PASSWORD,
        nouveau: "court",
        confirmation: "court",
      }),
    ).toMatchObject({ ok: false, code: "mot_de_passe_invalide" });
    const changed = await changeReferentPassword(referent.id, {
      actuel: PASSWORD,
      nouveau,
      confirmation: nouveau,
    });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expect(await referentFromHeaders(cookieHeaders(login.token))).toBeNull();
    expect((await referentFromHeaders(cookieHeaders(changed.token)))?.id).toBe(referent.id);
  });
});
