// 4 ca UC10 (Quản lý thiết bị phòng tập) — thiết kế mới đợt 1 PA5.
// Ghi chú: build 965648d dùng trạng thái OPERATIONAL (file giao gọi là AVAILABLE).
import { call, clock, db, done, fixtureMember, login, mustLogin, record, short, short2, FIX_PASSWORD } from "./lib.mjs";

await clock.reset();
const admin = await mustLogin("admin@fithub.vn");
const s = short();
const zone = `QA PA5 Khu ${s}`;
const history = async (id) => (await db.equipmentHistory.findMany({ where: { equipmentId: id }, orderBy: { createdAt: "asc" } })).map((h) => `${h.action}:${h.fromStatus ?? "-"}→${h.toStatus}`);

// ---- 001 ----
const c1 = await call("POST", "/api/equipments", { name: `Máy chạy bộ QA PA5 ${s}`, category: "CARDIO", zone, purchasedAt: "2026-01-15", warrantyUntil: "2028-01-15" }, admin);
const list = await call("GET", `/api/equipments?category=CARDIO&zone=${encodeURIComponent(zone)}&q=${encodeURIComponent(c1.body.code)}`, undefined, admin);
const e1 = await db.equipment.findUnique({ where: { id: c1.body.id } });
record("TC-UC10-001", {
  actual: `Thêm thiết bị CARDIO → ${c1.status}, mã ${c1.body.code}, QR "${e1?.qrCodePayload}", trạng thái ${c1.body.status}; lọc nhóm CARDIO + khu + tìm theo mã → ${list.status}, ${list.body.items?.length} dòng đúng thiết bị (${list.body.items?.[0]?.id === c1.body.id}).`,
  checks: { "201": c1.status === 201, "mã EQ-CARDIO-": /^EQ-CARDIO-\d+$/.test(c1.body.code ?? ""), "QR tĩnh": e1?.qrCodePayload === `FITHUB://EQUIPMENT/${c1.body.code}`,
    "lọc/tìm đúng": list.body.items?.length === 1 && list.body.items[0].id === c1.body.id },
  data: { create: short2(c1), db: e1, search: short2(list) }, note: `Thiết bị mới, khu "${zone}"`,
});

// ---- 002 ----
const id = c1.body.id;
const emptyName = await call("PATCH", `/api/equipments/${id}`, { name: "  " }, admin);
const badDates = await call("PATCH", `/api/equipments/${id}`, { purchasedAt: "2026-06-01", warrantyUntil: "2026-05-31" }, admin);
const code = await call("PATCH", `/api/equipments/${id}`, { code: "EQ-HACK-999", name: "Máy mới" }, admin);
const e2 = await db.equipment.findUnique({ where: { id } });
record("TC-UC10-002", {
  actual: `Tên rỗng → ${emptyName.status} ${emptyName.body.code} (fieldErrors: ${Object.keys(emptyName.body.fieldErrors ?? {})}); warrantyUntil < purchasedAt → ${badDates.status} ${badDates.body.code} (fieldErrors: ${Object.keys(badDates.body.fieldErrors ?? {})}); sửa trường code → ${code.status} ${code.body.code}; DB: mã ${e2.code}, tên "${e2.name}".`,
  checks: { "tên rỗng 400": emptyName.status === 400 && emptyName.body.code === "VALIDATION_ERROR", "ngày ngược 400": badDates.status === 400 && badDates.body.code === "VALIDATION_ERROR",
    "IMMUTABLE_FIELD": code.status === 400 && code.body.code === "IMMUTABLE_FIELD", "mã giữ nguyên": e2.code === c1.body.code && e2.name === e1.name },
  data: { emptyName: short2(emptyName), reversedDates: short2(badDates), mutateCode: short2(code), db: { code: e2.code, name: e2.name, warrantyUntil: e2.warrantyUntil } }, note: `Thiết bị ${c1.body.code}`,
});

