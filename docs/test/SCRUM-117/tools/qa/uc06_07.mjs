// 4 ca UC06 (Hồ sơ chuyên môn PT) + 4 ca UC07 (Lịch làm việc PT) — thiết kế mới đợt 1 PA5.
import { call, clock, db, done, fixtureMember, fixtureMembership, login, record, short2, vnDay, vnTime, FIX_PASSWORD } from "./lib.mjs";

const T0 = vnTime(vnDay(), "10:00");
await clock.freeze(T0);
const base = "/api/trainers";
async function trainer(tag) {
  const f = await fixtureMember(tag, { role: "TRAINER" });
  f.profile = await db.trainerProfile.findUnique({ where: { userId: f.userId } });
  f.token = (await login(f.email, FIX_PASSWORD, "WEB")).token;
  return f;
}
async function member(tag) {
  const f = await fixtureMember(tag);
  f.membership = await fixtureMembership(f.memberId, "GYM06", { startsOn: vnDay(), ptRemaining: 4 });
  f.token = (await login(f.email, FIX_PASSWORD, "MOBILE")).token;
  return f;
}
const A = await trainer("uc06-a"), B = await trainer("uc06-b"), M = await member("uc06-m");
const version = async (f) => (await db.trainerProfile.findUnique({ where: { id: f.profile.id } })).version;

// ---- UC06-001 ----
const v0 = await version(A);
const upd = await call("PUT", `${base}/me/profile`, { bio: "PT sức mạnh & giảm mỡ (QA PA5)", specialties: ["Strength", "Fat loss"], experienceYears: 5, version: v0 }, A.token);
const today = vnDay();
const cert = await call("POST", `${base}/me/certifications`, { name: "NASM CPT", issuer: "NASM", issuedAt: today, version: upd.body.version, credentialUrl: "CPT-QA-PA5" }, A.token);
const reload = await call("GET", `${base}/me`, undefined, A.token);
const dir = await call("GET", base, undefined, M.token);
const inDir = (dir.body.items ?? []).find((p) => p.id === A.profile.id);
const detail = await call("GET", `${base}/${A.profile.id}`, undefined, M.token);
record("TC-UC06-001", {
  actual: `Cập nhật hồ sơ (version ${v0}) → ${upd.status}, version ${upd.body.version}; thêm chứng chỉ → ${cert.status}, version ${cert.body.version}; tải lại /me → bio "${reload.body.bio}", chuyên môn ${JSON.stringify(reload.body.specialties)}, ${reload.body.experienceYears} năm, ${reload.body.certifications?.length} chứng chỉ; phía hội viên: danh sách PT có ${inDir ? 1 : 0} dòng (chuyên môn ${JSON.stringify(inDir?.specialties)}, ${inDir?.experienceYears} năm, certificationCount ${inDir?.certificationCount}); trang chi tiết PT → ${detail.status}, bio khớp (${detail.body.bio === reload.body.bio}), ${detail.body.certifications?.length} chứng chỉ.`,
  checks: { "cập nhật 200": upd.status === 200 && upd.body.version === v0 + 1, "thêm chứng chỉ 201": cert.status === 201 && cert.body.version === v0 + 2,
    "tải lại giữ dữ liệu": reload.body.bio === "PT sức mạnh & giảm mỡ (QA PA5)" && reload.body.experienceYears === 5 && reload.body.certifications?.length === 1,
    "hội viên thấy khớp": !!inDir && JSON.stringify(inDir.specialties) === JSON.stringify(reload.body.specialties) && inDir.experienceYears === 5 && inDir.certificationCount === 1 && detail.body.bio === reload.body.bio && detail.body.certifications?.length === 1 },
  data: { update: short2(upd), addCert: short2(cert), reload: short2(reload), memberDirectoryEntry: inDir ?? null, memberDetail: short2(detail) },
  note: `PT fixture ${A.email} (${A.profile.trainerCode}); hội viên fixture ${M.code}`,
});

