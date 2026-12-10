// 4 ca UC01 (Đăng ký tài khoản & xác thực OTP) — thiết kế mới đợt 1 PA5.
// Lưu ý build 965648d: POST /api/auth/register tạo tài khoản ACTIVE ngay (bỏ bước OTP, commit b8b876d);
// OTP chỉ còn cho tài khoản tạo tại quầy (PENDING_VERIFY) qua /api/auth/verify-email.
import { createHmac } from "node:crypto";
import { call, clock, db, done, fixtureMember, login, record, short, short2, uuid, vnTime, vnDay } from "./lib.mjs";

const T0 = vnTime(vnDay(), "10:00");
await clock.freeze(T0);
const phone = () => "09" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
const PW = process.env.QA_FIXTURE_PASSWORD; // mật khẩu đăng ký mới, không ghi ra file
const secret = process.env.OTP_HASH_SECRET || process.env.SESSION_SECRET;
const digest = (email, gen, code) => createHmac("sha256", secret).update(`REGISTER:${email}:${gen}:${code}`).digest("hex");
const countUsers = (where) => db.user.count({ where });

// ---- 001 ----
const s = short();
const email1 = `qa-pa5-uc01-a-${s}@example.com`, phone1 = phone();
const r1 = await call("POST", "/api/auth/register", { displayName: `QA PA5 UC01 A ${s}`, phone: phone1, email: email1, password: PW, confirmPassword: PW });
const u1 = await db.user.findUnique({ where: { email: email1 }, include: { memberProfile: true } });
const l1 = await login(email1, PW, "MOBILE");
const me1 = await call("GET", "/api/auth/me", undefined, l1.token);
record("TC-UC01-001", {
  actual: `Đăng ký (SĐT + email + mật khẩu hợp lệ) → ${r1.status} registered=${r1.body.registered}, "${r1.body.message}"; DB: user ${u1?.status}, role ${u1?.role}, mã hội viên ${u1?.memberProfile?.memberCode}; không phát sinh bước OTP (build 965648d tạo ACTIVE ngay). Đăng nhập Mobile → ${l1.status}, /api/auth/me → ${me1.status} (${me1.body?.user?.email ?? me1.body?.email}).`,
  checks: { "201": r1.status === 201, "user ACTIVE + hồ sơ hội viên": u1?.status === "ACTIVE" && !!u1.memberProfile, "đăng nhập được": l1.status === 200 && me1.status === 200 },
  data: { register: short2(r1), db: u1 && { email: u1.email, phone: u1.phone, status: u1.status, role: u1.role, verifiedAt: u1.verifiedAt, memberCode: u1.memberProfile?.memberCode }, login: short2(l1), me: short2(me1) },
  note: `Tài khoản mới ${email1}`,
});

// ---- 002 ----
const s2 = short();
const base = { displayName: `QA PA5 UC01 B ${s2}`, password: PW, confirmPassword: PW };
const dupEmail = await call("POST", "/api/auth/register", { ...base, phone: phone(), email: "hoangnam@example.com" });
const dupPhone = await call("POST", "/api/auth/register", { ...base, phone: phone1, email: `qa-pa5-uc01-b-${s2}@example.com` });
const mismatch = await call("POST", "/api/auth/register", { ...base, phone: phone(), email: `qa-pa5-uc01-c-${s2}@example.com`, confirmPassword: PW + "x" });
const weak = await call("POST", "/api/auth/register", { ...base, phone: phone(), email: `qa-pa5-uc01-d-${s2}@example.com`, password: "abc12345", confirmPassword: "abc12345" });
const badPhone = await call("POST", "/api/auth/register", { ...base, phone: "12345", email: `qa-pa5-uc01-e-${s2}@example.com` });
const created2 = await countUsers({ email: { contains: `-${s2}@example.com` } });
const hoangnam = await countUsers({ email: "hoangnam@example.com" });
record("TC-UC01-002", {
  actual: `Email đã có (hoangnam@example.com) → ${dupEmail.status} ${dupEmail.body.code}; SĐT đã có → ${dupPhone.status} ${dupPhone.body.code}; nhập lại mật khẩu không khớp → ${mismatch.status} ${mismatch.body.code}; mật khẩu yếu → ${weak.status} ${weak.body.code}; SĐT sai định dạng → ${badPhone.status} ${badPhone.body.code}. Không tạo user mới (${created2}), hoangnam@example.com vẫn 1 tài khoản.`,
  checks: { "409 EMAIL_ALREADY_REGISTERED": dupEmail.status === 409 && dupEmail.body.code === "EMAIL_ALREADY_REGISTERED",
    "409 PHONE_ALREADY_REGISTERED": dupPhone.status === 409 && dupPhone.body.code === "PHONE_ALREADY_REGISTERED",
    "400 mật khẩu không khớp": mismatch.status === 400 && /PASSWORD_MISMATCH|VALIDATION_ERROR/.test(mismatch.body.code),
    "400 mật khẩu yếu": weak.status === 400, "400 SĐT sai": badPhone.status === 400, "không tạo user": created2 === 0 && hoangnam === 1 },
  data: { dupEmail: short2(dupEmail), dupPhone: short2(dupPhone), mismatch: short2(mismatch), weak: short2(weak), badPhone: short2(badPhone), usersCreated: created2 },
  note: "Email trùng hoangnam@example.com, SĐT trùng của 001",
});

