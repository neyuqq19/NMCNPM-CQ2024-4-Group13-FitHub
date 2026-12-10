// 4 ca UC04 (Quản lý hồ sơ hội viên) — thiết kế mới đợt 1 PA5.
import { call, clock, db, done, fixtureMember, login, mustLogin, record, short, short2, FIX_PASSWORD } from "./lib.mjs";

await clock.reset();
const admin = await mustLogin("admin@fithub.vn");
const phone = () => "08" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0");

// ---- 001 ----
const s = short();
const name1 = `QA PA5 UC04 Tạo ${s}`, phone1 = phone(), email1 = `qa-pa5-uc04-a-${s}@example.com`;
const c1 = await call("POST", "/api/members", { displayName: name1, phone: phone1, email: email1, gender: "MALE", dateOfBirth: "1999-05-20" }, admin);
const byName = await call("GET", `/api/members?q=${encodeURIComponent(`UC04 Tạo ${s}`)}`, undefined, admin);
const byPhone = await call("GET", `/api/members?q=${phone1}`, undefined, admin);
const p1 = c1.body.id && await db.memberProfile.findUnique({ where: { id: c1.body.id }, include: { user: true } });
const found = (r) => JSON.stringify(r.body).includes(c1.body.memberCode ?? "§");
record("TC-UC04-001", {
  actual: `Tạo hội viên → ${c1.status}, mã ${c1.body.memberCode}, trạng thái tài khoản ${c1.body.accountStatus}; tìm theo tên → ${byName.status} có hồ sơ (${found(byName)}), theo SĐT → ${byPhone.status} có hồ sơ (${found(byPhone)}); DB MemberProfile ${p1?.memberCode} ↔ User ${p1?.user?.email}/${p1?.user?.phone}.`,
  checks: { "201": c1.status === 201, "mã HV...": /^HV\d+/.test(c1.body.memberCode ?? ""), "tìm theo tên": found(byName), "tìm theo SĐT": found(byPhone),
    "DB khớp": p1?.user?.email === email1 && p1?.user?.phone === phone1 && p1?.user?.displayName === name1 },
  data: { create: short2(c1), searchByName: short2(byName), searchByPhone: short2(byPhone), db: p1 && { memberCode: p1.memberCode, version: p1.version, user: { email: p1.user.email, phone: p1.user.phone, displayName: p1.user.displayName, status: p1.user.status } } },
  note: `Hội viên mới ${name1}`,
});

// ---- 002 ----
const s2 = short();
const before2 = await db.memberProfile.count();
const noName = await call("POST", "/api/members", { displayName: "", phone: phone() }, admin);
const badPhone = await call("POST", "/api/members", { displayName: `QA PA5 UC04 B ${s2}`, phone: "0123" }, admin);
const adminEmail = await call("POST", "/api/members", { displayName: `QA PA5 UC04 C ${s2}`, email: "admin@fithub.vn" }, admin);
const dupMember = await call("POST", "/api/members", { displayName: `QA PA5 UC04 D ${s2}`, email: "hoangnam@example.com" }, admin);
const after2 = await db.memberProfile.count();
record("TC-UC04-002", {
  actual: `Thiếu họ tên → ${noName.status} ${noName.body.code} fieldErrors=${Object.keys(noName.body.fieldErrors ?? {}).join(",")}; SĐT sai → ${badPhone.status} ${badPhone.body.code} fieldErrors=${Object.keys(badPhone.body.fieldErrors ?? {}).join(",")}; email của Admin → ${adminEmail.status} ${adminEmail.body.code}; email hội viên đã có → ${dupMember.status} ${dupMember.body.code}; số hồ sơ ${before2} → ${after2}.`,
  checks: { "thiếu tên 400 + fieldErrors": noName.status === 400 && noName.body.code === "VALIDATION_ERROR" && !!noName.body.fieldErrors?.displayName,
    "SĐT sai 400 + fieldErrors": badPhone.status === 400 && !!badPhone.body.fieldErrors?.phone, "email Admin 409 CONTACT_ROLE_CONFLICT": adminEmail.status === 409 && adminEmail.body.code === "CONTACT_ROLE_CONFLICT",
    "hội viên đã có 409": dupMember.status === 409 && /MEMBER_EXISTS|CONTACT_CONFLICT/.test(dupMember.body.code), "không tạo hồ sơ": after2 === before2 },
  data: { noName: short2(noName), badPhone: short2(badPhone), adminEmail: short2(adminEmail), existingMember: short2(dupMember), profiles: { before: before2, after: after2 } },
  note: "Email admin@fithub.vn và hoangnam@example.com (seed)",
});

