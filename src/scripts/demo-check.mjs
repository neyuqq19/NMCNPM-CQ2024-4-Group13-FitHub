import { resolve } from "node:path";
import { root, loadDemoEnv, checkDemoConfig } from "./demo-config.mjs";

try {
  const args = process.argv.slice(2);
  const profile = args.includes("--deploy") ? "deploy" : "local";
  const fileArg = args.find(a => a.startsWith("--env-file="));
  const env = loadDemoEnv(fileArg ? resolve(fileArg.slice(11)) : undefined);
  // Firebase relative file paths follow backend's runtime working directory.
  if (env.FIREBASE_SERVICE_ACCOUNT_PATH) env.FIREBASE_SERVICE_ACCOUNT_PATH = resolve(root, "backend", env.FIREBASE_SERVICE_ACCOUNT_PATH);
  const report = checkDemoConfig(env, { profile, requireAi: args.includes("--require-ai") });
  for (const c of report.checks) console.log(`${c.status} ${c.id}: ${c.message}`);
  console.log(`Configuration ${report.ready ? "PASS" : "FAIL"}; this is not deployment or device acceptance.`);
  if (!report.ready) process.exitCode = 1;
} catch { console.error("FAIL Cannot check demo configuration. No secret values were printed."); process.exitCode = 1; }