// Fixture tài khoản tạo tại quầy (PENDING_VERIFY, chưa có mật khẩu) + yêu cầu OTP đã gửi
async function counterAccount(tag, code, { expiresInMs = 5 * 60e3 } = {}) {
  const f = await fixtureMember(tag, { status: "PENDING_VERIFY", password: null });
  const v = await db.emailVerification.create({ data: { userId: f.userId, email: f.email, codeHash: digest(f.email, 1, code), generation: 1,
    expiresAt: new Date(Date.parse(T0) + expiresInMs), lastSentAt: new Date(T0), deliveryStatus: "SENT" } });
  return { ...f, v };
}

// ---- 003 ----
const C = await counterAccount("uc01-c", "246810");
const wrong = [];
for (let i = 0; i < 5; i++) wrong.push(await call("POST", "/api/auth/verify-email", { verificationId: C.v.id, code: "135791", password: PW, confirmPassword: PW }));
const right = await call("POST", "/api/auth/verify-email", { verificationId: C.v.id, code: "246810", password: PW, confirmPassword: PW });
const vC = await db.emailVerification.findUnique({ where: { id: C.v.id } });
const uC = await db.user.findUnique({ where: { id: C.userId } });
const E = await counterAccount("uc01-e", "112233");
await clock.freeze(new Date(Date.parse(T0) + 5 * 60e3).toISOString());
const exp = await call("POST", "/api/auth/verify-email", { verificationId: E.v.id, code: "112233", password: PW, confirmPassword: PW });
const uE = await db.user.findUnique({ where: { id: E.userId } });
await clock.freeze(T0);
record("TC-UC01-003", {
  actual: `Nhập sai OTP 5 lần: ${wrong.map((w) => `${w.status} ${w.body.code}`).join(", ")} (retryAt ${wrong[4].body.retryAt}); lần 6 nhập đúng mã vẫn → ${right.status} ${right.body.code}; DB failedAttempts=${vC.failedAttempts}, lockedUntil=${vC.lockedUntil?.toISOString()}, tài khoản vẫn ${uC.status}. OTP hết hạn (đúng mốc +5 phút) → ${exp.status} ${exp.body.code}, tài khoản vẫn ${uE.status}.`,
  checks: { "4 lần OTP_INVALID": wrong.slice(0, 4).every((w) => w.body.code === "OTP_INVALID"), "lần 5 OTP_LOCKED 429": wrong[4].status === 429 && wrong[4].body.code === "OTP_LOCKED",
    "khóa 15 phút": vC.lockedUntil && vC.lockedUntil.getTime() - Date.parse(T0) === 15 * 60e3, "mã đúng vẫn bị chặn": right.body.code === "OTP_LOCKED",
    "vẫn PENDING_VERIFY": uC.status === "PENDING_VERIFY", "OTP hết hạn bị từ chối": exp.status === 400 && exp.body.code === "OTP_EXPIRED" && uE.status === "PENDING_VERIFY" },
  data: { wrongAttempts: wrong.map(short2), correctAfterLock: short2(right), verification: { failedAttempts: vC.failedAttempts, lockedUntil: vC.lockedUntil }, expired: short2(exp), apiClock: T0 },
  note: `Fixture tài khoản tạo tại quầy ${C.email} / ${E.email} (PENDING_VERIFY, OTP gắn sẵn vì môi trường local không cấu hình RESEND_API_KEY)`,
  tool: "Script API + fixture EmailVerification (mã OTP biết trước, băm HMAC như backend)",
});

// ---- 004 ----
const D = await counterAccount("uc01-d", "975310");
const resend = await call("POST", "/api/auth/resend-email-otp", { verificationId: D.v.id });
const ok = await call("POST", "/api/auth/verify-email", { verificationId: D.v.id, code: "975310", password: PW, confirmPassword: PW });
const uD = await db.user.findUnique({ where: { id: D.userId } });
const vD = await db.emailVerification.findUnique({ where: { id: D.v.id } });
const reuse = await call("POST", "/api/auth/verify-email", { verificationId: D.v.id, code: "975310", password: PW, confirmPassword: PW });
const lD = await login(D.email, PW, "MOBILE");
record("TC-UC01-004", {
  actual: `Gửi lại OTP trong 60 giây → ${resend.status} ${resend.body.code} (môi trường local không có RESEND_API_KEY nên không kiểm được nhánh OTP_RESEND_TOO_SOON). Nhập OTP đúng còn hạn + đặt mật khẩu → ${ok.status}; tài khoản ${uD.status}, consumedAt ${vD.consumedAt?.toISOString()}; dùng lại mã → ${reuse.status} ${reuse.body.code ?? "(trả kết quả đã xác minh)"}; đăng nhập Mobile → ${lD.status}.`,
  checks: { "xác minh 2xx": ok.status < 300, "ACTIVE": uD.status === "ACTIVE" && !!uD.passwordHash, "đã tiêu thụ OTP": !!vD.consumedAt, "đăng nhập được": lD.status === 200,
    "không tạo phiên khi gửi lại lỗi": resend.status >= 400 },
  data: { resend: short2(resend), verify: short2(ok), reuse: short2(reuse), db: { user: uD.status, consumedAt: vD.consumedAt }, login: short2(lD) },
  note: `Fixture tài khoản tạo tại quầy ${D.email}`,
  tool: "Script API + fixture EmailVerification",
});

await done();
