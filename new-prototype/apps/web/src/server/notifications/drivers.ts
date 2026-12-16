import { env } from "@/env";

export type SmsMessage = { to: string; body: string };

export type SmsDriver = {
  /** `console` only simulates: the outbox keeps the body so the team can read it. */
  readonly name: "console" | "http";
  send(message: SmsMessage): Promise<{ id?: string }>;
};

export type SmsDriverConfig = Pick<
  typeof env,
  "SMS_DRIVER" | "SMS_HTTP_URL" | "SMS_HTTP_TOKEN" | "SMS_SENDER"
>;

export const consoleSmsDriver: SmsDriver = {
  name: "console",
  async send() {
    return {};
  },
};

/** Generic JSON POST `{ to, from, body }` with a bearer token; to adapt once the provider is chosen. */
export function createHttpSmsDriver(config: {
  url: string;
  token: string;
  sender: string;
  timeoutMs?: number;
}): SmsDriver {
  return {
    name: "http",
    async send({ to, body }) {
      const response = await fetch(config.url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${config.token}`,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({ to, from: config.sender, body }),
        signal: AbortSignal.timeout(config.timeoutMs ?? 10_000),
      });
      if (!response.ok) throw new Error(`Fournisseur SMS : HTTP ${response.status}`);
      const data = (await response.json().catch(() => null)) as {
        id?: unknown;
        messageId?: unknown;
      } | null;
      const id = data?.id ?? data?.messageId;
      return typeof id === "string" || typeof id === "number" ? { id: String(id) } : {};
    },
  };
}

/** Never falls back to the console driver: a misconfigured provider must fail loudly. */
export function getSmsDriver(config: SmsDriverConfig = env): SmsDriver {
  if (config.SMS_DRIVER !== "http") return consoleSmsDriver;
  if (!config.SMS_HTTP_URL || !config.SMS_HTTP_TOKEN) {
    throw new Error("SMS_DRIVER=http needs SMS_HTTP_URL and SMS_HTTP_TOKEN");
  }
  return createHttpSmsDriver({
    url: config.SMS_HTTP_URL,
    token: config.SMS_HTTP_TOKEN,
    sender: config.SMS_SENDER,
  });
}
