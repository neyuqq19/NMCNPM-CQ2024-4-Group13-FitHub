import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { root, loadDemoEnv } from "./demo-config.mjs";

const result = spawnSync(process.execPath, [resolve(root, "node_modules/tsx/dist/cli.mjs"), "--tsconfig", resolve(root, "backend/tsconfig.json"), resolve(root, "backend/prisma/demo-fixtures.cli.ts"), ...process.argv.slice(2)], {
  cwd: resolve(root, "backend"), env: loadDemoEnv(), stdio: "inherit", windowsHide: true,
});
if (result.error) console.error("FIXTURE_COMMAND_COULD_NOT_START");
process.exitCode = result.status ?? 1;
