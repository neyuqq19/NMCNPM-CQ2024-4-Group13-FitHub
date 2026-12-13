import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { assertLocalFixtureDatabase } from "./demo-fixture-common";
import { applyDemoFixtures, inspectDemoFixtures, planDemoFixtures } from "./demo-fixtures";

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log("demo:fixtures --run-id=<lowercase-id> --demo-at=YYYY-MM-DDTHH:mm:00+07:00 [--apply|--check] [--report=<new-file>]\nDefault: plan only; Local fithub/fithub_test only. New accounts use ignored SEED_PASSWORD. --check is read-only. Reports never overwrite existing files.");
    return;
  }
  if (args.some(a => !/^(--run-id=|--demo-at=|--report=|--apply$|--check$)/.test(a)) ||
      new Set(args.map(a => a.split("=")[0])).size !== args.length || (args.includes("--apply") && args.includes("--check")))
    throw new Error("FIXTURE_ARGUMENTS_INVALID");
  const option = (name: string) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? "";
  assertLocalFixtureDatabase(process.env);
  const options = { runId: option("run-id"), demoAt: option("demo-at") };
  const plan = planDemoFixtures(options);
  // The wrapper starts in backend; user report paths are relative to src.
  const report = option("report") ? resolve("..", option("report")) : undefined;
  if (report && existsSync(report)) throw new Error("FIXTURE_REPORT_EXISTS_CHOOSE_NEW_PATH");
  let result: unknown;
  if (!args.includes("--apply") && !args.includes("--check")) {
    result = { mode: "PLAN_ONLY_NO_DATABASE_CONNECTION", ...plan };
  } else {
    const db = new PrismaClient();
    try {
      if (args.includes("--apply")) result = { mode: "APPLY_LOCAL", ...await applyDemoFixtures(db, options, process.env) };
      else {
        const state = await inspectDemoFixtures(db, options, process.env);
        result = { mode: "CHECK_READ_ONLY", ...state };
        if (!state.readyNow) process.exitCode = 1;
      }
    } finally { await db.$disconnect(); }
  }
  const database = new URL(process.env.DATABASE_URL!);
  const json = JSON.stringify({ ...(result as Record<string, unknown>), databaseTarget: { host: database.hostname, port: database.port || "5432", name: database.pathname.slice(1) } }, null, 2) + "\n";
  if (report) { mkdirSync(dirname(report), { recursive: true }); writeFileSync(report, json, { flag: "wx" }); }
  console.log(json);
}
main().catch(error => {
  // Prisma/provider errors can embed connection details. Only emit our fixed codes.
  console.error(error instanceof Error && /^FIXTURE_[A-Z0-9_]+$/.test(error.message) ? error.message : "FIXTURE_COMMAND_FAILED_CHECK_LOCAL_DATABASE_AND_RUN_ID");
  process.exitCode = 1;
});
