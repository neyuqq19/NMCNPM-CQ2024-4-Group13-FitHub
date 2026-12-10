// Chạy lại 7 ca UC03 (Check-in QR) trên build PA5.
import { sameJson, call, clock, db, done, fixtureMember, fixtureMembership, login, mustLogin, record, short2, uuid, vnDay, vnTime, FIX_PASSWORD } from "./lib.mjs";

const day = vnDay();
const T0 = vnTime(day, "10:00");
const at = (ms) => new Date(Date.parse(T0) + ms).toISOString();
await clock.freeze(T0);

const admin = await mustLogin("admin@fithub.vn");
const scanner = await call("POST", "/api/check-ins/scanners", { deviceId: uuid(), label: "Quầy QA PA5 UC03" }, admin);
const scannerId = scanner.body.id;
const count = (memberId) => db.checkInRecord.count({ where: { memberId } });
async function member(tag, pkg = "GYM03") {
  const f = await fixtureMember(tag);
  if (pkg) f.membership = await fixtureMembership(f.memberId, pkg, { startsOn: vnDay(new Date(Date.parse(T0)), -1) });
  f.token = (await login(f.email, FIX_PASSWORD, "MOBILE")).token;
  return f;
}
const issue = (t) => call("POST", "/api/check-ins/qr", undefined, t);
const scan = (payload, requestId = uuid()) => call("POST", "/api/check-ins/scan", { scannerId, requestId, payload }, admin);

// ---- 001 ----
const A = await member("uc03-a");
const a0 = await count(A.memberId);
const qa = await issue(A.token);
const reqId = uuid();
const s1 = await scan(qa.body.payload, reqId);
const st1 = await call("GET", `/api/check-ins/qr/${qa.body.id}/status`, undefined, A.token);
const rec = await db.checkInRecord.findMany({ where: { memberId: A.memberId } });
const a1 = rec.length;
record("TC-UC03-001", {
  actual: `Cấp QR 200 (hạn ${qa.body.expiresAt}); quét → HTTP ${s1.status}, accepted=${s1.body.accepted}, hội viên ${s1.body.member?.memberCode ?? s1.body.member?.id}; trạng thái QR phía mobile có kết quả requestId trùng (${st1.body?.result?.requestId === reqId}); CheckInRecord ${a0} → ${a1}, đúng hội viên/gói (${rec[0]?.membershipId === A.membership.id}).`,
  checks: { "QR 200": qa.status === 200, "scan accepted": s1.body.accepted === true, "mobile thấy kết quả": st1.body?.result?.requestId === reqId,
    "tăng đúng 1 lượt": a0 === 0 && a1 === 1, "đúng gói": rec[0]?.membershipId === A.membership.id },
  data: { fixture: { member: A.code, membership: A.membership.code, package: "GYM03" }, apiClock: await clock.get(),
    scanner: short2(scanner), issue: short2(qa), scan: short2(s1), mobileStatus: short2(st1), checkInRecords: rec },
  note: `${A.code}, gói GYM03 ACTIVE (fixture), đồng hồ API ${T0}`,
});

// ---- 005 (gửi lại sau 5 giây) ----
await clock.freeze(at(5000));
const s5 = await scan(qa.body.payload, reqId);
const same = sameJson(s5.body, s1.body);
const a5 = await count(A.memberId);
record("TC-UC03-005", {
  actual: `Gửi lại sau 5 giây (đồng hồ API ${at(5000)}): HTTP ${s5.status}, nội dung giống hệt lần đầu (so sánh deepStrictEqual, bỏ qua thứ tự khóa) = ${same} (accepted=${s5.body.accepted}); CheckInRecord vẫn ${a5}.`,
  checks: { "HTTP 200": s5.status === 200, "phản hồi giống lần đầu": same, "vẫn 1 lượt": a5 === 1 },
  data: { first: short2(s1), replay: short2(s5), apiClock: await clock.get(), count: a5 },
  note: `${A.code}, yêu cầu quét gốc của 001`,
});

// ---- 004 (thời gian chờ 10 phút) ----
await clock.freeze(at(30000));
const c30 = await issue(A.token);
await clock.freeze(at(599999));
const c599 = await issue(A.token);
await clock.freeze(at(600000));
const c600 = await issue(A.token);
const a4 = await count(A.memberId);
record("TC-UC03-004", {
  actual: `+30s: ${c30.status} ${c30.body.code} retryAt ${c30.body.retryAt}; +9:59,999: ${c599.status} ${c599.body.code} retryAt ${c599.body.retryAt}; +10 phút: ${c600.status} cấp QR mới; CheckInRecord vẫn ${a4}.`,
  checks: { "+30s cooldown": c30.body.code === "CHECKIN_COOLDOWN", "+9:59.999 cooldown": c599.body.code === "CHECKIN_COOLDOWN",
    "cùng retryAt": !!c30.body.retryAt && c30.body.retryAt === c599.body.retryAt, "+10 phút cấp QR": c600.status === 200, "vẫn 1 lượt": a4 === 1 },
  data: { plus30s: short2(c30), plus599999ms: short2(c599), plus600000ms: short2(c600), count: a4 },
  note: `${A.code} sau lượt của 001`,
});

