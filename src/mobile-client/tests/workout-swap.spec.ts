import { expect, test, type Page } from "@playwright/test";
import { checkInFixture } from "../../backend/test/check-in-fixture";

async function login(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Email hoặc số điện thoại", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("GÓI TẬP HIỆN TẠI")).toBeVisible();
}

const exerciseId = "11111111-1111-4111-8111-111111111111";
const sessionId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const workoutExerciseId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const session = {
  id: sessionId, title: "Upper Day", performedOn: "2026-11-30", performedAt: null, status: "IN_PROGRESS", durationMinutes: 45,
  notes: null, totalVolume: 240, createdAt: "2026-11-30T01:00:00.000Z", updatedAt: "2026-11-30T02:00:00.000Z",
  exercises: [{ id: workoutExerciseId, exerciseId, exerciseName: "Bench Press", orderIndex: 0, isCompleted: false,
    sets: [{ id: "set-1", setNumber: 1, setType: "R", reps: 8, weightKg: 30, volume: 240, estimated1RM: 38, isPR: false }] }],
  newRecords: [],
};
const history = { items: [session], total: 1, page: 1, pageSize: 10, stats: { month: "2026-11", sessionsThisMonth: 1, totalMinutesThisMonth: 45, totalVolumeThisMonth: 240, currentStreakDays: 1 } };

test("UC19 swap caps suggestions and changes a saved exercise only after confirmation", async ({ page }) => {
  const f = await checkInFixture(true);
  const suggestionBodies: Record<string, unknown>[] = [];
  const replaceBodies: Record<string, unknown>[] = [];
  await page.route("**/api/workouts/my?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(history) }));
  await page.route("**/api/workouts/my/records", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route(`**/api/exercises/${exerciseId}`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
    id: exerciseId, code: "EX-1", name: "Bench Press", thumbnailUrl: null, primaryMuscle: "CHEST",
    equipment: ["BARBELL"], movementPattern: "PUSH", equipmentState: "AVAILABLE",
    secondaryMuscles: [], instructions: [], safetyNotes: [], commonMistakes: [], media: [],
    equipmentStatus: { status: "AVAILABLE", operationalCount: 1, asOf: "2026-11-30T02:00:00.000Z", instances: [{ id: "machine-1", code: "BENCH-1", name: "Ghế đẩy 1", zone: "A", status: "AVAILABLE" }] },
  }) }));
  await page.route("**/api/ai/exercise-assistant/swap-suggestions", async (route) => {
    suggestionBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    if (suggestionBodies.length === 1) {
      await route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ code: "NO_SAFE_ALTERNATIVE", message: "Không có phương án an toàn." }) });
      return;
    }
    if (suggestionBodies.length === 2) { await route.abort("failed"); return; }
    const options = [1, 2, 3, 4].map((n) => ({
      exerciseId: `swap-${n}`,
      exerciseName: `Thay thế ${n}`,
      primaryMuscle: "CHEST",
      movementPattern: "PUSH",
      equipmentCode: "DUMBBELL",
      rationale: "Tập cùng nhóm cơ ngực",
      equipmentAvailabilityNote: "Còn trống tại khu tự do",
    }));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ suggestionId: "suggestion-1", workoutSessionId: sessionId, workoutExerciseId, expiresAt: "2026-12-03T12:00:00.000Z", options }) });
  });
  await page.route(`**/api/workouts/${sessionId}/exercises/${workoutExerciseId}/replace`, async (route) => {
    replaceBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    if (replaceBodies.length === 1) { await route.abort("failed"); return; }
    const replacement = { ...session, updatedAt: "2026-11-30T03:00:00.000Z", exercises: [{ ...session.exercises[0], id: workoutExerciseId, exerciseId: "swap-1", exerciseName: "Thay thế 1" }] };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ session: replacement, replacedWorkoutExerciseId: workoutExerciseId, previousExerciseName: "Bench Press", newExerciseId: "swap-1", newExerciseName: "Thay thế 1" }) });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await expect(page.getByText("Đang tập", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Upper Day/ }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByRole("button", { name: "Không thể \/ không phù hợp tập bài này" }).click();
  await page.getByRole("checkbox", { name: /Ghế đẩy 1/ }).click();
  await page.getByRole("button", { name: "Xin gợi ý thay thế" }).click();
  await expect(page.getByText(/Không có phương án thay thế an toàn/)).toBeVisible();
  await page.getByRole("button", { name: "Muốn đổi sang bài tương đương khác" }).click();
  await page.getByRole("button", { name: "Xin gợi ý thay thế" }).click();
  await expect(page.getByText(/Mất kết nối/)).toBeVisible();
  await page.getByRole("button", { name: "Thử lại cùng yêu cầu" }).click();
  await expect(page.getByText("Thay thế 3")).toBeVisible();
  await expect(page.getByText("Thay thế 4")).toHaveCount(0);
  await expect(page.getByText(/Nhóm cơ: Ngực/).first()).toBeVisible();
  await expect(page.getByText(/Tập cùng nhóm cơ ngực/).first()).toBeVisible();
  expect(suggestionBodies[0]?.occupiedEquipmentIds).toEqual(["machine-1"]);
  expect(suggestionBodies[0]?.workoutSessionId).toBe(sessionId);
  expect(suggestionBodies[1]).toEqual(suggestionBodies[2]);
  expect(suggestionBodies[1]?.requestId).toBeTruthy();
  await page.getByRole("button", { name: "Chọn phương án này" }).first().click();
  await expect(page.getByText(/Bài “Bench Press” sẽ được thay bằng “Thay thế 1”/)).toBeVisible();
  expect(replaceBodies).toHaveLength(0);
  await page.getByRole("button", { name: "Xác nhận thay bài" }).click();
  await expect(page.getByText(/Không nhận được kết quả xác nhận/).first()).toBeVisible();
  await page.getByRole("button", { name: "Quay lại xem lựa chọn" }).click();
  await page.getByRole("button", { name: "Thử lại xác nhận cùng yêu cầu" }).click();
  await expect(page.getByLabel("Thay thế 1 hiệp 1 mức tạ kg")).toBeVisible();
  expect(replaceBodies).toHaveLength(2);
  expect(replaceBodies[0]?.requestId).toBeTruthy();
  expect(replaceBodies[0]).toEqual(replaceBodies[1]);
  expect(replaceBodies[0]?.expectedSessionUpdatedAt).toBe(session.updatedAt);
});

