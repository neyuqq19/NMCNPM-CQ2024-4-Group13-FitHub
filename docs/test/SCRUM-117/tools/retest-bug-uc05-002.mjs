// Retest BUG-UC05-002 + 2 ca thiếu trường /api/auth/login (SCRUM-117, Việc 2).
// Chạy: node tools/retest-bug-uc05-002.mjs <đường dẫn src/backend> <commit-sha> <nhãn chế độ API> <file json đầu ra>
// Token, mật khẩu bị che "***" trước khi ghi ra file.
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const [backendDir, sha, apiMode, outFile] = process.argv.slice(2);
const API = process.env.API_URL || "http://127.0.0.1:3000";
const PASSWORD = process.env.QA_PASSWORD; // mật khẩu demo dùng chung từ seed, không ghi ra file
if (!PASSWORD) throw new Error("Cần biến môi trường QA_PASSWORD");
const require = createRequire(join(backendDir, "package.json"));
require("dotenv").config({ path: join(backendDir, ".env") });
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();

const mask = (v) => JSON.parse(JSON.stringify(v, (k, x) =>
  /token|password|secret/i.test(k) && typeof x === "string" ? "***" : x));

async function call(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const sentAt = new Date().toISOString();
  const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { request: { method, path, body: mask(body ?? null), sentAt }, status: res.status, body: mask(json) };
}

const dbPayment = async (id) => {
  const p = await db.payment.findUnique({ where: { id }, include: { invoice: true } });
  return p && { code: p.code ?? null, status: p.status, amount: p.amount, method: p.method ?? null,
    confirmedAt: p.confirmedAt ?? null, invoice: p.invoice ? p.invoice.code ?? p.invoice.id : null };
};

const out = { bug: "BUG-UC05-002", build: sha, apiMode, api: API, db: process.env.DATABASE_URL?.replace(/\/\/[^@]+@/, "//***@"),
  runAt: new Date().toISOString(), steps: {} };

// 1) Đăng nhập Admin (đủ trường)
const res = await fetch(API + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ identifier: "admin@fithub.vn", password: PASSWORD, platform: "WEB", deviceId: randomUUID(), requestId: randomUUID() }) });
const raw = await res.json();
out.steps.adminLogin = { status: res.status, role: raw.user?.role ?? null };
const adminToken = raw.accessToken || raw.token || raw.session?.accessToken || raw.data?.accessToken;
if (!adminToken) throw new Error("Không lấy được token Admin: " + JSON.stringify(mask(raw)).slice(0, 300));

// 2) Tạo 1 khoản thu PENDING: Admin đăng ký gói rẻ nhất cho HV001 (minhanh@example.com — hội viên chưa có gói,
//    tài khoản file giao chỉ định cho ca thu tiền). Cuối script hủy khoản thu để trả HV001 về trạng thái cũ.
const hv001 = await db.user.findFirst({ where: { email: "minhanh@example.com" }, include: { memberProfile: true } });
const memberId = hv001?.memberProfile?.id;
if (!memberId) throw new Error("Không tìm thấy hồ sơ HV001");
const mem = { status: "seed", body: { code: hv001.memberProfile.code ?? "HV001" } };
const pkg = await db.package.findFirst({ where: { isActive: true }, orderBy: { price: "asc" } })
  ?? await db.package.findFirst({ orderBy: { price: "asc" } });
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const reg = await call("POST", `/api/members/${memberId}/memberships`,
  { requestId: randomUUID(), packageId: pkg.id, startsOn: today, expectedPrice: Number(pkg.price) }, adminToken);
out.steps.fixture = { note: "Dữ liệu trên fithub_test: Admin đăng ký gói cho HV001 (minhanh@example.com) qua API để có 1 khoản thu PENDING; cuối đợt hủy khoản thu này.",
  member: { status: mem.status, id: memberId, code: mem.body?.code ?? mem.body?.memberCode ?? null },
  package: { code: pkg.code, name: pkg.name, price: Number(pkg.price) }, register: { status: reg.status, body: reg.body } };
const pending = await db.payment.findFirst({ where: { status: "PENDING", membership: { memberId } } })
  ?? await db.payment.findFirst({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" } });
if (!pending) throw new Error("Không tạo được khoản thu PENDING: " + JSON.stringify(reg).slice(0, 400));
const before = await dbPayment(pending.id);
const invoicesBefore = await db.invoice.count();

// 3) Gửi lại đúng request lỗi cũ
const confirm = await call("POST", `/api/payments/${pending.id}/confirm`, { method: "CASH" }, adminToken);
const after = await dbPayment(pending.id);
const invoicesAfter = await db.invoice.count();
const fe = confirm.body?.fieldErrors ?? null;
out.steps.confirmMissingFields = {
  paymentId: pending.id, dbBefore: before, response: confirm, dbAfter: after,
  invoiceCount: { before: invoicesBefore, after: invoicesAfter },
  checks: {
    "HTTP 400": confirm.status === 400,
    "code = VALIDATION_ERROR": confirm.body?.code === "VALIDATION_ERROR",
    "fieldErrors.idempotencyKey": !!(fe && fe.idempotencyKey),
    "fieldErrors.amount": !!(fe && fe.amount),
    "Payment vẫn PENDING": after?.status === "PENDING",
    "Không sinh Invoice": invoicesAfter === invoicesBefore && !after?.invoice,
  },
};

// 4) Đăng nhập thiếu platform/deviceId/requestId
const l1 = await call("POST", "/api/auth/login", { identifier: "admin@fithub.vn", password: PASSWORD });
out.steps.loginMissingFields = { response: l1, checks: {
  "HTTP 400": l1.status === 400, "code = VALIDATION_ERROR": l1.body?.code === "VALIDATION_ERROR" } };

// 5) Đăng nhập deviceId sai định dạng
const l2 = await call("POST", "/api/auth/login",
  { identifier: "admin@fithub.vn", password: PASSWORD, platform: "WEB", deviceId: "not-a-uuid", requestId: randomUUID() });
out.steps.loginInvalidDeviceId = { response: l2, checks: {
  "HTTP 400": l2.status === 400, "code = VALIDATION_ERROR": l2.body?.code === "VALIDATION_ERROR",
  "Không cấp token": !(l2.body && (l2.body.accessToken || l2.body.token)) } };

const all = Object.values(out.steps).flatMap((s) => Object.values(s.checks ?? {}));
// 6) Dọn dữ liệu: đăng nhập Admin lại (phiên cũ có thể đã bị thay ở bước 5) và hủy khoản thu PENDING của HV001
const relog = await fetch(API + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ identifier: "admin@fithub.vn", password: PASSWORD, platform: "WEB", deviceId: randomUUID(), requestId: randomUUID() }) }).then((r) => r.json());
const cancel = await call("POST", `/api/payments/${pending.id}/cancel`, undefined, relog.accessToken || relog.token);
out.cleanup = { cancelPayment: { status: cancel.status, code: cancel.body?.code ?? null }, paymentAfterCleanup: await dbPayment(pending.id) };
out.verdict = all.every(Boolean) ? "PASS — lỗi đã được sửa" : "FAIL — lỗi chưa được sửa hết";
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ verdict: out.verdict,
  confirm: [confirm.status, confirm.body?.code, Object.keys(fe ?? {})], checks: out.steps.confirmMissingFields.checks,
  login1: [l1.status, l1.body?.code], login2: [l2.status, l2.body?.code] }, null, 1));
await db.$disconnect();