// ---- 002 (QR hết hạn) ----
await clock.freeze(T0);
const B = await member("uc03-b");
const qb = await issue(B.token);
const expiredAt = new Date(Date.parse(qb.body.expiresAt) + 1000).toISOString();
await clock.freeze(expiredAt);
const s2 = await scan(qb.body.payload);
const st2 = await call("GET", `/api/check-ins/qr/${qb.body.id}/status`, undefined, B.token);
const b2 = await count(B.memberId);
record("TC-UC03-002", {
  actual: `QR hết hạn ${qb.body.expiresAt}; quét sau 1 giây: HTTP ${s2.status} ${s2.body.code}, accepted=${s2.body.accepted}; trạng thái QR phía mobile result=${JSON.stringify(st2.body?.result ?? null)}; CheckInRecord 0 → ${b2}.`,
  checks: { "QR_EXPIRED": s2.body.code === "QR_EXPIRED", "không accepted": s2.body.accepted !== true, "mobile không thành công": !st2.body?.result?.accepted, "0 lượt": b2 === 0 },
  data: { issue: short2(qb), scan: short2(s2), mobileStatus: short2(st2), apiClock: await clock.get(), count: b2 },
  note: `${B.code}, gói GYM03 ACTIVE (fixture)`,
});

// ---- 003 (chưa có gói) ----
await clock.freeze(T0);
const C = await member("uc03-c", null);
const qc = await issue(C.token);
const c3 = await count(C.memberId);
record("TC-UC03-003", {
  actual: `API cấp QR → ${qc.status} ${qc.body.code} ("${qc.body.message}"), có payload = ${!!qc.body.payload}; CheckInRecord ${c3}.`,
  checks: { "409 NO_MEMBERSHIP": qc.status === 409 && qc.body.code === "NO_MEMBERSHIP", "không payload": !qc.body.payload, "0 lượt": c3 === 0 },
  data: { issue: short2(qc), count: c3 }, note: `${C.code}, 0 gói`,
});

// ---- 006 (QR giả) ----
const D = await member("uc03-d");
const qd = await issue(D.token);
const p = qd.body.payload;
const forged = p.slice(0, -1) + (p.endsWith("a") ? "b" : "a");
const s6 = await scan(forged);
const st6 = await call("GET", `/api/check-ins/qr/${qd.body.id}/status`, undefined, D.token);
const d6 = await count(D.memberId);
record("TC-UC03-006", {
  actual: `Quét QR sai chữ ký → HTTP ${s6.status} ${s6.body.code}, accepted=${s6.body.accepted}; trạng thái QR thật result=${JSON.stringify(st6.body?.result ?? null)}; CheckInRecord ${d6}.`,
  checks: { "QR_INVALID": s6.body.code === "QR_INVALID", "không accepted": s6.body.accepted !== true, "QR thật chưa có kết quả": !st6.body?.result, "0 lượt": d6 === 0 },
  data: { issueReal: short2(qd), scanForged: short2(s6), realQrStatus: short2(st6), count: d6 },
  note: `${D.code}, QR thật đang chờ + QR sửa 1 ký tự chữ ký`,
});

// ---- 007 (phiên bị thu hồi) ----
await clock.freeze(T0);
const E = await member("uc03-e");
const qe = await issue(E.token);
await clock.freeze(at(2000));
const sess = await db.session.findFirst({ where: { userId: E.userId, revokedAt: null }, orderBy: { createdAt: "desc" } });
await db.session.update({ where: { id: sess.id }, data: { revokedAt: new Date(at(2000)) } });
await clock.freeze(at(3000));
const s7 = await scan(qe.body.payload);
const m7 = await db.membership.findUnique({ where: { id: E.membership.id } });
const e7 = await count(E.memberId);
record("TC-UC03-007", {
  actual: `Thu hồi phiên ở +2s, quét ở +3s (QR hạn ${qe.body.expiresAt}): HTTP ${s7.status} ${s7.body.code}; gói vẫn ${m7.status}; CheckInRecord ${e7}.`,
  checks: { "MEMBER_SESSION_INVALID": s7.body.code === "MEMBER_SESSION_INVALID", "QR còn hạn lúc quét": Date.parse(qe.body.expiresAt) > Date.parse(at(3000)),
    "gói ACTIVE": m7.status === "ACTIVE", "0 lượt": e7 === 0 },
  tool: "Script API + fixture thu hồi phiên (DB)",
  data: { issue: short2(qe), revokedSession: { id: sess.id, revokedAt: at(2000) }, scan: short2(s7), membership: { status: m7.status }, count: e7 },
  note: `${E.code}, gói GYM03 ACTIVE (fixture)`,
});

await done();
