import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { planDemoFixtures } from "../prisma/demo-fixtures";
import { assertLocalFixtureDatabase, fixtureUuid } from "../prisma/demo-fixture-common";

const url = "postgresql://demo:private-fixture-value@127.0.0.1:65530/fithub_test?schema=public";
const env = { DATABASE_URL: url, DIRECT_URL: url, NODE_ENV: "test" };
const options = { runId: "rules-135", demoAt: "2030-03-01T12:00:00+07:00" };

test("135 plan: VN month boundary, 60-minute completed/future slots and stable IDs", () => {
  const p = planDemoFixtures(options);
  assert.deepEqual(p, planDemoFixtures(options));
  assert.equal(p.membership.startsOn, "2030-02-01");
  assert.equal(p.membership.endsBefore, "2030-05-01");
  assert.match(p.codes.invoice,/^INV-20300301-\d{4,}$/);
  assert.equal(p.completionSlot.start, "2030-03-01T03:45:00.000Z");
  assert.equal(p.completionSlot.end, "2030-03-01T04:45:00.000Z");
  assert.equal(+new Date(p.bookingSlot.end) - +new Date(p.bookingSlot.start), 3600000);
  assert.notEqual(p.ids.run, planDemoFixtures({ ...options, runId: "other-135" }).ids.run);
});

test("135 plan: invalid dates, timezone, gym window, path-like IDs rejected", () => {
  for (const demoAt of ["2030-02-30T12:00:00+07:00", "2030-03-01T12:00:00Z", "2030-03-01T12:00:00", "2030-03-01T07:14:00+07:00", "2030-03-01T20:46:00+07:00", "2030-03-01T24:00:00+07:00"])
    assert.throws(() => planDemoFixtures({ ...options, demoAt }));
  for (const runId of ["", "../run", "UPPERCASE", "a".repeat(25), "<script>"])
    assert.throws(() => planDemoFixtures({ ...options, runId }));
  for (const time of ["07:15", "20:45"]) assert.doesNotThrow(() => planDemoFixtures({ ...options, demoAt: `2030-03-01T${time}:00+07:00` }));
});

test("135 guard: remote databases, production, alternate schemas and mismatched URLs rejected without secrets", () => {
  assert.doesNotThrow(() => assertLocalFixtureDatabase(env));
  for (const bad of [
    { ...env, DATABASE_URL: url.replace("127.0.0.1", "db.supabase.co") },
    { ...env, NODE_ENV: "production" }, { ...env, DIRECT_URL: url.replace("fithub_test", "fithub") },
    { ...env, DIRECT_URL: url.replace(":65530", ":5432") },
    { ...env, DATABASE_URL: url + "&host=external" }, { ...env, DATABASE_URL: url.replace("schema=public", "schema=private") },
    { ...env, DATABASE_URL: "invalid-private-fixture-value" },
  ]) assert.throws(() => assertLocalFixtureDatabase(bad), e => e instanceof Error && e.message.startsWith("FIXTURE_") && !e.message.includes("private-fixture-value"));
});

test("135 identity: shared UUID helper preserves legacy PA5 identities byte for byte", () => {
  const hex = createHash("sha256").update("fithub-pa5:rpt-scanner").digest("hex");
  const old = `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-8${hex.slice(17,20)}-${hex.slice(20,32)}`;
  assert.equal(fixtureUuid("fithub-pa5", "rpt-scanner"), old);
});

test("135 CLI: default plan needs neither a password nor a database connection; rejects unknown/mixed flags", () => {
  const cwd = resolve(__dirname, "..");
  const run = (args: string[]) => spawnSync(process.execPath, [resolve(cwd, "../node_modules/tsx/dist/cli.mjs"), "--tsconfig", "tsconfig.json", "prisma/demo-fixtures.cli.ts", ...args], { cwd, env: { ...process.env, ...env, SEED_PASSWORD: "" }, encoding: "utf8", timeout: 30000, windowsHide: true });
  const flags = [`--run-id=${options.runId}`, `--demo-at=${options.demoAt}`];
  const plan = run(flags);
  assert.equal(plan.status, 0, plan.stderr);
  assert.equal(JSON.parse(plan.stdout).mode, "PLAN_ONLY_NO_DATABASE_CONNECTION");
  assert.ok(!plan.stdout.includes("private-fixture-value"));
  for (const extra of [["--apply","--check"],["--aply"],["--run-id=duplicate"]]) assert.notEqual(run([...flags,...extra]).status, 0);
});