// ---- UC06-002 ----
const v2 = await version(A);
const emptyBio = await call("PUT", `${base}/me/profile`, { bio: " ", specialties: ["Strength"], experienceYears: 5, version: v2 }, A.token);
const negExp = await call("PUT", `${base}/me/profile`, { bio: "PT", specialties: ["Strength"], experienceYears: -1, version: v2 }, A.token);
const tomorrow = vnDay(new Date(Date.parse(T0)), 1);
const futureCert = await call("POST", `${base}/me/certifications`, { name: "ACE", issuer: "ACE", issuedAt: tomorrow, version: v2 }, A.token);
const v2after = await version(A);
record("TC-UC06-002", {
  actual: `bio rỗng → ${emptyBio.status} ${emptyBio.body.code} (fieldErrors: ${Object.keys(emptyBio.body.fieldErrors ?? {})}); experienceYears = -1 → ${negExp.status} ${negExp.body.code} (fieldErrors: ${Object.keys(negExp.body.fieldErrors ?? {})}); chứng chỉ ngày cấp ${tomorrow} → ${futureCert.status} ${futureCert.body.code}; version ${v2} → ${v2after}.`,
  checks: { "bio rỗng": emptyBio.status === 400 && emptyBio.body.code === "INVALID_TRAINER_PROFILE", "kinh nghiệm âm": negExp.status === 400 && negExp.body.code === "INVALID_TRAINER_PROFILE",
    "ngày cấp tương lai": futureCert.status === 400 && futureCert.body.code === "FUTURE_ISSUE_DATE", "version không đổi": v2after === v2 },
  data: { emptyBio: short2(emptyBio), negativeExperience: short2(negExp), futureCertificate: short2(futureCert), version: { before: v2, after: v2after } },
  note: `PT fixture ${A.profile.trainerCode}`,
});

// ---- UC06-003 ----
const bBefore = await db.trainerProfile.findUnique({ where: { id: B.profile.id } });
const byA = await call("PUT", `${base}/${B.profile.id}/profile`, { bio: "Bị sửa trái phép", specialties: ["Hack"], experienceYears: 1, version: bBefore.version }, A.token);
const byM = await call("PUT", `${base}/${B.profile.id}/profile`, { bio: "Bị sửa trái phép", specialties: ["Hack"], experienceYears: 1, version: bBefore.version }, M.token);
const bAfter = await db.trainerProfile.findUnique({ where: { id: B.profile.id } });
record("TC-UC06-003", {
  actual: `PT A sửa hồ sơ PT B → ${byA.status} ${byA.body.code}; hội viên sửa hồ sơ PT B → ${byM.status} ${byM.body.code}; hồ sơ B nguyên vẹn (bio "${bAfter.bio}", version ${bBefore.version} → ${bAfter.version}).`,
  checks: { "PT khác 403": byA.status === 403 && byA.body.code === "NOT_PROFILE_OWNER", "hội viên 403": byM.status === 403, "B nguyên vẹn": bAfter.version === bBefore.version && bAfter.bio === bBefore.bio },
  data: { byOtherTrainer: short2(byA), byMember: short2(byM), profileB: { before: { bio: bBefore.bio, version: bBefore.version }, after: { bio: bAfter.bio, version: bAfter.version } } },
  note: `PT A ${A.profile.trainerCode}, PT B ${B.profile.trainerCode}, hội viên ${M.code} (fixture)`,
});

// ---- UC06-004 ----
const d4 = vnDay(new Date(Date.parse(T0)), 4);
const reg4 = await call("POST", `${base}/me/availability`, { date: d4, startTime: "08:00", endTime: "10:30" }, A.token);
const avail = () => call("GET", `${base}/${A.profile.id}/available-slots?date=${d4}`, undefined, M.token);
const before4 = await avail();
const leave = await call("PUT", `${base}/me/profile`, { bio: "PT sức mạnh & giảm mỡ (QA PA5)", specialties: ["Strength", "Fat loss"], experienceYears: 5, version: await version(A), workStatus: "ON_LEAVE" }, A.token);
const during = await avail();
const meDuring = await call("GET", "/api/auth/me", undefined, A.token);
const back = await call("PUT", `${base}/me/profile`, { bio: "PT sức mạnh & giảm mỡ (QA PA5)", specialties: ["Strength", "Fat loss"], experienceYears: 5, version: await version(A), workStatus: "ACTIVE" }, A.token);
const after4 = await avail();
record("TC-UC06-004", {
  actual: `PT mở khung ${d4} 08:00–10:30 → ${reg4.status} (${reg4.body.slots?.length} ca); trước khi nghỉ: ${before4.body.length} ca OPEN; đổi workStatus ON_LEAVE → ${leave.status} (${leave.body.workStatus}, tài khoản ${leave.body.accountStatus}); available-slots → ${JSON.stringify(during.body)}; /api/auth/me khi nghỉ → ${meDuring.status}; đổi lại ACTIVE → ${back.status}; available-slots → ${after4.body.length} ca.`,
  checks: { "ON_LEAVE": leave.status === 200 && leave.body.workStatus === "ON_LEAVE", "mảng rỗng": Array.isArray(during.body) && during.body.length === 0,
    "vẫn đăng nhập": meDuring.status === 200 && leave.body.accountStatus === "ACTIVE", "ACTIVE hiện lại": back.body.workStatus === "ACTIVE" && after4.body.length === before4.body.length && before4.body.length > 0 },
  data: { register: short2(reg4), availableBefore: short2(before4), setOnLeave: short2(leave), availableDuringLeave: short2(during), meDuringLeave: short2(meDuring), setActive: short2(back), availableAfter: short2(after4) },
  note: `PT fixture ${A.profile.trainerCode}, ngày ${d4}`,
});

