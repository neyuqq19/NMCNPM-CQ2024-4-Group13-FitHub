// 4 ca UC13 (Ghi nhật ký tập luyện) — thiết kế mới đợt 1 PA5.
import { call, clock, db, done, fixtureMember, login, record, short2, vnDay, FIX_PASSWORD } from "./lib.mjs";

await clock.reset();
const d = (n) => vnDay(new Date(), n);
const A = await fixtureMember("uc13-a"), B = await fixtureMember("uc13-b");
const ta = (await login(A.email, FIX_PASSWORD, "MOBILE")).token;
const tb = (await login(B.email, FIX_PASSWORD, "MOBILE")).token;
const squat = (sets, performedOn, title = "Leg Day QA PA5") => ({ title, performedOn, durationMinutes: 45,
  exercises: [{ exerciseName: "Back Squat", sets: sets.map(([setType, weightKg, reps]) => ({ setType, weightKg, reps })) }] });
const recs = async (t) => (await call("GET", "/api/workouts/my/records", undefined, t)).body;
const sessions = () => db.workoutSession.count({ where: { memberId: A.memberId } });

// ---- 001 ----
const s1 = await call("POST", "/api/workouts", squat([["W", 60, 10], ["R", 80, 10]], d(-3)), ta);
const [w1, r1] = s1.body.exercises?.[0]?.sets ?? [];
const pr1 = await recs(ta);
const reload1 = await call("GET", `/api/workouts/${s1.body.id}`, undefined, ta);
record("TC-UC13-001", {
  actual: `Tạo buổi tập (W 60kg×10, R 80kg×10) → ${s1.status}, tổng volume ${s1.body.totalVolume}; hiệp W: 1RM ${w1?.estimated1RM}, hiệp R: 1RM ${r1?.estimated1RM}, isPR ${r1?.isPR}; kỷ lục: ${pr1.length} bản ghi ${pr1[0]?.oneRepMax} kg (baseline=${pr1[0]?.isBaseline}); tải lại → ${reload1.status}, volume ${reload1.body.totalVolume}, ${reload1.body.exercises?.[0]?.sets?.length} hiệp.`,
  checks: { "201": s1.status === 201, "volume 1400": s1.body.totalVolume === 1400, "W không tính 1RM": w1?.estimated1RM === null, "Epley 106.67": r1?.estimated1RM === 106.67,
    "baseline": pr1.length === 1 && pr1[0].oneRepMax === 106.67 && pr1[0].isBaseline === true, "tải lại giữ nguyên": reload1.status === 200 && reload1.body.totalVolume === 1400 },
  data: { create: short2(s1), records: pr1, reload: short2(reload1) }, note: `Hội viên fixture ${A.code}, ngày tập ${d(-3)}`,
});

// ---- 002 ----
const s2 = await call("POST", "/api/workouts", squat([["R", 90, 10]], d(-2)), ta);
const pr2 = await recs(ta);
const s2b = await call("POST", "/api/workouts", { title: "Không tính PR", performedOn: d(-1), exercises: [{ exerciseName: "Back Squat", sets: [
  { setType: "W", weightKg: 150, reps: 5 }, { setType: "D", weightKg: 140, reps: 6 }, { setType: "F", weightKg: 160, reps: 3 }, { setType: "R", weightKg: 0, reps: 20 }] }] }, ta);
const pr2b = await recs(ta);
const anyPr = (s2b.body.exercises ?? []).flatMap((e) => e.sets).some((x) => x.isPR || x.estimated1RM !== null);
record("TC-UC13-002", {
  actual: `Buổi 2 (R 90kg×10) → ${s2.status}, 1RM ${s2.body.exercises?.[0]?.sets?.[0]?.estimated1RM}, newRecords ${JSON.stringify(s2.body.newRecords)}; /records → ${pr2[0]?.oneRepMax} kg (isPR=${pr2[0]?.isPR}). Buổi 3 (W 150×5, D 140×6, F 160×3, R 0kg×20) → ${s2b.status}, có hiệp được tính 1RM/PR = ${anyPr}, newRecords ${JSON.stringify(s2b.body.newRecords)}; /records vẫn ${pr2b[0]?.oneRepMax} kg.`,
  checks: { "1RM 120": s2.body.exercises?.[0]?.sets?.[0]?.estimated1RM === 120, "PR mới": pr2[0]?.oneRepMax === 120 && pr2[0]?.isPR === true && s2.body.newRecords?.length === 1,
    "W/D/F/0kg không tính": s2b.status === 201 && !anyPr && (s2b.body.newRecords ?? []).length === 0, "PR giữ 120": pr2b[0]?.oneRepMax === 120 },
  data: { second: short2(s2), recordsAfterSecond: pr2, nonRecordSession: short2(s2b), recordsAfterThird: pr2b }, note: `Hội viên fixture ${A.code}`,
});

