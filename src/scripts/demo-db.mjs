import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, unlinkSync } from "node:fs";
import { resolve, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { root, isLocalDatabase } from "./demo-config.mjs";

const require = createRequire(import.meta.url);
const { Client } = createRequire(require.resolve("embedded-postgres"))("pg");
const dataDir = resolve(root, ".local/postgres");
export function sameDirectory(a, b) {
  try { const x = statSync(a), y = statSync(b); return x.dev === y.dev && x.ino === y.ino; } catch { return false; }
}
export function assertDemoDatabase(env) {
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    if (!isLocalDatabase(env[key])) throw new Error("Local demo commands require local fithub/fithub_test URLs; no remote database is changed.");
    const u = new URL(env[key]);
    const port = Number(u.port || "5432");
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Local demo database port must be between 1024 and 65535.");
  }
  const a = new URL(env.DATABASE_URL), b = new URL(env.DIRECT_URL);
  if (a.pathname !== b.pathname || (a.port || "5432") !== (b.port || "5432") || a.username !== b.username || a.password !== b.password)
    throw new Error("Runtime and migration URLs must select the same local demo database/account.");
}
async function connect(env) {
  const u = new URL(env.DATABASE_URL);
  const client = new Client({ host: "127.0.0.1", port: Number(u.port || "5432"), database: "postgres",
    user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), connectionTimeoutMillis: 3000 });
  await client.connect();
  return client;
}
async function windowsPaths() {
  const binaries = await import("@embedded-postgres/windows-x64");
  let asciiRoot = root;
  if (/[^\x00-\x7f]/.test(root)) {
    mkdirSync(resolve(root, ".local"), { recursive: true });
    const record = resolve(root, ".local/demo-drive.json");
    let drive;
    try { const saved = JSON.parse(readFileSync(record, "utf8")); if (/^[R-Z]:$/.test(saved.drive) && sameDirectory(saved.drive + "/", root)) drive = saved.drive; } catch {}
    if (!drive) {
      for (const letter of "RSTUVWXYZ") {
        if (existsSync(`${letter}:/`)) continue;
        const r = spawnSync("subst", [`${letter}:`, root], { windowsHide: true, stdio: "ignore" });
        if (r.status === 0 && sameDirectory(`${letter}:/`, root)) { drive = `${letter}:`; break; }
      }
      if (!drive) throw new Error("Cannot create an ASCII drive alias. Free an unused drive R:–Z: and retry.");
      writeFileSync(record, JSON.stringify({ drive, purpose: "FitHub local PostgreSQL ASCII path" }) + "\n");
    }
    asciiRoot = drive + "/";
  }
  const binary = name => {
    const rel = relative(root, binaries[name]);
    if (rel.startsWith("..")) throw new Error("Embedded PostgreSQL binaries must be installed in this workspace.");
    return resolve(asciiRoot, rel);
  };
  return { dir: resolve(asciiRoot, ".local/postgres"), pg_ctl: binary("pg_ctl"), initdb: binary("initdb") };
}
function native(file, args) {
  const r = spawnSync(file, args, { windowsHide: true, stdio: "ignore", timeout: 150000 });
  if (r.status !== 0) throw new Error("Local PostgreSQL command failed. Check src/.local/postgres/demo.log; no data was removed.");
}
export async function ensureDemoDatabase(env) {
  assertDemoDatabase(env);
  let client;
  try { client = await connect(env); }
  catch {
    if (process.platform !== "win32") throw new Error("Start npm run db:local first on this platform, then retry demo:prepare/demo:local.");
    const paths = await windowsPaths();
    mkdirSync(dataDir, { recursive: true });
    if (!existsSync(resolve(dataDir, "PG_VERSION"))) {
      const u = new URL(env.DATABASE_URL), passfile = resolve(root, ".local/demo-init-password");
      writeFileSync(passfile, decodeURIComponent(u.password) + "\n", { mode: 0o600 });
      try { native(paths.initdb, ["-D", paths.dir, "-U", decodeURIComponent(u.username), "--pwfile", resolve(paths.dir, "../demo-init-password"), "--auth=scram-sha-256", "--encoding=UTF8", "--locale=C"]); }
      finally { unlinkSync(passfile); }
    }
    native(paths.pg_ctl, ["start", "-D", paths.dir, "-l", resolve(paths.dir, "demo.log"), "-o", `-p ${new URL(env.DATABASE_URL).port || "5432"} -h 127.0.0.1 -c timezone=Asia/Ho_Chi_Minh`, "-w", "-t", "120"]);
    try { client = await connect(env); } catch { throw new Error("Local PostgreSQL started but the configured demo account cannot connect."); }
  }
  try {
    const { rows } = await client.query("SHOW data_directory");
    if (!sameDirectory(rows[0].data_directory, dataDir)) throw new Error("The configured port belongs to another PostgreSQL cluster; it will not be modified.");
    for (const name of ["fithub", "fithub_test"]) {
      const found = await client.query("SELECT 1 FROM pg_database WHERE datname=$1", [name]);
      if (!found.rowCount) await client.query(`CREATE DATABASE "${name}"`); // fixed allowlist above
    }
  } finally { await client.end(); }
  console.log(`PASS local PostgreSQL: workspace cluster ready on loopback port ${new URL(env.DATABASE_URL).port || "5432"}.`);
}
export async function stopDemoDatabase(env) {
  assertDemoDatabase(env);
  if (process.platform !== "win32") throw new Error("Stop the db:local terminal on this platform.");
  const client = await connect(env);
  try {
    const { rows } = await client.query("SHOW data_directory");
    if (!sameDirectory(rows[0].data_directory, dataDir)) throw new Error("Refusing to stop another PostgreSQL cluster.");
  } finally { await client.end(); }
  const paths = await windowsPaths();
  native(paths.pg_ctl, ["stop", "-D", paths.dir, "-m", "fast", "-w", "-t", "60"]);
  console.log("PASS workspace PostgreSQL stopped; data and ASCII alias are preserved for restart.");
}