// ---- 003 ----
const c3 = await call("POST", "/api/members", { displayName: `QA PA5 UC04 Version ${short()}`, phone: phone() }, admin);
const id3 = c3.body.id;
const v = (await db.memberProfile.findUnique({ where: { id: id3 } })).version;
const u1 = await call("PATCH", `/api/members/${id3}`, { displayName: "QA PA5 UC04 Lần 1", address: "1 Lê Lợi, Q1", version: v }, admin);
const u2 = await call("PATCH", `/api/members/${id3}`, { displayName: "QA PA5 UC04 Lần 2 (cũ)", address: "Ghi đè", version: v }, admin);
const p3 = await db.memberProfile.findUnique({ where: { id: id3 }, include: { user: true } });
record("TC-UC04-003", {
  actual: `Hồ sơ version=${v}; PATCH lần 1 → ${u1.status}, version ${u1.body.version}; PATCH lần 2 với version=${v} cũ → ${u2.status} ${u2.body.code}; DB giữ dữ liệu lần 1 (tên "${p3.user.displayName}", địa chỉ "${p3.address}"), version ${p3.version}.`,
  checks: { "lần 1 OK v+1": u1.status === 200 && u1.body.version === v + 1, "lần 2 409 VERSION_CONFLICT": u2.status === 409 && u2.body.code === "VERSION_CONFLICT",
    "không ghi đè": p3.user.displayName === "QA PA5 UC04 Lần 1" && p3.address === "1 Lê Lợi, Q1" && p3.version === v + 1 },
  data: { create: short2(c3), patch1: short2(u1), patch2Stale: short2(u2), db: { displayName: p3.user.displayName, address: p3.address, version: p3.version } },
  note: `Hồ sơ fixture ${c3.body.memberCode}`,
});

// ---- 004 ----
const D = await fixtureMember("uc04-d");
const sess = await login(D.email, FIX_PASSWORD, "MOBILE");
const meBefore = await call("GET", "/api/auth/me", undefined, sess.token);
const vD = (await db.memberProfile.findUnique({ where: { id: D.memberId } })).version;
const de = await call("POST", `/api/members/${D.memberId}/deactivate`, { version: vD, reason: "QA PA5 — hội viên yêu cầu ngừng" }, admin);
const pD = await db.memberProfile.findUnique({ where: { id: D.memberId }, include: { user: true } });
const audit = await db.auditLog.findFirst({ where: { entityId: D.memberId, action: "MEMBER_DEACTIVATE" } });
const active = await db.session.count({ where: { userId: D.userId, revokedAt: null } });
const meAfter = await call("GET", "/api/auth/me", undefined, sess.token);
const relogin = await login(D.email, FIX_PASSWORD, "MOBILE");
record("TC-UC04-004", {
  actual: `Ngừng sử dụng (version ${vD}, có lý do) → ${de.status}, accountStatus ${de.body.accountStatus}; hồ sơ vẫn còn trong DB (${!!pD}), user ${pD?.user.status}; AuditLog MEMBER_DEACTIVATE lý do "${audit?.reason}"; phiên còn hiệu lực: ${active}; phiên cũ /me ${meBefore.status} → ${meAfter.status}; đăng nhập lại → ${relogin.status} ${relogin.body.code}.`,
  checks: { "2xx DEACTIVATED": de.status < 300 && de.body.accountStatus === "DEACTIVATED", "không xóa cứng": !!pD && pD.user.status === "DEACTIVATED", "có audit": !!audit,
    "thu hồi phiên": active === 0 && meBefore.status === 200 && meAfter.status === 401, "không đăng nhập được": relogin.status === 403 },
  data: { deactivate: short2(de), db: pD && { memberCode: pD.memberCode, userStatus: pD.user.status, version: pD.version }, audit, activeSessions: active, meBefore: short2(meBefore), meAfter: short2(meAfter), relogin: short2(relogin) },
  note: `Fixture ${D.code}`,
});

await done();
