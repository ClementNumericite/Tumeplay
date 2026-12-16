import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Message } from "@/payload-types";
import { query, sql } from "@/server/db";
import {
  createHttpSmsDriver,
  getSmsDriver,
  maskEmail,
  sendReferentAlert,
  sendSms,
  type SmsDriver,
} from "@/server/notifications";
import { getPayload } from "@/server/payload";
import { createOrder, createReferent } from "./factories";

const PHONE = "06 94 12 34 56";
const DIGITS = /94\s?12\s?34|941234|0694|\+594/;

async function outbox(id: number): Promise<Message> {
  const payload = await getPayload();
  return payload.findByID({ collection: "messages", id, depth: 0 });
}

function expectNoPhone(message: Message) {
  const { corps: _body, ...rest } = message;
  expect(JSON.stringify(rest)).not.toMatch(DIGITS);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("sendSms", () => {
  it("simulates with the console driver: masked recipient, body kept, nothing personal logged", async () => {
    const payload = await getPayload();
    const info = vi.spyOn(payload.logger, "info");
    const order = await createOrder();
    const result = await sendSms(
      "lien_confirmation",
      PHONE,
      { minutes: 30, lien: "http://localhost:3000/c/abc" },
      { commandeId: order.id },
    );
    if (!result.ok) throw new Error(result.message);
    expect(result.statut).toBe("simule");
    const message = await outbox(result.messageId);
    expect(message).toMatchObject({
      canal: "sms",
      gabarit: "lien_confirmation",
      statut: "simule",
      destinataireMasque: "06 94 •• •• 56",
      commande: order.id,
      corps:
        "TuMePlay : ouvre ce lien pour confirmer ta commande de box (valable 30 min) : http://localhost:3000/c/abc",
    });
    expectNoPhone(message);
    expect(message.corps).not.toMatch(DIGITS);
    const logged = info.mock.calls.map((call) => JSON.stringify(call)).join("\n");
    expect(logged).toContain(`Message ${result.messageId}`);
    expect(logged).not.toMatch(DIGITS);
    expect(logged).not.toContain("confirme ta commande");
    const [row] = await query<{ sms_envoyes: number }>(
      sql`select sms_envoyes::int as sms_envoyes from commandes where id = ${order.id}`,
    );
    expect(row?.sms_envoyes).toBe(1);
  });

  it("posts to the http provider with a bearer token and keeps no body", async () => {
    const received: { headers: IncomingMessage["headers"]; body: unknown }[] = [];
    const server = createServer((request, response) => {
      let raw = "";
      request.on("data", (chunk: Buffer) => {
        raw += chunk.toString();
      });
      request.on("end", () => {
        received.push({ headers: request.headers, body: JSON.parse(raw) });
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ id: "fournisseur-42" }));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const driver = createHttpSmsDriver({
        url: `http://127.0.0.1:${port}/sms`,
        token: "jeton-de-test",
        sender: "TuMePlay",
      });
      const result = await sendSms(
        "commande_annulee",
        PHONE,
        { code: "TMP-7K3F", lien: "http://localhost:3000" },
        { driver },
      );
      if (!result.ok) throw new Error(result.message);
      expect(result.statut).toBe("envoye");
      expect(received).toHaveLength(1);
      expect(received[0]?.headers.authorization).toBe("Bearer jeton-de-test");
      expect(received[0]?.body).toEqual({
        to: "+594694123456",
        from: "TuMePlay",
        body: "TuMePlay : ta commande TMP-7K3F a ete annulee. Tu peux en refaire une sur http://localhost:3000",
      });
      const message = await outbox(result.messageId);
      expect(message).toMatchObject({ statut: "envoye", idFournisseur: "fournisseur-42" });
      expect(message.corps ?? null).toBeNull();
      expectNoPhone(message);
    } finally {
      server.close();
    }
  });

  it("records a failure without the body or the number", async () => {
    const failing: SmsDriver = {
      name: "http",
      send: async () => {
        throw new Error("Fournisseur SMS : HTTP 503");
      },
    };
    const result = await sendSms(
      "commande_reprogrammee",
      PHONE,
      { code: "TMP-7K3F", creneau: "mardi 22 decembre, 14 h 00 - 16 h 00", structure: "CDPS" },
      { driver: failing },
    );
    expect(result).toMatchObject({ ok: false, code: "echec_envoi" });
    const message = await outbox(result.messageId);
    expect(message).toMatchObject({ statut: "echec", erreur: "Fournisseur SMS : HTTP 503" });
    expect(message.corps ?? null).toBeNull();
    expectNoPhone(message);
  });

  it("refuses a number that cannot receive SMS", async () => {
    const result = await sendSms("commande_annulee", "05 94 12 34 56", {
      code: "TMP-7K3F",
      lien: "http://localhost:3000",
    });
    expect(result).toMatchObject({ ok: false, code: "destinataire_invalide" });
    const message = await outbox(result.messageId);
    expect(message).toMatchObject({ statut: "echec", destinataireMasque: "•• •• •• •• ••" });
    expectNoPhone(message);
  });
});

describe("sendReferentAlert", () => {
  it("e-mails by default, without any personal data of the young person", async () => {
    const { referent } = await createReferent();
    const order = await createOrder({ referent, statut: "confirmee" });
    const result = await sendReferentAlert(order.id);
    expect(result).toEqual({ ok: true, canaux: ["email"], echecs: [] });
    const payload = await getPayload();
    const { docs } = await payload.find({
      collection: "messages",
      where: { commande: { equals: order.id } },
      depth: 0,
    });
    expect(docs).toHaveLength(1);
    const email = docs[0] as Message;
    expect(email).toMatchObject({
      canal: "email",
      gabarit: "alerte_referent",
      statut: "simule",
      destinataireMasque: maskEmail(referent.email),
      referent: referent.id,
    });
    expect(email.destinataireMasque).toMatch(/^r•••@referents\.tumeplay\.test$/);
    expect(email.corps).toContain(order.code);
    expect(email.corps).toContain(`/referent/commandes/${order.code}`);
    expect(email.corps).not.toContain("Camille");
    expect(email.corps).not.toMatch(DIGITS);
    const [row] = await query<{ alerte_referent_le: string | null; sms_envoyes: number }>(
      sql`select alerte_referent_le, coalesce(sms_envoyes, 0)::int as sms_envoyes
            from commandes where id = ${order.id}`,
    );
    expect(row?.alerte_referent_le).not.toBeNull();
    expect(row?.sms_envoyes).toBe(0);
  });

  it("uses SMS and e-mail when asked, and falls back to e-mail without a usable phone", async () => {
    const both = await createReferent({ canalAlerte: "email_sms", telephoneAlerte: "0639981234" });
    const order = await createOrder({ referent: both.referent, statut: "confirmee" });
    expect(await sendReferentAlert(order.id)).toEqual({
      ok: true,
      canaux: ["sms", "email"],
      echecs: [],
    });
    const payload = await getPayload();
    const { docs } = await payload.find({
      collection: "messages",
      where: { commande: { equals: order.id }, canal: { equals: "sms" } },
      depth: 0,
    });
    expect(docs[0]?.corps).toMatch(
      new RegExp(`^TuMePlay : nouvelle commande ${order.code} pour .+\\(Box .+\\)\\. Details : `),
    );
    expect(docs[0]?.corps).not.toContain("Camille");
    expect(docs[0]?.destinataireMasque).toBe("06 39 •• •• 34");

    const smsOnly = await createReferent({ canalAlerte: "sms" });
    const other = await createOrder({ referent: smsOnly.referent, statut: "confirmee" });
    expect(await sendReferentAlert(other.id)).toEqual({ ok: true, canaux: ["email"], echecs: [] });
  });

  it("reports an unknown order", async () => {
    expect(await sendReferentAlert(999_999_999)).toMatchObject({ ok: false, code: "introuvable" });
  });
});

describe("getSmsDriver", () => {
  it("throws on an incomplete HTTP provider instead of falling back to the console driver", () => {
    const http = {
      SMS_DRIVER: "http" as const,
      SMS_HTTP_URL: "https://sms.example.org/send",
      SMS_HTTP_TOKEN: "jeton-de-test",
      SMS_SENDER: "TuMePlay",
    };
    expect(getSmsDriver(http).name).toBe("http");
    expect(() => getSmsDriver({ ...http, SMS_HTTP_URL: undefined })).toThrow(/SMS_HTTP_URL/);
    expect(() => getSmsDriver({ ...http, SMS_HTTP_TOKEN: undefined })).toThrow(/SMS_HTTP_TOKEN/);
    expect(getSmsDriver({ ...http, SMS_DRIVER: "console" }).name).toBe("console");
  });
});