test("UC19 SESSION_CHANGED reloads latest completed sets and discards old suggestions", async ({ page }) => {
  const f = await checkInFixture(true);
  const freshSession = { ...session, title: "Upper Day latest", updatedAt: "2026-11-30T04:00:00.000Z", exercises: [{ ...session.exercises[0], sets: [{ ...session.exercises[0].sets[0], weightKg: 35, volume: 280 }] }] };
  await page.route("**/api/workouts/my?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(history) }));
  await page.route("**/api/workouts/my/records", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route(`**/api/exercises/${exerciseId}`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
    id: exerciseId, code: "EX-1", name: "Bench Press", thumbnailUrl: null, primaryMuscle: "CHEST", equipment: [], movementPattern: "PUSH", equipmentState: "AVAILABLE", secondaryMuscles: [], instructions: [], safetyNotes: [], commonMistakes: [], media: [], equipmentStatus: { status: "AVAILABLE", operationalCount: 0, asOf: session.updatedAt, instances: [] },
  }) }));
  await page.route("**/api/ai/exercise-assistant/swap-suggestions", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ suggestionId: "suggestion-old", workoutSessionId: sessionId, workoutExerciseId, expiresAt: "2026-12-03T12:00:00.000Z", options: [{ exerciseId: "swap-old", exerciseName: "Gợi ý cũ", primaryMuscle: "CHEST", movementPattern: "PUSH", equipmentCode: "DUMBBELL", rationale: "Lý do", equipmentAvailabilityNote: "Còn trống" }] }) }));
  await page.route(`**/api/workouts/${sessionId}/exercises/${workoutExerciseId}/replace`, (route) => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ code: "SESSION_CHANGED", message: "Buổi tập đã thay đổi." }) }));
  await page.route(`**/api/workouts/${sessionId}`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(freshSession) }));
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page.getByRole("button", { name: /Upper Day/ }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByRole("button", { name: "Không thể \/ không phù hợp tập bài này" }).click();
  await page.getByRole("button", { name: "Xin gợi ý thay thế" }).click();
  await page.getByRole("button", { name: "Chọn phương án này" }).click();
  await page.getByRole("button", { name: "Xác nhận thay bài" }).click();
  await expect(page.getByText(/Buổi tập đã thay đổi\. Đã tải dữ liệu mới/)).toBeVisible();
  await expect(page.getByLabel("Tiêu đề buổi tập")).toHaveValue("Upper Day latest");
  await expect(page.getByLabel("Bench Press hiệp 1 mức tạ kg")).toHaveValue("35");
  await expect(page.getByText("Gợi ý cũ")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Xin gợi ý thay thế" })).toBeVisible();
});

test("UC19 draft fallback replaces through the catalog picker and keeps entered sets", async ({ page }) => {
  const f = await checkInFixture(true);
  const bench = {
    id: exerciseId,
    code: "EX-1",
    name: "Bench Press",
    status: "ACTIVE",
    thumbnailUrl: null,
    primaryMuscle: "CHEST",
    secondaryMuscles: ["TRICEPS"],
    equipmentCode: "BARBELL",
    movementPattern: "PUSH",
    equipmentState: "AVAILABLE",
  };
  const replacement = { ...bench, id: "22222222-2222-4222-8222-222222222222", name: "Push-up", equipmentCode: "BODYWEIGHT" };
  await page.route("**/api/workouts/my?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...history, items: [], total: 0 }) }));
  await page.route("**/api/workouts/my/records", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route("**/api/exercises/filters", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ muscleGroups: [], equipmentCodes: [], movementPatterns: [] }) }));
  await page.route("**/api/exercises?*", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [bench, replacement], total: 2, page: 1, pageSize: 20 }) }));
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await page.getByRole("button", { name: "Chọn từ thư viện" }).click();
  await page.getByRole("button", { name: "Chọn Bench Press" }).click();
  await page.getByLabel("Bench Press hiệp 1 mức tạ kg").fill("40");
  await page.getByLabel("Bench Press hiệp 1 số lần").fill("10");
  await page.getByRole("button", { name: "Đổi bài từ thư viện (buổi nháp)" }).click();
  await page.getByRole("button", { name: "Chọn Push-up" }).click();
  await expect(page.getByText("Push-up", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Push-up hiệp 1 mức tạ kg")).toHaveValue("40");
  await expect(page.getByLabel("Push-up hiệp 1 số lần")).toHaveValue("10");
  await expect(page.getByText(/dùng AI gợi ý đổi bài thay thế/)).toBeVisible();
});

