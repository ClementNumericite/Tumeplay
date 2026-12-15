import { z } from "zod";

const flag = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((value) => value === "true" || value === "1");

const optionalText = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value.trim() === "" ? undefined : value));

const DEV_SECRET_PREFIX = "dev-only-";

const optionalUrl = optionalText.pipe(z.url().optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PHASE: z.string().optional(),
    DATABASE_URI: optionalText,
    POSTGRESQL_ADDON_URI: optionalText,
    DATABASE_PUSH: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    PAYLOAD_SECRET: z.string().min(32, "PAYLOAD_SECRET must hold at least 32 characters"),
    APP_URL: z.url().default("http://localhost:3000"),
    PHONE_HASH_SECRET: z.string().min(32, "PHONE_HASH_SECRET must hold at least 32 characters"),
    SMS_DRIVER: z.enum(["console", "http"]).default("console"),
    SMS_HTTP_URL: optionalUrl,
    SMS_HTTP_TOKEN: optionalText,
    SMS_SENDER: z.string().default("TuMePlay"),
    EMAIL_FROM: z.string().default("TuMePlay Guyane <ne-pas-repondre@tumeplay.example.org>"),
    SMTP_URL: optionalUrl,
    DEMO_MODE: flag,
    ALLOW_DEMO_IN_PRODUCTION: flag,
    TRUST_PROXY: flag,
    CRON_SECRET: optionalText.pipe(z.string().min(32).optional()),
    METABASE_SITE_URL: optionalUrl,
    METABASE_EMBED_SECRET: optionalText,
    METABASE_DASHBOARD_ID: optionalText,
    MEDIA_DIR: optionalText,
  })
  .superRefine((env, ctx) => {
    if (!env.DATABASE_URI && !env.POSTGRESQL_ADDON_URI) {
      ctx.addIssue({ code: "custom", path: ["DATABASE_URI"], message: "DATABASE_URI is required" });
    }
    if (env.SMS_DRIVER === "http" && (!env.SMS_HTTP_URL || !env.SMS_HTTP_TOKEN)) {
      ctx.addIssue({
        code: "custom",
        path: ["SMS_DRIVER"],
        message: "SMS_DRIVER=http needs SMS_HTTP_URL and SMS_HTTP_TOKEN",
      });
    }
    const running = env.NEXT_PHASE !== "phase-production-build";
    if (running && env.NODE_ENV === "production") {
      for (const name of ["PAYLOAD_SECRET", "PHONE_HASH_SECRET", "CRON_SECRET"] as const) {
        if (env[name]?.startsWith(DEV_SECRET_PREFIX)) {
          ctx.addIssue({
            code: "custom",
            path: [name],
            message: `${name} still holds the development value from .env.example`,
          });
        }
      }
    }
    if (
      running &&
      env.NODE_ENV === "production" &&
      env.DEMO_MODE &&
      !env.ALLOW_DEMO_IN_PRODUCTION
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["DEMO_MODE"],
        message: "DEMO_MODE is refused in production unless ALLOW_DEMO_IN_PRODUCTION=true",
      });
    }
  })
  .transform(({ DATABASE_URI, POSTGRESQL_ADDON_URI, ...rest }) => ({
    ...rest,
    DATABASE_URI: (DATABASE_URI ?? POSTGRESQL_ADDON_URI) as string,
  }));

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment:\n${details}`);
  }
  return result.data;
}

export const env = parseEnv(process.env);