// ---- 003 ----
const n0 = await sessions();
const empty = await call("POST", "/api/workouts", { title: "Rỗng", performedOn: d(-1), exercises: [] }, ta);
const noSets = await call("POST", "/api/workouts", { title: "0 hiệp", performedOn: d(-1), exercises: [{ exerciseName: "Back Squat", sets: [] }] }, ta);
const reps0 = await call("POST", "/api/workouts", squat([["R", 80, 0]], d(-1)), ta);
const negW = await call("POST", "/api/workouts", squat([["R", -5, 10]], d(-1)), ta);
const future = await call("POST", "/api/workouts", squat([["R", 80, 10]], d(2)), ta);
const n1 = await sessions();
const fe = (r) => Object.keys(r.body.fieldErrors ?? {}).join(",") || "—";
record("TC-UC13-003", {
  actual: `0 bài tập → ${empty.status} ${empty.body.code}; 0 hiệp → ${noSets.status} ${noSets.body.code}; reps = 0 → ${reps0.status} ${reps0.body.code} (fieldErrors: ${fe(reps0)}); weightKg = -5 → ${negW.status} ${negW.body.code} (fieldErrors: ${fe(negW)}); ngày tập tương lai ${d(2)} → ${future.status} ${future.body.code} (fieldErrors: ${fe(future)}); số buổi trong DB ${n0} → ${n1}.`,
  checks: { "rỗng EMPTY_WORKOUT_SESSION": empty.status === 400 && empty.body.code === "EMPTY_WORKOUT_SESSION", "0 hiệp bị chặn": noSets.status === 400,
    "reps 0 400": reps0.status === 400 && reps0.body.code === "VALIDATION_ERROR", "cân âm 400": negW.status === 400 && negW.body.code === "VALIDATION_ERROR",
    "ngày tương lai 400": future.status === 400, "có fieldErrors": [reps0, negW, future].every((r) => r.body.fieldErrors && Object.keys(r.body.fieldErrors).length > 0), "không lưu rác": n1 === n0 },
  data: { empty: short2(empty), noSets: short2(noSets), repsZero: short2(reps0), negativeWeight: short2(negW), futureDate: short2(future), sessions: { before: n0, after: n1 } },
  note: `Hội viên fixture ${A.code}`,
});

// ---- 004 ----
const ed = await call("PUT", `/api/workouts/${s2.body.id}`, squat([["R", 85, 10], ["W", 50, 10]], d(-2), "Đã sửa"), ta);
const pr4a = await recs(ta);
const del = await call("DELETE", `/api/workouts/${s1.body.id}`, undefined, ta);
const pr4b = await recs(ta);
const gone = await call("GET", `/api/workouts/${s1.body.id}`, undefined, ta);
const other = await call("GET", `/api/workouts/${s2.body.id}`, undefined, tb);
const otherPut = await call("PUT", `/api/workouts/${s2.body.id}`, squat([["R", 10, 5]], d(-2)), tb);
record("TC-UC13-004", {
  actual: `Sửa buổi 2 thành R 85×10 + W 50×10 → ${ed.status}, volume ${ed.body.totalVolume}, isPR ${ed.body.exercises?.[0]?.sets?.[0]?.isPR}; kỷ lục tính lại 120 → ${pr4a[0]?.oneRepMax} kg (isPR=${pr4a[0]?.isPR}, baseline=${pr4a[0]?.isBaseline}); xóa buổi 1 → ${del.status}, kỷ lục tính lại ${pr4b[0]?.oneRepMax} kg (phiên ${pr4b[0]?.sessionId === s2.body.id ? "buổi 2" : pr4b[0]?.sessionId}); GET buổi đã xóa → ${gone.status}; hội viên khác GET → ${other.status} ${other.body.code}, PUT → ${otherPut.status} ${otherPut.body.code}.`,
  checks: { "sửa 200 volume 1350": ed.status === 200 && ed.body.totalVolume === 1350, "PR tính lại 120 → 113.33 sau khi sửa": pr4a.length === 1 && pr4a[0]?.oneRepMax === 113.33 && pr4a[0]?.sessionId === s2.body.id, "xóa 200": del.status === 200,
    "PR tính lại 113.33": pr4b[0]?.oneRepMax === 113.33, "đã xóa 404": gone.status === 404, "người khác 403": other.status === 403 && other.body.code === "FORBIDDEN" && otherPut.status === 403 },
  data: { edit: short2(ed), recordsAfterEdit: pr4a, delete: short2(del), recordsAfterDelete: pr4b, getDeleted: short2(gone), otherMemberGet: short2(other), otherMemberPut: short2(otherPut) },
  note: `Hội viên fixture ${A.code}, hội viên khác ${B.code}`,
  tool: "Script API + Prisma (đồng hồ nghỉ Rest Timer là phần UI Mobile, kiểm riêng bằng ảnh)",
});

await done();
