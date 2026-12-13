import "reflect-metadata";
import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { deleteApp, getApps } from "firebase-admin/app";
import { createPushAdapter } from "../src/modules/notifications/push.factory";
import { AppController } from "../src/app.controller";
import type { PrismaService } from "../src/database/prisma.service";

test("demo: no Firebase credential explicitly selects simulated push", () => {
  assert.equal(createPushAdapter({}).constructor.name, "SimulatedPushAdapter");
});
test("demo: malformed Firebase JSON fails without exposing its contents or silently simulating", () => {
  const secret = "PRIVATE-VALUE-MUST-NOT-APPEAR";
  for (const json of [secret, JSON.stringify({ type: "service_account", private_key: secret })])
    assert.throws(() => createPushAdapter({ FIREBASE_SERVICE_ACCOUNT_JSON: json }), e => e instanceof Error && e.message.includes("configuration is invalid") && !e.message.includes(secret));
});
test("demo: Firebase JSON works without a mounted credential file and takes precedence", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  try {
    const adapter = createPushAdapter({ FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ type: "service_account", project_id: "demo-fixture", client_email: "demo@demo-fixture.iam.gserviceaccount.com", private_key: privateKey }), FIREBASE_SERVICE_ACCOUNT_PATH: "missing-path" });
    assert.equal(adapter.mode, "FCM"); // Initialize only; no external token request or send.
  } finally { await Promise.all(getApps().filter(a => a.name === "fithub-push").map(a => deleteApp(a))); }
});
test("demo: health verifies database access and reports provider-neutral status", async () => {
  let calls = 0;
  const controller = new AppController({ user: { count: async () => { calls++; return 4; } } } as unknown as PrismaService);
  assert.deepEqual((await controller.getHealth()).database, "connected");
  assert.equal(calls, 1);
  const unavailable = new AppController({ user: { count: async () => { throw new Error("DB unavailable"); } } } as unknown as PrismaService);
  await assert.rejects(unavailable.getHealth());
});
