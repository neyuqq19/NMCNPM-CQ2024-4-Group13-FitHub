// 4 ca UC16 (Thông báo nhắc lịch PT, nhắc hạn gói, In-App Inbox) — thiết kế mới đợt 1 PA5.
// Chạy theo thứ tự 002 → 003 → 001 → 004 trên cùng hội viên M để hộp thư có dữ liệu thật do bộ quét sinh ra.
import { call, clock, db, done, fixtureMember, login, mustLogin, record, short2, uuid, vnDay, vnTime, FIX_PASSWORD } from "./lib.mjs";

await clock.reset();
const admin = await mustLogin("admin@fithub.vn");
const H = 3600e3;
const M = await fixtureMember("uc16-m");
let mt = (await login(M.email, FIX_PASSWORD, "MOBILE")).token;
// Gói GYM06 qua API (đăng ký + thu tiền) để hệ thống tự lập lịch nhắc hạn
const gym06 = await db.package.findUniqueOrThrow({ where: { code: "GYM06" } });
const reg = await call("POST", `/api/members/${M.memberId}/memberships`, { requestId: uuid(), packageId: gym06.id, startsOn: vnDay(), expectedPrice: Number(gym06.price) }, admin);
const conf = await call("POST", `/api/payments/${reg.body.id}/confirm`, { idempotencyKey: uuid(), amount: Number(gym06.price), method: "CASH" }, admin);
const membership = await db.membership.findFirst({ where: { memberId: M.memberId, status: "ACTIVE" } });
// PT fixture + ca cách hiện tại 3 ngày
const P = await fixtureMember("uc16-pt", { role: "TRAINER" });
const pt = await db.trainerProfile.findUnique({ where: { userId: P.userId } });
const start = new Date(vnTime(vnDay(new Date(), 3), "09:00"));
const slot = await db.workingSlot.create({ data: { trainerId: pt.id, workDate: new Date(vnDay(new Date(), 3) + "T00:00:00Z"), startTime: start, endTime: new Date(start.getTime() + H) } });
const book = await call("POST", "/api/appointments", { slotId: slot.id }, mt);
const apId = book.body.appointment?.id;
const notes = (userId, sourceId) => db.notification.findMany({ where: { recipientId: userId, ...(sourceId ? { sourceId } : {}) }, orderBy: { createdAt: "asc" }, select: { type: true, title: true, createdAt: true, reminder: { select: { reminderType: true } } } });
const dispatch = (now) => call("POST", "/api/notifications/dispatch-due", { now }, admin);

// ---- 002 ----
const rems = await db.reminder.findMany({ where: { sourceId: apId }, select: { recipientId: true, reminderType: true, scheduledAt: true, status: true } });
const d24 = await dispatch(new Date(start.getTime() - 24 * H).toISOString());
const after24 = { member: await notes(M.userId, apId), pt: await notes(P.userId, apId) };
const d2 = await dispatch(new Date(start.getTime() - 2 * H).toISOString());
const after2 = { member: await notes(M.userId, apId), pt: await notes(P.userId, apId) };
const types = (l) => l.map((n) => n.reminder?.reminderType).join("+");
record("TC-UC16-002", {
  actual: `Đặt lịch PT ${start.toISOString()} → ${book.status}; hệ thống lập ${rems.length} lịch nhắc (${rems.map((r) => r.reminderType).join(", ")}). Admin quét dispatch-due tại mốc −24h → ${d24.status} (sent ${d24.body.sent}); hội viên ${after24.member.length} thông báo [${types(after24.member)}], PT ${after24.pt.length} [${types(after24.pt)}]. Quét tại mốc −2h → ${d2.status} (sent ${d2.body.sent}); hội viên ${after2.member.length} [${types(after2.member)}], PT ${after2.pt.length} [${types(after2.pt)}]; tiêu đề: "${after2.member[1]?.title}".`,
  checks: { "đặt lịch 201": book.status === 201, "4 lịch nhắc (2 người × 24h/2h)": rems.length === 4,
    "mốc 24h đúng người": after24.member.length === 1 && after24.pt.length === 1 && types(after24.member) === "PT_REMINDER_24H",
    "mốc 2h đúng người": after2.member.length === 2 && after2.pt.length === 2 && types(after2.member) === "PT_REMINDER_24H+PT_REMINDER_2H" },
  data: { register: short2(reg), confirm: short2(conf), book: short2(book), reminders: rems, dispatch24h: short2(d24), after24, dispatch2h: short2(d2), after2 },
  note: `Hội viên fixture ${M.code} (GYM06 mua qua API), PT fixture ${pt.trainerCode}, ca ${start.toISOString()}`,
  tool: "Script API (dispatch-due với tham số now) + Prisma",
});