// ================= UC07 =================
const P = await trainer("uc07-p");
const d7 = vnDay(new Date(Date.parse(T0)), 5);
const slotsOf = (date) => db.workingSlot.findMany({ where: { trainerId: P.profile.id, workDate: new Date(date + "T00:00:00Z") }, orderBy: { startTime: "asc" } });
const hhmm = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(11, 16);

// ---- UC07-001 ----
const r1 = await call("POST", `${base}/me/availability`, { date: d7, startTime: "08:00", endTime: "10:30" }, P.token);
const s1 = await slotsOf(d7);
record("TC-UC07-001", {
  actual: `Tạo khung ${d7} 08:00 → 10:30 → ${r1.status}; sinh ${s1.length} ca: ${s1.map((x) => `${hhmm(x.startTime)}–${hhmm(x.endTime)} ${x.status}`).join(", ")}; phút bỏ dư ${r1.body.discardedMinutes}.`,
  checks: { "201": r1.status === 201, "2 ca": s1.length === 2, "08:00–09:00": hhmm(s1[0].startTime) === "08:00" && hhmm(s1[0].endTime) === "09:00",
    "09:15–10:15": hhmm(s1[1].startTime) === "09:15" && hhmm(s1[1].endTime) === "10:15", "OPEN": s1.every((x) => x.status === "OPEN") },
  data: { register: short2(r1), slots: s1 }, note: `PT fixture ${P.profile.trainerCode}, ngày ${d7}`,
});

// ---- UC07-002 ----
const overlap = await call("POST", `${base}/me/availability`, { date: d7, startTime: "09:30", endTime: "11:00" }, P.token);
const short45 = await call("POST", `${base}/me/availability`, { date: d7, startTime: "13:00", endTime: "13:45" }, P.token);
const past = await call("POST", `${base}/me/availability`, { date: vnDay(new Date(Date.parse(T0)), -1), startTime: "08:00", endTime: "10:00" }, P.token);
const s2 = await slotsOf(d7);
record("TC-UC07-002", {
  actual: `Khung chồng lấn 09:30–11:00 → ${overlap.status} ${overlap.body.code}; khung 45 phút 13:00–13:45 → ${short45.status} ${short45.body.code}; ngày quá khứ → ${past.status} ${past.body.code}; số ca trong ngày vẫn ${s2.length}.`,
  checks: { "409 SLOT_OVERLAP": overlap.status === 409 && overlap.body.code === "SLOT_OVERLAP", "400 khung ngắn": short45.status === 400 && short45.body.code === "RANGE_TOO_SHORT",
    "400 quá khứ": past.status === 400, "không sinh slot lỗi": s2.length === 2 },
  data: { overlap: short2(overlap), tooShort: short2(short45), pastDate: short2(past), slotsAfter: s2.length }, note: `PT fixture ${P.profile.trainerCode}`,
});

