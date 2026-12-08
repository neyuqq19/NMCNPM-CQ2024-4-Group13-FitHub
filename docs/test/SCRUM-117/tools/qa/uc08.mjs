// Chạy lại 9 ca UC08 (Đặt lịch hẹn PT 1-1) trên build PA5.
import { call, clock, db, done, fixtureMember, fixtureMembership, login, mustLogin, record, short2, uuid, vnDay, vnTime, FIX_PASSWORD } from "./lib.mjs";

const day = vnDay();
const T0 = vnTime(day, "10:00");
await clock.freeze(T0);
const H = 3600e3;
const slotDay = vnDay(new Date(Date.parse(T0)), 3);

// PT fixture riêng để không đụng lịch của PT001 trên DB dùng chung
const ptF = await fixtureMember("uc08-pt", { role: "TRAINER" });
const pt = await db.trainerProfile.upsert({ where: { userId: ptF.userId }, update: { bio: "PT fixture QA PA5 UC08", specialties: ["Strength"], experienceYears: 3 }, create: { userId: ptF.userId, trainerCode: `QA-PA5-PT-${ptF.email.slice(-18, -12)}`, bio: "PT fixture QA PA5 UC08", specialties: ["Strength"], experienceYears: 3 } });
const login2 = async (email, platform) => (await login(email, FIX_PASSWORD, platform)).token;
let ptToken = await login2(ptF.email, "WEB");
let admin = await mustLogin("admin@fithub.vn");
let slotN = 0;
async function slot() {
  const start = new Date(vnTime(slotDay, "06:00")); start.setTime(start.getTime() + slotN++ * 75 * 60e3);
  return db.workingSlot.create({ data: { trainerId: pt.id, workDate: new Date(slotDay + "T00:00:00Z"), startTime: start, endTime: new Date(start.getTime() + H) } });
}
async function member(tag, remaining = 4) {
  const f = await fixtureMember(tag);
  f.membership = await fixtureMembership(f.memberId, "GYM06", { startsOn: day, ptRemaining: remaining });
  f.token = await login2(f.email, "MOBILE");
  return f;
}
const rem = async (f) => (await db.membership.findUnique({ where: { id: f.membership.id } })).ptSessionsRemaining;
const slotStatus = async (id) => (await db.workingSlot.findUnique({ where: { id } })).status;
const book = (f, s) => call("POST", "/api/appointments", { slotId: s.id }, f.token);

// ---- 001 ----
const A = await member("uc08-a");
const s1 = await slot();
const r0 = await rem(A);
const b1 = await book(A, s1);
const ap1 = await db.appointment.findFirst({ where: { memberId: A.memberId } });
const mine = await call("GET", "/api/appointments/my", undefined, A.token);
const adm = await call("GET", `/api/appointments?memberId=${A.memberId}`, undefined, admin);
const ptl = await call("GET", "/api/appointments", undefined, ptToken);
const has = (r) => JSON.stringify(r.body).includes(ap1?.code ?? "§");
record("TC-UC08-001", {
  actual: `Đặt ca ${s1.startTime.toISOString()} → ${b1.status}, lịch ${ap1?.code} ${ap1?.status}/${ap1?.ptSessionState}; ca OPEN → ${await slotStatus(s1.id)}; số buổi ${r0} → ${await rem(A)}; mã ${ap1?.code} có trong lịch hội viên (${has(mine)}), Admin (${has(adm)}), PT (${has(ptl)}).`,
  checks: { "201": b1.status === 201, "CONFIRMED/HELD": ap1?.status === "CONFIRMED" && ap1?.ptSessionState === "HELD", "ca BOOKED": (await slotStatus(s1.id)) === "BOOKED",
    "4 → 3": r0 === 4 && (await rem(A)) === 3, "3 phía cùng mã": has(mine) && has(adm) && has(ptl) },
  data: { book: short2(b1), appointment: ap1, memberList: short2(mine), adminList: short2(adm), ptList: short2(ptl) },
  note: `${A.code} (GYM06, 4 buổi, fixture), PT ${pt.trainerCode} (fixture), ca ${s1.startTime.toISOString()}`,
  tool: "Script API + Prisma (danh sách lịch đối chiếu qua API hội viên/Admin/PT; không chụp lại UI)",
});

// ---- 002 ----
const B = await member("uc08-b", 0);
const s2 = await slot();
const pv2 = await call("GET", `/api/appointments/booking-preview?slotId=${s2.id}`, undefined, B.token);
const b2 = await book(B, s2);
const n2 = await db.appointment.count({ where: { memberId: B.memberId } });
record("TC-UC08-002", {
  actual: `Xem trước đặt lịch → ${pv2.status} ${pv2.body.code ?? ""}; API đặt lịch → ${b2.status} ${b2.body.code}; ca vẫn ${await slotStatus(s2.id)}; số buổi 0 → ${await rem(B)}; lịch phát sinh: ${n2}.`,
  checks: { "INSUFFICIENT_PT_SESSIONS": b2.status === 400 && b2.body.code === "INSUFFICIENT_PT_SESSIONS", "ca OPEN": (await slotStatus(s2.id)) === "OPEN", "0 buổi": (await rem(B)) === 0, "0 lịch": n2 === 0 },
  data: { preview: short2(pv2), book: short2(b2) }, note: `${B.code} (0 buổi), ca ${s2.startTime.toISOString()}`,
});

