// 4 ca UC02 (Đăng nhập đa vai trò, khóa tạm 15 phút, một phiên hoạt động) — thiết kế mới đợt 1 PA5.
import { call, clock, db, done, fixtureMember, login, record, short2, vnTime, vnDay, FIX_PASSWORD, PASSWORD } from "./lib.mjs";

const T0 = vnTime(vnDay(), "10:00");
await clock.freeze(T0);
const me = (t) => call("GET", "/api/auth/me", undefined, t);
const role = (r) => r.body?.user?.role ?? r.body?.role;

// ---- 001 ----
const la = await login("admin@fithub.vn", PASSWORD, "WEB");
const lt = await login("trainer@fithub.vn", PASSWORD, "WEB");
const lm = await login("hoangnam@example.com", PASSWORD, "MOBILE");
const [ma, mt, mm] = [await me(la.token), await me(lt.token), await me(lm.token)];
record("TC-UC02-001", {
  actual: `ADMIN (Web) → ${la.status}, vai trò ${role(la)}, /me ${ma.status}; TRAINER (Web) → ${lt.status}, vai trò ${role(lt)}, /me ${mt.status}; MEMBER hoangnam (Mobile) → ${lm.status}, vai trò ${role(lm)}, /me ${mm.status}.`,
  checks: { "admin": la.status === 200 && role(la) === "ADMIN" && ma.status === 200, "trainer": lt.status === 200 && role(lt) === "TRAINER" && mt.status === 200,
    "member": lm.status === 200 && role(lm) === "MEMBER" && mm.status === 200 },
  data: { admin: short2(la), adminMe: short2(ma), trainer: short2(lt), trainerMe: short2(mt), member: short2(lm), memberMe: short2(mm) },
  note: "admin@fithub.vn, trainer@fithub.vn, hoangnam@example.com (seed)",
  tool: "Script API (điều hướng màn hình / , /trainers/me, 01_HOME là phần UI — không chụp lại ở đợt này)",
});

// ---- 002 ----
const W = await fixtureMember("uc02-w");
const locked = await login("locked@example.com", PASSWORD, "MOBILE");
const pending = await login("thuha@example.com", PASSWORD, "MOBILE");
const wrongPw = await login(W.email, "SaiMatKhau!2026", "MOBILE");
const memberOnWeb = await login(W.email, FIX_PASSWORD, "WEB");
const noToken = [locked, pending, wrongPw, memberOnWeb].every((r) => !r.token);
record("TC-UC02-002", {
  actual: `LOCKED (locked@example.com) → ${locked.status} ${locked.body.code}; PENDING_VERIFY (thuha@example.com) → ${pending.status} ${pending.body.code}; sai mật khẩu → ${wrongPw.status} ${wrongPw.body.code}; hội viên đăng nhập Web → ${memberOnWeb.status} ${memberOnWeb.body.code}; không cấp token ở cả 4 lần (${noToken}).`,
  checks: { "ACCOUNT_LOCKED": locked.status === 403 && locked.body.code === "ACCOUNT_LOCKED", "ACCOUNT_PENDING_VERIFY": pending.status === 403 && pending.body.code === "ACCOUNT_PENDING_VERIFY",
    "INVALID_CREDENTIALS": wrongPw.status === 401 && wrongPw.body.code === "INVALID_CREDENTIALS", "không token": noToken },
  data: { locked: short2(locked), pending: short2(pending), wrongPassword: short2(wrongPw), memberOnWeb: short2(memberOnWeb) },
  note: `locked@example.com, thuha@example.com (seed); sai mật khẩu dùng fixture ${W.email}`,
});

// ---- 003 ----
const L = await fixtureMember("uc02-l");
const fails = [];
for (let i = 0; i < 5; i++) fails.push(await login(L.email, "SaiMatKhau!2026", "MOBILE"));
const sixth = await login(L.email, FIX_PASSWORD, "MOBILE");
const uL = await db.user.findUnique({ where: { id: L.userId } });
await clock.freeze(new Date(Date.parse(T0) + 15 * 60e3 - 1000).toISOString());
const at1459 = await login(L.email, FIX_PASSWORD, "MOBILE");
await clock.freeze(new Date(Date.parse(T0) + 15 * 60e3).toISOString());
const at15 = await login(L.email, FIX_PASSWORD, "MOBILE");
await clock.freeze(T0);
record("TC-UC02-003", {
  actual: `5 lần sai: ${fails.map((f) => `${f.status} ${f.body.code}`).join(", ")}; lần 6 nhập ĐÚNG mật khẩu → ${sixth.status} ${sixth.body.code} (retryAt ${sixth.body.retryAt}); DB loginLockedUntil ${uL.loginLockedUntil?.toISOString()}; +14:59 → ${at1459.status} ${at1459.body.code ?? ""}; đúng +15 phút → ${at15.status}.`,
  checks: { "5 lần sai bị từ chối": fails.every((f) => f.status === 401 || f.status === 403), "lần 6 bị chặn": sixth.status === 403 && sixth.body.code === "LOGIN_TEMPORARILY_LOCKED" && !sixth.token,
    "khóa 15 phút": uL.loginLockedUntil && uL.loginLockedUntil.getTime() - Date.parse(T0) === 15 * 60e3, "+14:59 vẫn chặn": at1459.body.code === "LOGIN_TEMPORARILY_LOCKED", "+15 phút đăng nhập lại được": at15.status === 200 },
  data: { failures: fails.map(short2), sixthCorrect: short2(sixth), lockedUntil: uL.loginLockedUntil, plus14m59s: short2(at1459), plus15m: short2(at15), apiClock: T0 },
  note: `Fixture ${L.email}, đồng hồ API cố định ${T0}`,
});

// ---- 004 ----
const S = await fixtureMember("uc02-s");
const d1 = await login(S.email, FIX_PASSWORD, "MOBILE");
const meOld1 = await me(d1.token);
const d2 = await login(S.email, FIX_PASSWORD, "MOBILE");
const meOld2 = await me(d1.token);
const meNew = await me(d2.token);
const adminApi = await call("GET", "/api/members", undefined, d2.token);
const sessions = await db.session.findMany({ where: { userId: S.userId }, orderBy: { createdAt: "asc" }, select: { deviceId: true, revokedAt: true } });
record("TC-UC02-004", {
  actual: `Thiết bị 1 đăng nhập → ${d1.status}, /me ${meOld1.status}; thiết bị 2 (deviceId khác) đăng nhập → ${d2.status}; phiên cũ gọi /me → ${meOld2.status} ${meOld2.body.code}; phiên mới /me → ${meNew.status}; DB: ${sessions.length} phiên, phiên cũ revokedAt ${sessions[0]?.revokedAt ? "có" : "không"}. Token MEMBER gọi GET /api/members → ${adminApi.status} ${adminApi.body.code ?? ""}.`,
  checks: { "phiên cũ 401": meOld1.status === 200 && meOld2.status === 401, "phiên mới 200": meNew.status === 200, "khác thiết bị": d1.deviceId !== d2.deviceId,
    "phiên cũ bị thu hồi trong DB": !!sessions[0]?.revokedAt && !sessions[1]?.revokedAt, "member gọi API Admin 403": adminApi.status === 403 },
  data: { device1: short2(d1), device2: short2(d2), oldMeBefore: short2(meOld1), oldMeAfter: short2(meOld2), newMe: short2(meNew), memberCallsAdminApi: short2(adminApi), sessions },
  note: `Fixture ${S.email}, 2 deviceId khác nhau`,
});

await done();
