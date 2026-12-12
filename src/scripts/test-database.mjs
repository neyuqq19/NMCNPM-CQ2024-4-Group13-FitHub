import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cwd = resolve(root, "backend");
const url =
  process.env.TEST_DATABASE_URL ||
  "postgresql://fithub:fithub_local_only@127.0.0.1:55432/fithub_test?schema=public";
const parsed = new URL(url);
if (
  !["127.0.0.1", "localhost"].includes(parsed.hostname) ||
  parsed.pathname !== "/fithub_test"
) {
  throw new Error(
    "Database tests only run against local fithub_test. No other database will be modified.",
  );
}
const env = {
  ...process.env,
  DATABASE_URL: url,
  DIRECT_URL: url,
  // Automated fixtures must never dispatch to real devices or read service-account files.
  FIREBASE_SERVICE_ACCOUNT_PATH: "",
  FIREBASE_SERVICE_ACCOUNT_JSON: "",
  GOOGLE_APPLICATION_CREDENTIALS: "",
  INCIDENT_OUTBOX_ENABLED: "false",
};
const selected = process.argv.slice(2);
const testFiles = [
  "test/database.test.ts",
  "test/members.test.ts",
  "test/auth-registration.test.ts",
  "test/check-ins.test.ts",
  "test/sales.test.ts",
  "test/packages-memberships.test.ts",
  "test/equipments.test.ts",
  "test/workouts-rules.test.ts",
  "test/workouts.test.ts",
  "test/trainers.test.ts",
  "test/working-slots.test.ts",
  "src/trainers/__tests__/trainers.service.spec.ts",
  "test/notifications-rules.test.ts",
  "test/notifications.test.ts",
  "src/workouts/__tests__/workouts.service.spec.ts",
  "test/pt-bookings-rules.test.ts",
  "test/pt-bookings.test.ts",
  "test/pa5-backend.test.ts",
  "test/pa5-acceptance.test.ts",
  "test/uc12-uc14-uc18-uc19-rules.test.ts",
  "test/gemini-ai.adapter.test.ts",
  "test/demo-fixtures-rules.test.ts",
  "test/demo-fixtures.test.ts",
  "test/transaction.test.ts",
  "test/uc12-uc14-uc18-uc19.test.ts",
];
if (selected.some((name) => !testFiles.includes(name)))
  throw new Error("Select only known database test files.");
for (const args of [
  [resolve(root, "node_modules/prisma/build/index.js"), "migrate", "deploy"],
  [
    "--import",
    "tsx",
    "--test",
    "--test-concurrency=1",
    ...(selected.length ? selected : testFiles),
  ],
]) {
  const result = spawnSync(process.execPath, args, {
    cwd,
    env,
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