// ---- UC07-003 ----
const target3 = s1[0];
const availBefore = await call("GET", `${base}/${P.profile.id}/available-slots?date=${d7}`, undefined, M.token);
const busy = await call("PATCH", `${base}/me/slots/${target3.id}/availability`, { status: "UNAVAILABLE", reason: "QA PA5 — đi tập huấn" }, P.token);
const availAfter = await call("GET", `${base}/${P.profile.id}/available-slots?date=${d7}`, undefined, M.token);
const ids = (r) => (r.body ?? []).map((x) => x.id);
record("TC-UC07-003", {
  actual: `Ca ${hhmm(target3.startTime)} (còn ${((target3.startTime - Date.parse(T0)) / 3600e3).toFixed(0)} giờ) báo bận kèm lý do → ${busy.status}, trạng thái ${busy.body.status}, lý do "${busy.body.unavailableReason}"; available-slots của hội viên: ${ids(availBefore).length} → ${ids(availAfter).length} ca, ca đã báo bận còn hiển thị = ${ids(availAfter).includes(target3.id)}.`,
  checks: { "200 UNAVAILABLE": busy.status === 200 && busy.body.status === "UNAVAILABLE", "đủ ≥ 24 giờ": target3.startTime - Date.parse(T0) >= 24 * 3600e3,
    "biến mất phía hội viên": ids(availBefore).includes(target3.id) && !ids(availAfter).includes(target3.id) },
  data: { change: short2(busy), availableBefore: short2(availBefore), availableAfter: short2(availAfter) }, note: `PT fixture ${P.profile.trainerCode}, ca ${target3.startTime.toISOString()}`,
});

// ---- UC07-004 ----
const target4 = s1[1];
const bk = await call("POST", "/api/appointments", { slotId: target4.id }, M.token);
const r3 = await call("POST", `${base}/me/availability`, { date: d7, startTime: "15:00", endTime: "16:00" }, P.token);
const late = r3.body.slots?.[0];
await clock.freeze(new Date(new Date(late.startTime).getTime() - 24 * 3600e3 + 60e3).toISOString());
const P2 = (await login(P.email, FIX_PASSWORD, "WEB")).token;
const lateBusy = await call("PATCH", `${base}/me/slots/${late.id}/availability`, { status: "UNAVAILABLE", reason: "QA PA5 — báo muộn" }, P2);
const lateDel = await call("DELETE", `${base}/me/slots/${late.id}`, undefined, P2);
await clock.freeze(T0);
const P3 = (await login(P.email, FIX_PASSWORD, "WEB")).token;
const bookedBusy = await call("PATCH", `${base}/me/slots/${target4.id}/availability`, { status: "UNAVAILABLE", reason: "QA PA5" }, P3);
const bookedDel = await call("DELETE", `${base}/me/slots/${target4.id}`, undefined, P3);
const st = await db.workingSlot.findMany({ where: { id: { in: [late.id, target4.id] } } });
record("TC-UC07-004", {
  actual: `Ca ${hhmm(new Date(late.startTime))} lúc còn 23 giờ 59 phút: báo bận → ${lateBusy.status} ${lateBusy.body.code}, xóa → ${lateDel.status} ${lateDel.body.code}. Ca ${hhmm(target4.startTime)} đã được hội viên đặt (${bk.status}): báo bận → ${bookedBusy.status} ${bookedBusy.body.code}, xóa → ${bookedDel.status} ${bookedDel.body.code}; DB: ${st.map((x) => x.status).join(", ")}.`,
  checks: { "báo bận muộn 400": lateBusy.status === 400 && lateBusy.body.code === "NOTICE_TOO_LATE", "xóa muộn 400": lateDel.status === 400 && lateDel.body.code === "NOTICE_TOO_LATE",
    "đặt lịch thành công": bk.status === 201, "ca đã đặt 409": bookedBusy.status === 409 && bookedBusy.body.code === "SLOT_ALREADY_BOOKED" && bookedDel.status === 409 && bookedDel.body.code === "SLOT_ALREADY_BOOKED",
    "trạng thái giữ nguyên": st.find((x) => x.id === late.id)?.status === "OPEN" && st.find((x) => x.id === target4.id)?.status === "BOOKED" },
  data: { lateSlot: late, apiClockAtLate: new Date(new Date(late.startTime).getTime() - 24 * 3600e3 + 60e3).toISOString(), lateUnavailable: short2(lateBusy), lateDelete: short2(lateDel), booking: short2(bk), bookedUnavailable: short2(bookedBusy), bookedDelete: short2(bookedDel), slotsAfter: st },
  note: `PT fixture ${P.profile.trainerCode}; ca đã đặt bởi ${M.code}`,
});

await done();
