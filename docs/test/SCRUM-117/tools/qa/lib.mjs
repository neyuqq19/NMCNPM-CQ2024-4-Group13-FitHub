// Thư viện chung cho script chạy ca kiểm thử PA5 (SCRUM-117). Chỉ chạy trên DB local fithub_test.
// Chạy từ thư mục src/backend:  npx tsx D:/Project/PA5-Kiem-thu/tools/qa/<uc>.mjs
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";

export const BACKEND = process.cwd();
export const ROOT = "D:/Project/PA5-Kiem-thu";
export const SHA = process.env.QA_SHA || "965648d";
export const EVID = `${ROOT}/evidence/${SHA}`;
export const API = process.env.API_URL || "http://127.0.0.1:3000";
export const CLOCK = "http://127.0.0.1:3999/clock";
export const PASSWORD = process.env.QA_PASSWORD; // mật khẩu demo của seed, không ghi ra file
export const FIX_PASSWORD = process.env.QA_FIXTURE_PASSWORD; // mật khẩu fixture riêng qa-pa5-*, không ghi ra file
if (!PASSWORD) throw new Error("Cần biến môi trường QA_PASSWORD");

const require = createRequire(join(BACKEND, "package.json"));
require("dotenv").config({ path: join(BACKEND, ".env"), quiet: true });
for (const v of [process.env.DATABASE_URL, process.env.DIRECT_URL]) {
  const u = new URL(v);
  if (!["127.0.0.1", "localhost"].includes(u.hostname) || u.pathname !== "/fithub_test")
    throw new Error("Chỉ chạy trên DB local fithub_test");
}
const { PrismaClient } = require("@prisma/client");
export const db = new PrismaClient();
const pw = await import(pathToFileURL(join(BACKEND, "src/modules/auth/password.ts")).href);
export const hashPassword = pw.hashPassword;
export const uuid = randomUUID;
export const short = () => randomUUID().slice(0, 6);

export const mask = (v) => JSON.parse(JSON.stringify(v ?? null, (k, x) =>
  /token|password|secret|apikey|payload$/i.test(k) && typeof x === "string" ? "***" : x));

// ---------- HTTP ----------
export async function call(method, path, body, token, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json, req: { method, path, body: body ?? null } };
}
export const short2 = (r) => ({ request: mask(r.req), status: r.status, body: mask(r.body) });

// ---------- Đồng hồ API ----------
async function clockCall(body) {
  const r = await fetch(CLOCK, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined });
  return r.json();
}
export const clock = {
  get: () => clockCall(),
  freeze: (iso) => clockCall({ now: iso }),
  shift: (iso) => clockCall({ now: iso, frozen: false }),
  reset: () => clockCall({ reset: true }),
};
// Ngày theo giờ VN (UTC+7)
export const vnDay = (d = new Date(), plusDays = 0) =>
  new Date(d.getTime() + 7 * 3600e3 + plusDays * 86400e3).toISOString().slice(0, 10);
export const vnTime = (day, hhmm) => new Date(`${day}T${hhmm}:00+07:00`).toISOString();

// ---------- Đăng nhập ----------
export async function login(identifier, password = PASSWORD, platform = "WEB", deviceId = randomUUID()) {
  const r = await call("POST", "/api/auth/login", { identifier, password, platform, deviceId, requestId: randomUUID() });
  const token = r.body?.accessToken || r.body?.token || r.body?.session?.accessToken;
  return { ...r, token, deviceId };
}
export async function mustLogin(identifier, password = PASSWORD, platform = "WEB") {
  const r = await login(identifier, password, platform);
  if (!r.token) throw new Error(`Đăng nhập ${identifier} thất bại: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  return r.token;
}

// ---------- Fixture (DB trực tiếp, tiền tố qa-pa5-) ----------
export async function fixtureMember(tag, { status = "ACTIVE", password = FIX_PASSWORD, role = "MEMBER", phone } = {}) {
  const s = short();
  const email = `qa-pa5-${tag}-${s}@example.com`;
  const user = await db.user.create({ data: {
    email, phone: phone ?? null, displayName: `QA PA5 ${tag.toUpperCase()} ${s}`,
    passwordHash: password ? await hashPassword(password) : null, role, status,
    verifiedAt: status === "ACTIVE" ? new Date() : null } });
  let member = null;
  if (role === "MEMBER")
    member = await db.memberProfile.create({ data: { userId: user.id, memberCode: `QA-PA5-${tag.toUpperCase()}-${s}` } });
  return { email, password, user, member, memberId: member?.id, userId: user.id, code: member?.memberCode };
}
export async function fixtureMembership(memberId, pkgCode, { status = "ACTIVE", startsOn, days, paid = true, ptRemaining } = {}) {
  const pack = await db.package.findUniqueOrThrow({ where: { code: pkgCode } });
  const admin = await db.user.findUniqueOrThrow({ where: { email: "admin@fithub.vn" } });
  const start = new Date((startsOn ?? vnDay()) + "T00:00:00Z");
  const end = new Date(start.getTime() + (days ?? pack.durationMonths * 30) * 86400e3);
  return db.$transaction(async (tx) => {
    const m = await tx.membership.create({ data: {
      code: `QA-${randomUUID()}`, requestId: randomUUID(), memberId, packageId: pack.id,
      packageNameSnapshot: pack.name, priceSnapshot: pack.price, durationMonthsSnapshot: pack.durationMonths,
      accessWindowSnapshot: pack.accessWindow, grantsGymAccessSnapshot: pack.grantsGymAccess,
      ptSessionsSnapshot: pack.ptSessionsIncluded, ptSessionsRemaining: ptRemaining ?? pack.ptSessionsIncluded,
      status, startsOn: start, endsBefore: end } });
    if (paid) await tx.payment.create({ data: { code: `QA-${randomUUID()}`, idempotencyKey: randomUUID(), membershipId: m.id,
      amount: pack.price, status: "CONFIRMED", confirmedById: admin.id, confirmedAt: new Date() } });
    return m;
  });
}

// ---------- Ghi kết quả + evidence ----------
const RESULTS = `${ROOT}/results/${SHA}.json`;
export function saveEvidence(uc, tc, data, name = "api-db.json") {
  const dir = `${EVID}/${uc}/${tc}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${name}`, JSON.stringify(mask(data), null, 2));
  return `evidence/${SHA}/${uc}/${tc}/${name}`;
}
export function record(tc, { actual, checks, tool = "Script API (Node fetch) + Prisma", data, note = "", evidence, files = [] }) {
  const pass = Object.values(checks).every(Boolean);
  const uc = tc.slice(3, 7);
  const ev = saveEvidence(uc, tc, { case: tc, build: SHA, runAt: new Date().toISOString(), checks, data });
  mkdirSync(dirname(RESULTS), { recursive: true });
  const all = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : {};
  all[tc] = { actual, status: pass ? "Passed" : "Failed", testedAt: new Date().toISOString(), tool, data: note,
    evidence: evidence ?? ev, files, failedChecks: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k) };
  writeFileSync(RESULTS, JSON.stringify(all, null, 2));
  console.log(`${pass ? "PASS" : "FAIL"} ${tc} — ${actual}`);
  if (!pass) console.log("   ✗", all[tc].failedChecks.join(" | "));
  return pass;
}
export async function done() { await clock.reset().catch(() => {}); await db.$disconnect(); }
// So sánh nội dung JSON không phụ thuộc thứ tự khóa (tương đương assert.deepStrictEqual)
import { isDeepStrictEqual } from "node:util";
export const sameJson = (a, b) => isDeepStrictEqual(a, b);
