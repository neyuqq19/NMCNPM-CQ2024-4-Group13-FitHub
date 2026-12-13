import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { loadDemoEnv } from "./demo-config.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) || fallback;
const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const reportPath = `/api/reports/operations?from=${today.slice(0, 7)}-01&to=${today}`;
const report = { recordedAt: new Date().toISOString(), scope: "HTTP readiness; not handset/camera/AI/payment acceptance", checks: [] };
function endpoint(value) {
  const u = new URL(value);
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || u.search || u.hash || u.pathname !== "/")
    throw new Error("Use an HTTP(S) origin without credentials, path, query or hash.");
  return u.origin;
}
async function request(url, options = {}) {
  try {
    const response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(20000) });
    const body = await response.text();
    let json; try { json = JSON.parse(body); } catch {}
    return { status: response.status, headers: response.headers, body, json };
  } catch { return { status: 0 }; }
}
function check(id, pass, status) {
  const result = { id, result: pass ? "PASS" : "FAIL", httpStatus: status };
  report.checks.push(result); console.log(`${result.result} ${id} (HTTP ${status || "unavailable"})`);
}
try {
  const env = loadDemoEnv(option("env-file") ? resolve(option("env-file")) : undefined);
  const api = endpoint(option("api", "http://127.0.0.1:3000"));
  const web = endpoint(option("web", "http://127.0.0.1:5173"));
  report.api = api; report.web = web;
  const html = await request(web + "/");
  check("web HTML", html.status === 200 && /id=["']root["']/.test(html.body || ""), html.status);
  const assets = [...(html.body || "").matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/g)].map(m => new URL(m[1], web));
  const entry = assets.find(u => u.origin === web);
  if (entry) {
    const r = await request(entry.href);
    check("web entry asset", r.status === 200 && !/text\/html/.test(r.headers?.get("content-type") || ""), r.status);
    check("built Web API target", r.status === 200 && r.body.includes(api), r.status);
  }
  else check("web entry asset", false, 0);
  const health = await request(api + "/api/health");
  check("API database health", health.status === 200 && health.json?.status === "ok", health.status);
  const cors = await request(api + "/api/health", { method: "OPTIONS", headers: { Origin: web, "Access-Control-Request-Method": "GET" } });
  check("Web to API CORS", [200, 204].includes(cors.status) && cors.headers?.get("access-control-allow-origin") === web, cors.status);
  for (const path of ["/api/commissions", "/api/equipments", reportPath]) {
    const r = await request(api + path); check(`anonymous denied: ${path.split("?")[0]}`, r.status === 401, r.status);
  }
  if (args.includes("--authenticated")) {
    const local = ["127.0.0.1", "localhost", "[::1]"].includes(new URL(api).hostname);
    const allowLocalPassword = local || args.includes("--use-local-password");
    for (const role of ["ADMIN", "TRAINER"]) {
      const identifier = env[`DEMO_${role}_EMAIL`] || (role === "ADMIN" ? "admin@fithub.vn" : "trainer@fithub.vn");
      const password = env[`DEMO_${role}_PASSWORD`] || (allowLocalPassword ? env.SEED_PASSWORD : undefined);
      if (!password) { check(`${role} password supplied`, false, 0); continue; }
      let token;
      try {
        const login = await request(api + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identifier, password, platform: "WEB", deviceId: randomUUID(), requestId: randomUUID() }) });
        token = login.json?.accessToken;
        check(`${role} login`, login.status === 200 && login.json?.user?.role === role && !!token, login.status);
        if (!token) continue;
        const get = path => request(api + path, { headers: { Authorization: `Bearer ${token}` } });
        const me = await get("/api/auth/me");
        check(`${role} session identity`, me.status === 200 && me.json?.role === role, me.status);
        const paths = role === "ADMIN" ? ["/api/members?page=1&pageSize=1", "/api/equipments?page=1&pageSize=1", "/api/incidents?page=1&pageSize=1", "/api/commissions", reportPath] : ["/api/commissions/my"];
        for (const path of paths) { const r = await get(path); check(`${role} read: ${path.split("?")[0]}`, r.status === 200, r.status); }
        if (role === "TRAINER") {
          const r = await get(reportPath);
          check("TRAINER cannot read Admin report", r.status === 403, r.status);
        }
      } finally {
        if (token) {
          const r = await request(api + "/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
          check(`${role} logout`, r.status === 200, r.status);
        }
      }
    }
  }
  report.ready = report.checks.every(c => c.result === "PASS");
  console.log(report.ready ? "PASS requested HTTP readiness checks. AI, Sandbox payment, camera and device push still need separate acceptance." : "FAIL demo HTTP readiness checks.");
  if (!report.ready) process.exitCode = 1;
  if (option("report")) writeFileSync(resolve(option("report")), JSON.stringify(report, null, 2) + "\n");
} catch { console.error("FAIL smoke check could not run. Credentials and response bodies are redacted."); process.exitCode = 1; }
