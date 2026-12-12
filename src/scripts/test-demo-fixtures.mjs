import { spawnSync } from "node:child_process";
import { loadDemoEnv, root } from "./demo-config.mjs";
try {
  const env = loadDemoEnv();
  const url = new URL(process.env.TEST_DATABASE_URL || env.DATABASE_URL);
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw new Error();
  if (!process.env.TEST_DATABASE_URL) url.pathname = "/fithub_test";
  if (url.pathname !== "/fithub_test") throw new Error();
  const r = spawnSync(process.execPath, ["scripts/test-database.mjs", "test/demo-fixtures-rules.test.ts", "test/demo-fixtures.test.ts", "test/transaction.test.ts", "test/pa5-acceptance.test.ts"], { cwd: root, env: { ...process.env, TEST_DATABASE_URL: url.href }, stdio: "inherit", windowsHide: true });
  process.exitCode = r.status ?? 1;
} catch { console.error("FIXTURE_TEST_REQUIRES_LOCAL_FITHUB_TEST"); process.exitCode = 1; }
