// 4 ca UC15 (Thanh toán gói tập) — thiết kế mới đợt 1 PA5.
// Hóa đơn ở build 965648d có trạng thái ISSUED (enum InvoiceStatus chỉ có ISSUED/FAILED; file giao ghi "SIMULATED").
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BACKEND, call, clock, db, done, fixtureMember, login, mustLogin, record, short2, uuid, vnDay, FIX_PASSWORD } from "./lib.mjs";

await clock.reset();
const crypto = await import(pathToFileURL(join(BACKEND, "src/modules/payments/vnpay.crypto.ts")).href);
const SECRET = process.env.VNPAY_HASH_SECRET || crypto.DEV_VNPAY_SECRET;
const TMN = process.env.VNPAY_TMN_CODE || "FITHUBSIM";
const admin = await mustLogin("admin@fithub.vn");
const gym01 = await db.package.findUniqueOrThrow({ where: { code: "GYM01" } });
const price = Number(gym01.price);
const today = vnDay();
const pay = async (id) => (await call("GET", `/api/payments/${id}`, undefined, admin)).body;
const dbPay = async (id) => {
  const p = await db.payment.findUnique({ where: { id }, include: { invoice: true, membership: true } });
  return { code: p.code, status: p.status, method: p.method, amount: Number(p.amount), confirmedById: p.confirmedById, reference: p.transferReference ?? null,
    membership: p.membership.status, invoice: p.invoice && { code: p.invoice.code, status: p.invoice.status } };
};
async function order(tag, by = "member") {
  const f = await fixtureMember(tag);
  f.token = (await login(f.email, FIX_PASSWORD, "MOBILE")).token;
  const body = { requestId: uuid(), packageId: gym01.id, startsOn: today, expectedPrice: price };
  f.order = by === "member" ? await call("POST", "/api/memberships/register", body, f.token) : await call("POST", `/api/members/${f.memberId}/memberships`, body, admin);
  f.paymentId = f.order.body.id ?? f.order.body.payment?.id;
  return f;
}
const eventually = async (fn, ms = 5000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v || Date.now() > end) return v; await new Promise((r) => setTimeout(r, 200)); } };

// ---- 001 ----
const A = await order("uc15-a");
const before1 = await dbPay(A.paymentId);
const c1 = await call("POST", `/api/payments/${A.paymentId}/confirm`, { idempotencyKey: uuid(), amount: price, method: "BANK_TRANSFER", reference: "FT26120800123" }, admin);
const after1 = await dbPay(A.paymentId);
const inv1 = await call("GET", `/api/payments/${A.paymentId}/invoice`, undefined, admin);
const invCount = await db.invoice.count({ where: { paymentId: A.paymentId } });
record("TC-UC15-001", {
  actual: `Hội viên tạo đơn GYM01 → ${A.order.status}, khoản ${before1.code} ${before1.status}; Admin xác nhận chuyển khoản kèm mã FT26120800123 → ${c1.status}, method ${c1.body.method}, tham chiếu ${c1.body.transferReference}; DB: khoản ${after1.status}, gói ${after1.membership}, ${invCount} hóa đơn ${after1.invoice?.code} (${after1.invoice?.status}); GET /invoice → ${inv1.status} ${inv1.body.code ?? inv1.body.invoice?.code ?? ""}.`,
  checks: { "đơn PENDING": A.order.status === 201 && before1.status === "PENDING", "CONFIRMED BANK_TRANSFER": c1.status === 200 && after1.status === "CONFIRMED" && after1.method === "BANK_TRANSFER",
    "lưu tham chiếu": c1.body.transferReference === "FT26120800123", "gói ACTIVE": after1.membership === "ACTIVE", "đúng 1 hóa đơn INV-": invCount === 1 && /^INV-/.test(after1.invoice?.code ?? ""), "tra cứu được": inv1.status === 200 },
  data: { order: short2(A.order), before: before1, confirm: short2(c1), after: after1, invoice: short2(inv1) }, note: `Hội viên fixture ${A.code}, GYM01 ${price.toLocaleString("vi-VN")} ₫`,
});

// ---- 002 ----
const B = await order("uc15-b");
const u2 = await call("POST", `/api/payments/${B.paymentId}/vnpay-url`, {}, B.token);
const sim = await call("POST", `/api/payments/${B.paymentId}/vnpay-simulate`, { result: "SUCCESS" }, B.token);
const p2 = await eventually(async () => { const p = await pay(B.paymentId); return p.invoice?.status === "ISSUED" && p; }) || await pay(B.paymentId);
const amountQ = new URL(u2.body.paymentUrl).searchParams.get("vnp_Amount");
record("TC-UC15-002", {
  actual: `Tạo URL VNPay → ${u2.status} (mode ${u2.body.mode}, txnRef ${u2.body.txnRef}, vnp_Amount ${amountQ}); mô phỏng SUCCESS → ${sim.status}; khoản ${p2.status}, method ${p2.method}, confirmedBy ${JSON.stringify(p2.confirmedBy)}, gói ${p2.membership?.status}, hóa đơn ${p2.invoice?.code} (${p2.invoice?.status}).`,
  checks: { "URL 200": u2.status === 200 && amountQ === String(price * 100), "CONFIRMED VNPAY": p2.status === "CONFIRMED" && p2.method === "VNPAY", "không người thu": p2.confirmedBy === null,
    "gói ACTIVE": p2.membership?.status === "ACTIVE", "hóa đơn ISSUED": p2.invoice?.status === "ISSUED" },
  data: { vnpayUrl: short2(u2), simulate: short2(sim), payment: p2 }, note: `Hội viên fixture ${B.code}, GYM01`,
});

