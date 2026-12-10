// Chạy lại 8 ca UC05 (Quản lý gói tập của hội viên) trên build PA5.
import { call, clock, db, done, fixtureMember, fixtureMembership, login, mustLogin, record, short2, uuid, vnDay, vnTime, FIX_PASSWORD } from "./lib.mjs";

const day = vnDay();
const T0 = vnTime(day, "10:00");
const plusDays = (n, hhmm = "10:00") => vnTime(vnDay(new Date(Date.parse(T0)), n), hhmm);
await clock.freeze(T0);
let admin = await mustLogin("admin@fithub.vn");
const pkg = async (code) => db.package.findUniqueOrThrow({ where: { code } });
const dstr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
const mobileToken = async (f) => (await login(f.email, FIX_PASSWORD, "MOBILE")).token;
const state = async (membershipId) => {
  const m = await db.membership.findUnique({ where: { id: membershipId }, include: { freezePeriods: { orderBy: { createdAt: "asc" } }, payment: { include: { invoice: true } } } });
  return { code: m.code, status: m.status, startsOn: dstr(m.startsOn), endsBefore: dstr(m.endsBefore),
    payment: m.payment && { code: m.payment.code, status: m.payment.status, amount: Number(m.payment.amount), method: m.payment.method, confirmedById: m.payment.confirmedById, confirmedAt: m.payment.confirmedAt, invoice: m.payment.invoice && { code: m.payment.invoice.code, status: m.payment.invoice.status } },
    freezes: m.freezePeriods.map((f) => ({ startsOn: dstr(f.startsOn), endsBefore: dstr(f.endsBefore), days: f.days, status: f.status, endedAt: f.endedAt })) };
};
const audits = async (entityId) => (await db.auditLog.findMany({ where: { entityId }, orderBy: { createdAt: "asc" } })).map((a) => a.action);

// ---- 001 ----
const M1 = await fixtureMember("uc05-m1");
const gym03 = await pkg("GYM03");
const opt1 = await call("GET", `/api/members/${M1.memberId}/purchase-options`, undefined, admin);
const reg1 = await call("POST", `/api/members/${M1.memberId}/memberships`, { requestId: uuid(), packageId: gym03.id, startsOn: day, expectedPrice: Number(gym03.price) }, admin);
const ms1 = await db.membership.findMany({ where: { memberId: M1.memberId }, include: { payment: true } });
const t1 = await mobileToken(M1);
const qr1 = await call("POST", "/api/check-ins/qr", undefined, t1);
const s1 = ms1[0] && await state(ms1[0].id);
record("TC-UC05-001", {
  actual: `Đăng ký GYM03 từ ${day} → ${reg1.status}; giá ${Number(gym03.price).toLocaleString("vi-VN")} ₫, thời hạn ${s1?.startsOn} – trước ${s1?.endsBefore}; DB: ${ms1.length} đăng ký ${s1?.status}, khoản ${s1?.payment?.status} ${s1?.payment?.amount?.toLocaleString("vi-VN")} ₫. Chưa có quyền: cấp QR check-in → ${qr1.status} ${qr1.body.code}.`,
  checks: { "201": reg1.status === 201, "1 đăng ký PENDING_PAYMENT": ms1.length === 1 && s1.status === "PENDING_PAYMENT",
    "1 khoản PENDING đúng giá": s1?.payment?.status === "PENDING" && s1.payment.amount === Number(gym03.price),
    "chưa có quyền": qr1.body.code === "PAYMENT_PENDING" },
  data: { purchaseOptions: short2(opt1), register: short2(reg1), db: s1, qr: short2(qr1) },
  note: `${M1.code} (chưa có gói), GYM03, bắt đầu ${day}`,
});

// ---- 002 ----
const payId = reg1.body.id ?? ms1[0].payment.id;
const key = uuid();
const conf = await call("POST", `/api/payments/${payId}/confirm`, { idempotencyKey: key, amount: Number(gym03.price), method: "CASH" }, admin);
const s2 = await state(ms1[0].id);
const again = await call("POST", `/api/payments/${payId}/confirm`, { idempotencyKey: key, amount: Number(gym03.price), method: "CASH" }, admin);
const other = await call("POST", `/api/payments/${payId}/confirm`, { idempotencyKey: uuid(), amount: Number(gym03.price), method: "CASH" }, admin);
const counts = { memberships: await db.membership.count({ where: { memberId: M1.memberId } }),
  payments: await db.payment.count({ where: { membership: { memberId: M1.memberId } } }),
  invoices: await db.invoice.count({ where: { payment: { membership: { memberId: M1.memberId } } } }) };