// ---- 003 ----
const exp = await db.reminder.findMany({ where: { sourceId: membership.id }, select: { reminderType: true, scheduledAt: true, status: true } });
const at7 = exp.find((r) => r.reminderType === "PACKAGE_EXPIRY_7D")?.scheduledAt;
const first = await dispatch(new Date(at7.getTime() + 60e3).toISOString());
const n1 = await notes(M.userId, membership.id);
const second = await dispatch(new Date(at7.getTime() + 120e3).toISOString());
const n2 = await notes(M.userId, membership.id);
const at3 = exp.find((r) => r.reminderType === "PACKAGE_EXPIRY_3D")?.scheduledAt;
const third = await dispatch(new Date(at3.getTime() + 60e3).toISOString());
const fourth = await dispatch(new Date(at3.getTime() + 120e3).toISOString());
const n3 = await notes(M.userId, membership.id);
record("TC-UC16-003", {
  actual: `Gói ${membership.code} hết trước ${membership.endsBefore.toISOString().slice(0, 10)}; lịch nhắc ${exp.map((r) => `${r.reminderType}@${r.scheduledAt.toISOString()}`).join(", ")}. Mốc 7 ngày: quét lần 1 → sent ${first.body.sent}, hội viên có ${n1.length} thông báo nhắc hạn; quét lần 2 liền sau → sent ${second.body.sent}, vẫn ${n2.length}. Mốc 3 ngày: lần 1 sent ${third.body.sent}, lần 2 sent ${fourth.body.sent}; tổng ${n3.length} thông báo [${types(n3)}].`,
  checks: { "có 2 lịch nhắc 7d/3d": exp.length === 2, "lần 1 sinh 1": n1.length === 1 && types(n1) === "PACKAGE_EXPIRY_7D", "lần 2 không trùng (7d)": n2.length === 1,
    "3d không trùng": n3.length === 2 && types(n3) === "PACKAGE_EXPIRY_7D+PACKAGE_EXPIRY_3D" },
  data: { reminders: exp, first: short2(first), second: short2(second), third: short2(third), fourth: short2(fourth), notifications: n3 },
  note: `Hội viên fixture ${M.code}, gói GYM06 ${membership.code}`, tool: "Script API (dispatch-due với tham số now) + Prisma",
});

// ---- 001 ----
mt = (await login(M.email, FIX_PASSWORD, "MOBILE")).token;
const list = await call("GET", "/api/notifications/my", undefined, mt);
const items = list.body.items ?? [];
const sorted = items.every((x, i) => i === 0 || Date.parse(items[i - 1].createdAt) >= Date.parse(x.createdAt));
const target = items[0];
const read = await call("PATCH", `/api/notifications/${target.id}/read`, undefined, mt);
const reload = await call("GET", "/api/notifications/my", undefined, mt);
const all = await call("POST", "/api/notifications/read-all", undefined, mt);
const reload2 = await call("GET", "/api/notifications/my", undefined, mt);
record("TC-UC16-001", {
  actual: `Mở hộp thư → ${list.status}, ${items.length} thông báo, mới nhất trước (${sorted}), unreadCount ${list.body.unreadCount}; đọc 1 thông báo → ${read.status}; tải lại unreadCount ${reload.body.unreadCount}, thông báo đó isRead=${reload.body.items?.find((x) => x.id === target.id)?.isRead}; "Đọc tất cả" → ${all.status}; tải lại unreadCount ${reload2.body.unreadCount}.`,
  checks: { "danh sách": list.status === 200 && items.length === 4, "mới nhất trước": sorted, "giảm 1": reload.body.unreadCount === list.body.unreadCount - 1,
    "giữ sau tải lại": reload.body.items?.find((x) => x.id === target.id)?.isRead === true, "đọc tất cả = 0": all.status < 300 && reload2.body.unreadCount === 0 },
  data: { list: short2(list), markRead: short2(read), reload: short2(reload), readAll: short2(all), reloadAfterAll: short2(reload2) },
  note: `Hội viên fixture ${M.code} (4 thông báo do bộ quét sinh ở 002/003)`, tool: "Script API (màn hình NotificationInboxPanel không chụp lại ở đợt này)",
});

// ---- 004 ----
const A = await fixtureMember("uc16-a");
const at = (await login(A.email, FIX_PASSWORD, "MOBILE")).token;
const mNote = await db.notification.findFirst({ where: { recipientId: M.userId }, orderBy: { createdAt: "asc" } });
await db.notification.update({ where: { id: mNote.id }, data: { isRead: false, readAt: null } }); // đặt lại chưa đọc để kiểm không bị đổi
const steal = await call("PATCH", `/api/notifications/${mNote.id}/read`, undefined, at);
const still = await db.notification.findUnique({ where: { id: mNote.id } });
const badPlatform = await call("POST", "/api/notifications/devices", { deviceId: uuid(), platform: "TV", pushToken: "qa-pa5-token" }, at);
const okDevice = await call("POST", "/api/notifications/devices", { deviceId: uuid(), platform: "MOBILE", pushToken: "qa-pa5-token" }, at);
record("TC-UC16-004", {
  actual: `Hội viên A đánh dấu đã đọc thông báo của hội viên M → ${steal.status} ${steal.body.code}; thông báo của M vẫn chưa đọc (isRead=${still.isRead}); đăng ký thiết bị platform "TV" → ${badPlatform.status} ${badPlatform.body.code}; platform MOBILE hợp lệ → ${okDevice.status}.`,
  checks: { "403/404": [403, 404].includes(steal.status), "không đổi trạng thái": still.isRead === false, "platform sai 400 VALIDATION_ERROR": badPlatform.status === 400 && badPlatform.body.code === "VALIDATION_ERROR" },
  data: { markOthers: short2(steal), victimNotification: { id: still.id, isRead: still.isRead }, badPlatform: short2(badPlatform), goodPlatform: short2(okDevice) },
  note: `Hội viên A fixture ${A.code}, hội viên M ${M.code}`,
});

await done();
