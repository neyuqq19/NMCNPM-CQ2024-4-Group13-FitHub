import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { root, loadDemoEnv } from "./demo-config.mjs";
import { assertDemoDatabase, ensureDemoDatabase, stopDemoDatabase } from "./demo-db.mjs";

const require = createRequire(import.meta.url);
const mode = process.argv[2] || "start";
const children = [];
let stopping = false;
function run(args, cwd, env) {
  const r = spawnSync(process.execPath, args, { cwd, env, windowsHide: true, stdio: "inherit" });
  if (r.status !== 0) throw new Error("Demo preparation failed; see the command output above.");
}
async function free(port) {
  await new Promise((ok, fail) => {
    const s = createServer(); s.once("error", () => fail(new Error(`Port ${port} is occupied; existing processes were not stopped.`)));
    s.listen(port, "0.0.0.0", () => s.close(ok));
  });
}
async function healthy(url, child) {
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("A demo service exited before readiness.");
    try { const r = await fetch(url, { signal: AbortSignal.timeout(1000) }); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error("A demo service did not become ready within 120 seconds.");
}
function shutdown(code = 0) {
  if (stopping) return; stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
    else child.kill("SIGTERM");
  }
  console.log("Demo API/Web stopped. Database data is preserved; use demo:stop-db when finished.");
  process.exitCode = code;
}
try {
  if (!["prepare", "start", "stop-db"].includes(mode)) throw new Error("Use demo:prepare, demo:local or demo:stop-db.");
  const file = resolve(root, "backend/.env");
  if (mode === "prepare" && !existsSync(file)) writeFileSync(file, readFileSync(resolve(root, "backend/.env.example"), "utf8"));
  let env = loadDemoEnv();
  assertDemoDatabase(env); // guard before changing any file, migration, seed or service
  if (mode === "stop-db") { await stopDemoDatabase(env); }
  else {
    if (env.NODE_ENV === "production") throw new Error("Use a dedicated development/staging local demo configuration.");
    if (mode === "prepare") {
      let content = readFileSync(file, "utf8");
      for (const key of ["SESSION_SECRET", "CHECKIN_SIGNING_SECRET", "PT_COMPLETION_SECRET"]) {
        if (env[key]?.length >= 32 && !/replace-with|fithub-local-dev|development-only/i.test(env[key])) continue;
        const assignment = `${key}=${randomBytes(32).toString("hex")}`;
        const pattern = new RegExp(`^${key}=.*$`, "m");
        content = pattern.test(content) ? content.replace(pattern, assignment) : content + "\n" + assignment + "\n";
      }
      writeFileSync(file, content); env = loadDemoEnv();
      console.log("PASS stable local signing secrets prepared in ignored backend/.env (values hidden).");
    }
    env = { ...env, PORT: "3000" };
    await ensureDemoDatabase(env);
    const backend = resolve(root, "backend"), web = resolve(root, "web-client");
    const vite = resolve(dirname(require.resolve("vite/package.json", { paths: [web] })), "bin/vite.js");
    const tsc = resolve(root, "node_modules/typescript/bin/tsc");
    const prisma = resolve(root, "node_modules/prisma/build/index.js");
    if (mode === "prepare") {
      run([prisma, "generate"], backend, env);
      run([prisma, "migrate", "deploy"], backend, env);
      run([tsc, "-p", "shared/tsconfig.json"], root, env);
      if (process.argv.includes("--seed")) run(["--import", "tsx", "prisma/seed.ts"], backend, env);
      run([tsc, "-p", "tsconfig.json"], backend, env);
      run([tsc, "-b"], web, env);
      run([vite, "build"], web, { ...env, VITE_API_BASE_URL: "http://127.0.0.1:3000" });
      console.log("PASS local demo prepared. Run npm run demo:local.");
    } else {
      if (!existsSync(resolve(backend, "dist/src/main.js")) || !existsSync(resolve(web, "dist/index.html"))) throw new Error("Run npm run demo:prepare first.");
      run([prisma, "migrate", "status"], backend, env);
      await free(3000); await free(5173);
      for (const [args, cwd] of [[["dist/src/main.js"], backend], [[vite, "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"], web]]) {
        const child = spawn(process.execPath, args, { cwd, env, windowsHide: true, stdio: "inherit" });
        children.push(child); child.on("error", () => shutdown(1)); child.on("exit", () => { if (!stopping) shutdown(1); });
      }
      process.on("SIGINT", () => shutdown()); process.on("SIGTERM", () => shutdown());
      await healthy("http://127.0.0.1:3000/api/health", children[0]);
      await healthy("http://127.0.0.1:5173/", children[1]);
      console.log("READY Web http://127.0.0.1:5173/#/login | API http://127.0.0.1:3000");
    }
  }
} catch (error) { console.error(error.message); if (children.length) shutdown(1); else process.exitCode = 1; }