// ---- 003 ----
const C = await member("uc08-c", 3), D = await member("uc08-d", 3);
const s3 = await slot();
const [rc, rd] = await Promise.all([book(C, s3), book(D, s3)]);
const n3 = await db.appointment.count({ where: { slotId: s3.id, status: "CONFIRMED" } });
const statuses = [rc.status, rd.status].sort();
const loser = rc.status === 201 ? rd : rc;
const remC = await rem(C), remD = await rem(D);
record("TC-UC08-003", {
  actual: `Phản hồi [${statuses.join(", ")}] — người thua ${loser.status} ${loser.body.code}; ${n3} lịch trên ca; số buổi C 3 → ${remC}, D 3 → ${remD}.`,
  checks: { "201 + 409": statuses[0] === 201 && statuses[1] === 409, "SLOT_ALREADY_BOOKED": loser.body.code === "SLOT_ALREADY_BOOKED", "1 lịch": n3 === 1, "chỉ người thắng mất 1 buổi": remC + remD === 5 },
  data: { C: short2(rc), D: short2(rd), appointments: n3, remaining: { C: remC, D: remD } },
  note: `${C.code} và ${D.code} (mỗi người 3 buổi), cùng ca ${s3.startTime.toISOString()}`, tool: "Script API, 2 yêu cầu đồng thời (Promise.all)",
});

// ---- 004..009: hủy theo mốc giờ ----
async function cancelCase(tc, tag, by, hoursBefore, expect) {
  await clock.freeze(T0);
  const M = await member(tag);
  const s = await slot();
  const before = await rem(M);
  const b = await book(M, s);
  const afterBook = await rem(M);
  const apId = b.body.appointment?.id;
  const when = new Date(s.startTime.getTime() - hoursBefore * H).toISOString();
  await clock.freeze(when);
  let r;
  if (by === "member") { M.token = await login2(M.email, "MOBILE"); r = await call("POST", `/api/appointments/${apId}/cancel-by-member`, {}, M.token); }
  else { ptToken = await login2(ptF.email, "WEB"); r = await call("POST", `/api/appointments/${apId}/cancel-by-pt`, { reason: "QA PA5 — PT bận đột xuất" }, ptToken); }
  const ap = await db.appointment.findUnique({ where: { id: apId } });
  const after = await rem(M);
  const st = await slotStatus(s.id);
  record(tc, {
    actual: `API xử lý lúc ${when} (trước ${hoursBefore} giờ) → ${r.status}; lịch ${ap?.status}/${ap?.ptSessionState}, đền bù=${ap?.compensationGranted}; số buổi ${before} → ${afterBook} → ${after}; ca BOOKED → ${st}.`,
    checks: { "200": r.status === 200, "trạng thái": ap?.status === expect.status && ap?.ptSessionState === expect.state, "đền bù": ap?.compensationGranted === expect.comp,
      "số buổi": before === 4 && afterBook === 3 && after === expect.after, "ca": st === expect.slot },
    data: { book: short2(b), apiClock: await clock.get(), cancel: short2(r), appointment: ap, remaining: { before, afterBook, after }, slot: { start: s.startTime, status: st } },
    note: `${M.code} (4 buổi), PT ${pt.trainerCode}, ca ${s.startTime.toISOString()}, hủy bởi ${by === "member" ? "hội viên" : "PT"} trước ${hoursBefore} giờ, đồng hồ API cố định`,
  });
}
await cancelCase("TC-UC08-004", "uc08-e", "member", 26, { status: "CANCELLED_BY_MEMBER", state: "REFUNDED", comp: false, after: 4, slot: "OPEN" });
await cancelCase("TC-UC08-005", "uc08-f", "pt", 1.5, { status: "CANCELLED_BY_PT", state: "REFUNDED", comp: true, after: 5, slot: "UNAVAILABLE" });
await cancelCase("TC-UC08-006", "uc08-g", "member", 4, { status: "CANCELLED_BY_MEMBER", state: "CONSUMED", comp: false, after: 3, slot: "OPEN" });
await cancelCase("TC-UC08-007", "uc08-h", "pt", 8, { status: "CANCELLED_BY_PT", state: "REFUNDED", comp: false, after: 4, slot: "UNAVAILABLE" });
await cancelCase("TC-UC08-008", "uc08-i", "member", 12, { status: "CANCELLED_BY_MEMBER", state: "REFUNDED", comp: false, after: 4, slot: "OPEN" });
await cancelCase("TC-UC08-009", "uc08-j", "pt", 6, { status: "CANCELLED_BY_PT", state: "REFUNDED", comp: false, after: 4, slot: "UNAVAILABLE" });

await done();
