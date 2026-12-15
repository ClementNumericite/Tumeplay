import { afterAll } from "vitest";
import { testDatabaseUri } from "./database";

// Runs before each test file imports the app, so src/env.ts parses these values.
Object.assign(process.env, {
  DATABASE_URI: testDatabaseUri(),
  DATABASE_PUSH: "true",
  APP_URL: "http://localhost:3000",
  SMS_DRIVER: "console",
  SMTP_URL: "",
  DEMO_MODE: "false",
  TRUST_PROXY: "false",
});
process.env.PAYLOAD_SECRET ||= "integration-tests-payload-secret-0123456789";
process.env.PHONE_HASH_SECRET ||= "integration-tests-phone-hash-secret-0123456789";

afterAll(async () => {
  const { getPayload } = await import("@/server/payload");
  await (await getPayload()).destroy();
});