// ---- 003 ----
const C = await order("uc15-c");
const u3 = await call("POST", `/api/payments/${C.paymentId}/vnpay-url`, {}, C.token);
const badSim = await call("POST", `/api/payments/${C.paymentId}/vnpay-simulate`, { result: "BAD_SIGNATURE" }, C.token);
const ipn = (txnRef, amountVnd, tamper) => {
  const q = { vnp_TmnCode: TMN, vnp_Amount: String(amountVnd * 100), vnp_TxnRef: txnRef, vnp_BankCode: "NCB", vnp_TransactionNo: String(Date.now()).slice(-9),
    vnp_ResponseCode: "00", vnp_TransactionStatus: "00", vnp_PayDate: "20261208100000" };
  const signed = crypto.withSignature(q, SECRET);
  tamper?.(signed);
  return call("GET", `/api/webhooks/vnpay?${new URLSearchParams(signed)}`);
};
const badHash = await ipn(u3.body.txnRef, price, (q) => { q.vnp_SecureHash = (q.vnp_SecureHash[0] === "0" ? "1" : "0") + q.vnp_SecureHash.slice(1); });
const wrongAmt = await ipn(u3.body.txnRef, price - 1000);
const p3 = await dbPay(C.paymentId);
record("TC-UC15-003", {
  actual: `vnpay-simulate BAD_SIGNATURE → HTTP ${badSim.status}, kết quả IPN bên trong ${badSim.body.ipn?.httpStatus} ${badSim.body.ipn?.code} (RspCode ${badSim.body.ipn?.RspCode}), khoản trả về ${badSim.body.payment?.status}; callback /api/webhooks/vnpay bị sửa vnp_SecureHash → ${badHash.status} ${badHash.body.code}; callback ký đúng nhưng vnp_Amount lệch 1.000 ₫ → ${wrongAmt.status} ${wrongAmt.body.code}; DB: khoản ${p3.status}, gói ${p3.membership}.`,
  checks: { "BAD_SIGNATURE → IPN 400 INVALID_SIGNATURE": badSim.body.ipn?.httpStatus === 400 && badSim.body.ipn?.code === "INVALID_SIGNATURE" && badSim.body.payment?.status === "PENDING", "sửa hash 400": badHash.status === 400 && badHash.body.code === "INVALID_SIGNATURE",
    "lệch tiền 400": wrongAmt.status === 400 && wrongAmt.body.code === "AMOUNT_MISMATCH", "vẫn PENDING": p3.status === "PENDING" && p3.membership === "PENDING_PAYMENT" },
  data: { vnpayUrl: short2(u3), simulateBadSignature: short2(badSim), ipnTamperedHash: short2(badHash), ipnWrongAmount: short2(wrongAmt), db: p3 },
  note: `Hội viên fixture ${C.code}; IPN ký bằng khóa VNPay mô phỏng của môi trường dev`,
});

// ---- 004 ----
const D = await order("uc15-d");
await call("POST", `/api/payments/${D.paymentId}/vnpay-url`, {}, D.token);
const counter = await call("POST", `/api/payments/${D.paymentId}/confirm`, { idempotencyKey: uuid(), amount: price, method: "CASH" }, admin);
const E = await order("uc15-e");
const key = uuid();
const e1 = await call("POST", `/api/payments/${E.paymentId}/confirm`, { idempotencyKey: key, amount: price, method: "CASH" }, admin);
const e2 = await call("POST", `/api/payments/${E.paymentId}/confirm`, { idempotencyKey: key, amount: price, method: "CASH" }, admin);
const e3 = await call("POST", `/api/payments/${E.paymentId}/confirm`, { idempotencyKey: uuid(), amount: price, method: "CASH" }, admin);
const pD = await dbPay(D.paymentId), pE = await dbPay(E.paymentId);
const invE = await db.invoice.count({ where: { paymentId: E.paymentId } });
record("TC-UC15-004", {
  actual: `Khoản ${pD.code} đang có phiên VNPay còn hạn, thu tại quầy → ${counter.status} ${counter.body.code}, khoản vẫn ${pD.status}. Khoản ${pE.code}: xác nhận lần đầu → ${e1.status}; gửi lại cùng idempotencyKey → ${e2.status} (cùng hóa đơn ${e2.body.invoice?.code === e1.body.invoice?.code}); khác key → ${e3.status} ${e3.body.code}; ${invE} hóa đơn, khoản ${pE.status}.`,
  checks: { "ONLINE_PAYMENT_IN_PROGRESS": counter.status === 409 && counter.body.code === "ONLINE_PAYMENT_IN_PROGRESS" && pD.status === "PENDING",
    "cùng key trả kết quả gốc": e1.status === 200 && e2.status === 200 && e2.body.invoice?.code === e1.body.invoice?.code,
    "khác key 409": e3.status === 409 && e3.body.code === "PAYMENT_ALREADY_PROCESSED", "1 hóa đơn": invE === 1 },
  data: { counterDuringVnpay: short2(counter), first: short2(e1), sameKey: short2(e2), otherKey: short2(e3), db: { D: pD, E: pE } },
  note: `Hội viên fixture ${D.code}, ${E.code}`,
});

await done();