const adminUser = await db.user.findUnique({ where: { email: "admin@fithub.vn" } });
record("TC-UC05-002", {
  actual: `Xác nhận tiền mặt → ${conf.status}; khoản ${s2.payment.status} (${s2.payment.method}) ${s2.payment.amount.toLocaleString("vi-VN")} ₫, người xác nhận = admin (${s2.payment.confirmedById === adminUser.id}); gói ${s2.status} ${s2.startsOn} – trước ${s2.endsBefore}; hóa đơn ${s2.payment.invoice?.code} (${s2.payment.invoice?.status}). Gửi lặp cùng khóa → ${again.status}; khác khóa → ${other.status} ${other.body.code}; vẫn ${counts.memberships} gói, ${counts.payments} khoản, ${counts.invoices} hóa đơn.`,
  checks: { "200": conf.status === 200, "ACTIVE từ hôm nay": s2.status === "ACTIVE" && s2.startsOn === day, "CONFIRMED + người xác nhận": s2.payment.status === "CONFIRMED" && s2.payment.confirmedById === adminUser.id,
    "có hóa đơn": !!s2.payment.invoice, "lặp cùng khóa 200": again.status === 200, "khác khóa 409": other.status === 409 && other.body.code === "PAYMENT_ALREADY_PROCESSED",
    "không trùng": counts.memberships === 1 && counts.payments === 1 && counts.invoices === 1 },
  data: { confirm: short2(conf), db: s2, replaySameKey: short2(again), otherKey: short2(other), counts },
  note: `Khoản chờ của 001 (${s2.payment.code}), Tiền mặt`,
});

// ---- 003 ----
const M2 = await fixtureMember("uc05-m2");
const cur = await fixtureMembership(M2.memberId, "GYM01", { startsOn: day });
const gym01 = await pkg("GYM01");
const opt3 = await call("GET", `/api/members/${M2.memberId}/purchase-options`, undefined, admin);
const next = opt3.body?.suggestedStartsOn ?? opt3.body?.options?.[0]?.suggestedStartsOn ?? dstr(cur.endsBefore);
const reg3 = await call("POST", `/api/members/${M2.memberId}/memberships`, { requestId: uuid(), packageId: gym01.id, startsOn: next, expectedPrice: Number(gym01.price) }, admin);
const conf3 = await call("POST", `/api/payments/${reg3.body.id}/confirm`, { idempotencyKey: uuid(), amount: Number(gym01.price), method: "CASH" }, admin);
const curAfter = await state(cur.id);
const newM = await db.membership.findFirst({ where: { memberId: M2.memberId, id: { not: cur.id } } });
const s3 = newM && await state(newM.id);
record("TC-UC05-003", {
  actual: `Ngày gợi ý ${next} (kỳ hiện tại hết trước ${dstr(cur.endsBefore)}); đăng ký → ${reg3.status}, xác nhận → ${conf3.status}; kỳ mới ${s3?.status} ${s3?.startsOn} – trước ${s3?.endsBefore} (khoản ${s3?.payment?.status}); kỳ hiện tại vẫn ${curAfter.status}, hạn ${curAfter.endsBefore}.`,
  checks: { "gợi ý nối tiếp": next === dstr(cur.endsBefore), "kỳ mới SCHEDULED": s3?.status === "SCHEDULED" && s3.startsOn === dstr(cur.endsBefore),
    "khoản CONFIRMED": s3?.payment?.status === "CONFIRMED", "kỳ cũ ACTIVE, hạn không đổi": curAfter.status === "ACTIVE" && curAfter.endsBefore === dstr(cur.endsBefore) },
  data: { purchaseOptions: short2(opt3), register: short2(reg3), confirm: short2(conf3), current: curAfter, next: s3 },
  note: `${M2.code}, kỳ hiện tại GYM01 ${day} – trước ${dstr(cur.endsBefore)} (fixture)`,
});

