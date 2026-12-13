import test from "node:test";
import assert from "node:assert/strict";
import { checkDemoConfig, isLocalDatabase } from "../demo-config.mjs";
import { assertDemoDatabase } from "../demo-db.mjs";

const local = () => ({ DATABASE_URL: "postgresql://fithub:test-password@127.0.0.1:55432/fithub", DIRECT_URL: "postgresql://fithub:test-password@127.0.0.1:55432/fithub", NODE_ENV: "development", SESSION_SECRET: "a".repeat(40), CHECKIN_SIGNING_SECRET: "b".repeat(40), PT_COMPLETION_SECRET: "c".repeat(40) });
test("demo config: local core can pass while missing real AI/push remains explicit", () => {
  const report = checkDemoConfig(local());
  assert.equal(report.ready, true);
  assert.equal(report.checks.find(c => c.id === "ai").status, "WARN");
  assert.equal(report.modes.push, "SIMULATED");
  assert.equal(checkDemoConfig(local(), { requireAi: true }).ready, false);
});
test("local commands reject remote URLs, another database, port, or mismatched migration target", () => {
  for (const value of ["postgresql://u:p@example.com/fithub", "postgresql://u:p@127.0.0.1/production", "bad-url"])
    assert.equal(isLocalDatabase(value), false);
  assert.doesNotThrow(() => assertDemoDatabase(local()));
  for (const patch of [{ DIRECT_URL: "postgresql://u:p@example.com/postgres" }, { DIRECT_URL: local().DIRECT_URL.replace("/fithub", "/fithub_test") }, { DATABASE_URL: local().DATABASE_URL.replace(":55432", ":5432") }])
    assert.throws(() => assertDemoDatabase({ ...local(), ...patch }));
});
test("deploy preflight requires real HTTPS targets and stable private secrets even in staging", () => {
  const env = { ...local(), NODE_ENV: "staging", DATABASE_URL: "postgresql://u:p@db.example.com:6543/postgres", DIRECT_URL: "postgresql://u:p@db.example.com:5432/postgres", VITE_API_BASE_URL: "https://api.example.com", EXPO_PUBLIC_API_URL: "https://api.example.com", VNPAY_RETURN_URL: "https://web.example.com" };
  assert.equal(checkDemoConfig(env, { profile: "deploy" }).ready, true);
  for (const patch of [{ SESSION_SECRET: "replace-with-a-random-secret-at-least-32-characters" }, { VITE_API_BASE_URL: "http://localhost:3000" }, { DIRECT_URL: env.DATABASE_URL }, { NODE_ENV: "production" }])
    assert.equal(checkDemoConfig({ ...env, ...patch }, { profile: "deploy" }).ready, false);
});
test("invalid credentials and provider settings never leak into preflight reports", () => {
  const privateValue = "private-material-must-not-be-logged";
  for (const patch of [{ DATABASE_URL: `not-a-url-${privateValue}` }, { FIREBASE_SERVICE_ACCOUNT_JSON: `{"private_key":"${privateValue}"` }, { AI_PROVIDER_MODE: "MISSPELLED" }, { PT_COMMISSION_PER_SESSION_VND: "-1" }, { REMINDER_DISPATCH_ENABLED: "true", REMINDER_DISPATCH_INTERVAL_MS: "12" }]) {
    const report = checkDemoConfig({ ...local(), ...patch });
    assert.equal(report.ready, false);
    assert.equal(JSON.stringify(report).includes(privateValue), false);
  }
});
test("production fake AI and whitespace-only secrets cannot pass deploy readiness", () => {
  const a = checkDemoConfig({ ...local(), NODE_ENV: "production", AI_PROVIDER_MODE: "FAKE" });
  assert.equal(a.ready, false);
  assert.equal(a.checks.find(c => c.id === "ai-production").status, "FAIL");
  const b = checkDemoConfig({ ...local(), PT_COMPLETION_SECRET: " ".repeat(40) }, { profile: "deploy" });
  assert.equal(b.checks.find(c => c.id === "PT_COMPLETION_SECRET").status, "FAIL");
});