// ---- 003 ----
const inc = await call("POST", `/api/equipments/${id}/incidents`, { description: "QA PA5 — băng tải trượt, kêu to", severity: "HIGH" }, admin);
const mid = await db.equipment.findUnique({ where: { id } });
const res = await call("POST", `/api/equipments/${id}/resolve-maintenance`, { resolutionNote: "QA PA5 — đã thay dây curoa, chạy thử ổn" }, admin);
const e3 = await db.equipment.findUnique({ where: { id }, include: { incidents: true } });
const h3 = await history(id);
record("TC-UC10-003", {
  actual: `Ghi nhận sự cố (Admin) → ${inc.status}; thiết bị OPERATIONAL → ${mid.status}; hoàn tất bảo trì kèm ghi chú → ${res.status}; thiết bị → ${e3.status}, sự cố ${e3.incidents[0]?.status} (ghi chú "${e3.incidents[0]?.resolutionNote}"); EquipmentHistory: ${h3.join(", ")}.`,
  checks: { "báo hỏng 201": inc.status === 201 && mid.status === "OUT_OF_ORDER", "hoàn tất 200": res.status === 200, "về OPERATIONAL": e3.status === "OPERATIONAL",
    "sự cố RESOLVED": e3.incidents[0]?.status === "RESOLVED", "có lịch sử": h3.some((x) => x.includes("OUT_OF_ORDER")) && h3.at(-1).endsWith("OPERATIONAL") },
  data: { incident: short2(inc), statusAfterIncident: mid.status, resolve: short2(res), db: { status: e3.status, incidents: e3.incidents }, history: h3 }, note: `Thiết bị ${c1.body.code}`,
});

// ---- 004 ----
const ret = await call("POST", `/api/equipments/${id}/retire`, { reason: "QA PA5 — thanh lý do hết khấu hao" }, admin);
const edit = await call("PATCH", `/api/equipments/${id}`, { name: "Sửa sau thanh lý" }, admin);
const inc2 = await call("POST", `/api/equipments/${id}/incidents`, { description: "Báo hỏng sau thanh lý", severity: "LOW" }, admin);
const M = await fixtureMember("uc10-m");
const mTok = (await login(M.email, FIX_PASSWORD, "MOBILE")).token;
const tTok = await mustLogin("trainer@fithub.vn");
const byMember = await call("POST", "/api/equipments", { name: "Thiết bị trái phép", category: "CARDIO", zone }, mTok);
const byTrainerEdit = await call("PATCH", `/api/equipments/${id}`, { name: "PT sửa" }, tTok);
const byTrainerCreate = await call("POST", "/api/equipments", { name: "PT tạo", category: "CARDIO", zone }, tTok);
const e4 = await db.equipment.findUnique({ where: { id } });
record("TC-UC10-004", {
  actual: `Ngưng sử dụng kèm lý do → ${ret.status}, trạng thái ${ret.body.status}, lịch sử mới nhất ${ret.body.history?.[0]?.action}; sửa sau đó → ${edit.status} ${edit.body.code}; báo hỏng → ${inc2.status} ${inc2.body.code}; MEMBER tạo thiết bị → ${byMember.status}; TRAINER tạo → ${byTrainerCreate.status}, sửa → ${byTrainerEdit.status}; DB: ${e4.status}, tên "${e4.name}".`,
  checks: { "RETIRED": ret.status === 200 && e4.status === "RETIRED", "sửa bị chặn": edit.status === 409 && edit.body.code === "EQUIPMENT_RETIRED", "báo hỏng bị chặn": inc2.status === 409 && inc2.body.code === "EQUIPMENT_RETIRED",
    "member 403": byMember.status === 403, "trainer 403": byTrainerCreate.status === 403 && byTrainerEdit.status === 403, "tên không đổi": e4.name === e1.name },
  data: { retire: short2(ret), editRetired: short2(edit), incidentRetired: short2(inc2), memberCreate: short2(byMember), trainerCreate: short2(byTrainerCreate), trainerEdit: short2(byTrainerEdit) },
  note: `Thiết bị ${c1.body.code}; hội viên fixture ${M.code}; trainer@fithub.vn`,
});

await done();