// ---- 004 ----
const M3 = await fixtureMember("uc05-m3");
const m3 = await fixtureMembership(M3.memberId, "GYM12", { startsOn: day });
const before4 = await state(m3.id);
const fr4 = await call("POST", `/api/memberships/${m3.id}/freeze`, { days: 7, startsOn: day, reason: "QA PA5 — đi công tác" }, admin);
const s4 = await state(m3.id);
const qr4 = await call("POST", "/api/check-ins/qr", undefined, await mobileToken(M3));
const a4 = await audits(m3.id);
record("TC-UC05-004", {
  actual: `Bảo lưu 7 ngày từ ${day} → ${fr4.status}; gói ${s4.status}; kỳ bảo lưu ${s4.freezes[0]?.status} ${s4.freezes[0]?.startsOn} – trước ${s4.freezes[0]?.endsBefore}, ${s4.freezes[0]?.days} ngày; hạn gói ${before4.endsBefore} → ${s4.endsBefore}; audit ${a4.join(", ")}; cấp QR check-in → ${qr4.status} ${qr4.body.code}.`,
  checks: { "FROZEN": s4.status === "FROZEN", "kỳ 7 ngày": s4.freezes.length === 1 && s4.freezes[0].days === 7,
    "hạn +7": Date.parse(s4.endsBefore) - Date.parse(before4.endsBefore) === 7 * 86400e3, "audit": a4.includes("MEMBERSHIP_FREEZE"), "check-in bị từ chối": qr4.body.code === "MEMBERSHIP_FROZEN" },
  data: { before: before4, freeze: short2(fr4), after: s4, audits: a4, qr: short2(qr4) },
  note: `${M3.code}, GYM12 ACTIVE (fixture), 7 ngày từ ${day}`,
});

// ---- 005 ----
const M4 = await fixtureMember("uc05-m4");
const m4 = await fixtureMembership(M4.memberId, "GYM03", { startsOn: day });
const before5 = await state(m4.id);
const fr5 = await call("POST", `/api/memberships/${m4.id}/freeze`, { days: 7, startsOn: day, reason: "QA PA5 — thử bảo lưu gói 3 tháng" }, admin);
const s5 = await state(m4.id);
record("TC-UC05-005", {
  actual: `API bảo lưu 7 ngày gói GYM03 → ${fr5.status} ${fr5.body.code}; FreezePeriod ${s5.freezes.length}; gói vẫn ${s5.status}, hạn giữ ${s5.endsBefore}.`,
  checks: { "400 FREEZE_NOT_ELIGIBLE": fr5.status === 400 && fr5.body.code === "FREEZE_NOT_ELIGIBLE", "không tạo kỳ": s5.freezes.length === 0,
    "hạn giữ nguyên": s5.endsBefore === before5.endsBefore && s5.status === "ACTIVE" },
  data: { before: before5, freeze: short2(fr5), after: s5 }, note: `${M4.code}, GYM03 3 tháng ACTIVE (fixture)`,
  tool: "Script API + Prisma (không chụp lại UI: nút Bảo lưu chỉ kiểm qua API ở đợt này)",
});

// ---- 006 (24 + 7 > 30) ----
const M5 = await fixtureMember("uc05-m5");
const m5 = await fixtureMembership(M5.memberId, "GYM12", { startsOn: day });
const f24 = await call("POST", `/api/memberships/${m5.id}/freeze`, { days: 24, startsOn: day, reason: "QA PA5 — fixture đã dùng 24 ngày" }, admin);
await clock.freeze(plusDays(24));
admin = await mustLogin("admin@fithub.vn"); // phiên cũ hết hạn sau 7 ngày theo đồng hồ API
await call("GET", `/api/memberships/${m5.id}/freezes`, undefined, admin); // cho API đồng bộ trạng thái kỳ đã hết
const before6 = await state(m5.id);
const fr6 = await call("POST", `/api/memberships/${m5.id}/freeze`, { days: 7, startsOn: vnDay(new Date(Date.parse(plusDays(24)))), reason: "QA PA5 — xin thêm 7 ngày" }, admin);
const s6 = await state(m5.id);
const used6 = s6.freezes.reduce((s, f) => s + f.days, 0);
record("TC-UC05-006", {
  actual: `Fixture: bảo lưu 24 ngày (${f24.status}), đồng hồ API ${plusDays(24)} (kỳ ${before6.freezes[0]?.status}). Xin thêm 7 ngày (tổng 31) → ${fr6.status} ${fr6.body.code} "${fr6.body.message}"; số ngày đã dùng vẫn ${used6}, ${s6.freezes.length} kỳ, hạn giữ ${s6.endsBefore}.`,
  checks: { "fixture 24 ngày": f24.status < 300 && before6.freezes[0]?.status === "ENDED", "bị từ chối vượt 30": fr6.status === 400 && fr6.body.code === "FREEZE_MAX_30_DAYS",
    "vẫn 24 ngày": used6 === 24 && s6.freezes.length === 1, "hạn giữ nguyên": s6.endsBefore === before6.endsBefore },
  data: { fixtureFreeze24: short2(f24), apiClock: await clock.get(), before: before6, freeze7: short2(fr6), after: s6 },
  note: `${M5.code}, GYM12, đã dùng 24 ngày (kỳ ${day} – ${vnDay(new Date(Date.parse(plusDays(24))))} đã ENDED), đồng hồ API +24 ngày`,
});