test("UC19 live integration: IN_PROGRESS session + AI swap (FAKE mode) persists replacement to PostgreSQL", async ({ page }) => {
  const f = await checkInFixture(true);
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await page.getByLabel("Tiêu đề buổi tập").fill("Live Swap Session");
  await page.getByRole("button", { name: "Đang tập", exact: true }).click();
  await page.getByRole("button", { name: "Chọn từ thư viện" }).click();
  await page.getByRole("button", { name: "Chọn Bench Press" }).click();
  await page.getByLabel("Bench Press hiệp 1 mức tạ kg").fill("60");
  await page.getByLabel("Bench Press hiệp 1 số lần").fill("8");
  await page.getByRole("button", { name: "Lưu buổi tập" }).click();
  await expect(page.getByTestId("save-result")).toContainText("Live Swap Session");

  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await expect(page.getByText("Đang tập", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Live Swap Session/ }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByRole("button", { name: "Không thể \/ không phù hợp tập bài này" }).click();
  await page.getByRole("button", { name: "Xin gợi ý thay thế" }).click();
  await expect(page.getByRole("button", { name: "Chọn phương án này" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Chọn phương án này" }).first().click();
  await page.getByRole("button", { name: "Xác nhận thay bài" }).click();
  await expect(page.getByLabel(/hiệp 1 mức tạ kg/)).not.toHaveAttribute("aria-label", /Bench Press/);
  await page.reload();
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page.getByRole("button", { name: /Live Swap Session/ }).click();
  await expect(page.getByText(/Dumbbell Chest Press|Push-up|Seated Chest Press Machine/).first()).toBeVisible();
});

test("UC19 limitationCodes prefill from current training plan and allow toggling in swap modal", async ({ page }) => {
  const f = await checkInFixture(true);
  const suggestionBodies: Record<string, unknown>[] = [];
  await page.route("**/api/workouts/my?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(history) }));
  await page.route("**/api/workouts/my/records", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route(`**/api/exercises/${exerciseId}`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
    id: exerciseId, code: "EX-1", name: "Bench Press", thumbnailUrl: null, primaryMuscle: "CHEST", equipment: [], movementPattern: "PUSH", equipmentState: "AVAILABLE", secondaryMuscles: [], instructions: [], safetyNotes: [], commonMistakes: [], media: [], equipmentStatus: { status: "AVAILABLE", operationalCount: 0, asOf: session.updatedAt, instances: [] },
  }) }));
  await page.route("**/api/ai/training-plans/my/current", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      plan: {
        id: "plan-1",
        draftId: "draft-1",
        version: 1,
        goal: "MUSCLE_GAIN",
        daysPerWeek: 3,
        availableDays: ["MON", "WED", "FRI"],
        sessionMinutes: 45,
        healthDisclosure: { status: "HAS_LIMITATIONS", limitationCodes: ["KNEE_PAIN"] },
        days: [],
        validationWarnings: [],
        appliedAt: session.updatedAt,
      },
    }),
  }));
  await page.route("**/api/ai/exercise-assistant/swap-suggestions", async (route) => {
    suggestionBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      suggestionId: "sug-lim", workoutSessionId: sessionId, workoutExerciseId, expiresAt: "2026-12-03T12:00:00.000Z",
      options: [{ exerciseId: "opt-1", exerciseName: "Thay thế an toàn", primaryMuscle: "CHEST", movementPattern: "PUSH", equipmentCode: "DUMBBELL", rationale: "An toàn", equipmentAvailabilityNote: "Còn trống" }],
    }) });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page.getByRole("button", { name: /Upper Day/ }).click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByRole("button", { name: "Không thể \/ không phù hợp tập bài này" }).click();
  await expect(page.getByRole("checkbox", { name: "Đau gối", exact: true })).toBeChecked();
  await page.getByRole("checkbox", { name: "Đau vai", exact: true }).click();
  await page.getByRole("button", { name: "Xin gợi ý thay thế" }).click();
  await expect(page.getByText("Thay thế an toàn")).toBeVisible();
  expect(suggestionBodies[0]?.limitationCodes).toEqual(["KNEE_PAIN", "SHOULDER_PAIN"]);
});