// ---- 008 (23 + 7 = 30) ----
await clock.freeze(T0);
admin = await mustLogin("admin@fithub.vn");
const M6 = await fixtureMember("uc05-m6");
const m6 = await fixtureMembership(M6.memberId, "GYM12", { startsOn: day });
const f23 = await call("POST", `/api/memberships/${m6.id}/freeze`, { days: 23, startsOn: day, reason: "QA PA5 — fixture đã dùng 23 ngày" }, admin);
await clock.freeze(plusDays(23));
admin = await mustLogin("admin@fithub.vn");
await call("GET", `/api/memberships/${m6.id}/freezes`, undefined, admin);
const before8 = await state(m6.id);
const d23 = vnDay(new Date(Date.parse(plusDays(23))));
const fr8 = await call("POST", `/api/memberships/${m6.id}/freeze`, { days: 7, startsOn: d23, reason: "QA PA5 — thêm 7 ngày đủ 30" }, admin);
const s8 = await state(m6.id);
const used8 = s8.freezes.reduce((s, f) => s + f.days, 0);
record("TC-UC05-008", {
  actual: `Fixture đã dùng 23 ngày (kỳ ${before8.freezes[0]?.status}); xin 7 ngày từ ${d23} → ${fr8.status}; tổng ${23} → ${used8} ngày; hạn ${before8.endsBefore} → ${s8.endsBefore}; gói ${s8.status}.`,
  checks: { "fixture 23 ngày": f23.status < 300 && before8.freezes[0]?.status === "ENDED", "chấp nhận": fr8.status < 300, "tổng 30": used8 === 30,
    "hạn +7": Date.parse(s8.endsBefore) - Date.parse(before8.endsBefore) === 7 * 86400e3, "FROZEN": s8.status === "FROZEN" },
  data: { fixtureFreeze23: short2(f23), apiClock: await clock.get(), before: before8, freeze7: short2(fr8), after: s8 },
  note: `${M6.code}, GYM12, đã dùng 23 ngày, đồng hồ API +23 ngày`,
});

// ---- 007 (kích hoạt lại sau 3/10 ngày) ----
await clock.freeze(T0);
admin = await mustLogin("admin@fithub.vn");
const M7 = await fixtureMember("uc05-m7");
const m7 = await fixtureMembership(M7.memberId, "GYM12", { startsOn: day });
const f10 = await call("POST", `/api/memberships/${m7.id}/freeze`, { days: 10, startsOn: day, reason: "QA PA5 — bảo lưu 10 ngày" }, admin);
const mid = await state(m7.id);
await clock.freeze(plusDays(3));
const un = await call("POST", `/api/memberships/${m7.id}/unfreeze`, {}, admin);
const s7 = await state(m7.id);
const qr7 = await call("POST", "/api/check-ins/qr", undefined, await mobileToken(M7));
const a7 = await audits(m7.id);
record("TC-UC05-007", {
  actual: `Bảo lưu 10 ngày từ ${day} (${f10.status}, hạn ${mid.endsBefore}); đồng hồ API ${plusDays(3)}: Kích hoạt lại → ${un.status}; kỳ bảo lưu ${s7.freezes[0]?.status}, thực dùng ${s7.freezes[0]?.days} ngày (endedAt ${s7.freezes[0]?.endedAt?.toISOString?.() ?? s7.freezes[0]?.endedAt}); gói ${s7.status}; hạn ${mid.endsBefore} → ${s7.endsBefore}; audit ${a7.join(", ")}; cấp QR check-in 10:00 → ${qr7.status}.`,
  checks: { "kỳ ENDED 3 ngày": s7.freezes[0]?.status === "ENDED" && s7.freezes[0].days === 3, "ACTIVE": s7.status === "ACTIVE",
    "trừ 7 ngày": Date.parse(mid.endsBefore) - Date.parse(s7.endsBefore) === 7 * 86400e3, "audit": a7.includes("MEMBERSHIP_FREEZE") && a7.includes("MEMBERSHIP_UNFREEZE"), "check-in được": qr7.status === 200 },
  data: { freeze10: short2(f10), mid, apiClock: await clock.get(), unfreeze: short2(un), after: s7, audits: a7, qr: short2(qr7) },
  note: `${M7.code} (GYM12 riêng), bảo lưu 10 ngày từ ${day}, kích hoạt lại sau 3 ngày`,
});

await done();
