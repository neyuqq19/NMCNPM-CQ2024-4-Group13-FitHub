// UC12 (Ticket 01) — Exercise Library list, search, filters, pagination & error/empty states.
import { test, expect, type Page } from "@playwright/test";
import { checkInFixture } from "../../backend/test/check-in-fixture";

async function login(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Email hoặc số điện thoại", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("GÓI TẬP HIỆN TẠI")).toBeVisible();
}

const FILTERS = {
  muscleGroups: [
    { code: "CHEST", label: "Ngực" },
    { code: "LEGS", label: "Chân" },
  ],
  equipment: [
    { code: "BARBELL", label: "Đòn tạ" },
    { code: "DUMBBELL", label: "Tạ đơn" },
  ],
  movementTypes: [
    { code: "PUSH", label: "Đẩy" },
    { code: "SQUAT", label: "Squat" },
  ],
};

const BENCH = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "EX-0001",
  name: "Bench Press Tạ Đòn",
  thumbnailUrl: null,
  primaryMuscleGroup: { code: "CHEST", label: "Ngực" },
  equipment: [{ code: "BARBELL", label: "Đòn tạ" }],
  movementType: { code: "PUSH", label: "Đẩy" },
  equipmentState: "AVAILABLE",
};

const SQUAT = {
  id: "22222222-2222-4222-8222-222222222222",
  code: "EX-0002",
  name: "Back Squat",
  thumbnailUrl: null,
  primaryMuscleGroup: { code: "LEGS", label: "Chân" },
  equipment: [{ code: "BARBELL", label: "Đòn tạ" }],
  movementType: { code: "SQUAT", label: "Squat" },
  equipmentState: "AVAILABLE",
};

test("UC12 list: filters from API, pagination resets on filter change, stale response ignored, empty vs no-match", async ({
  page,
}) => {
  const f = await checkInFixture(true);
  const seenPages: Array<{ page: string | null; muscleGroup: string | null; query: string | null }> = [];

  await page.route("**/api/exercises/filters", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FILTERS) }),
  );

  await page.route("**/api/exercises?*", async (route) => {
    const url = new URL(route.request().url());
    const q = url.searchParams.get("query") || "";
    const mg = url.searchParams.get("muscleGroup") || "";
    const p = url.searchParams.get("page") || "1";
    seenPages.push({ page: p, muscleGroup: mg || null, query: q || null });

    if (mg === "CHEST") {
      // Simulate slow first filter response to verify stale cancellation when user switches to LEGS.
      await new Promise((r) => setTimeout(r, 450));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [BENCH], total: 1, page: 1, pageSize: 20 }),
      });
      return;
    }
    if (mg === "LEGS" && q === "none") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [], total: 0, page: 1, pageSize: 20 }),
      });
      return;
    }
    if (mg === "LEGS") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [SQUAT], total: 1, page: 1, pageSize: 20 }),
      });
      return;
    }
    if (p === "2") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [SQUAT], total: 2, page: 2, pageSize: 20 }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [BENCH], total: 2, page: 1, pageSize: 20 }),
    });
  });

  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Thư viện bài tập" }).click();
  await expect(page.getByText("Thư viện bài tập", { exact: true })).toBeVisible();

  await expect(page.getByText("Bench Press Tạ Đòn")).toBeVisible();
  await page.getByRole("button", { name: "Tải thêm" }).click();
  await expect(page.getByText("Back Squat")).toBeVisible();

  // Select CHEST (slow), immediately switch to LEGS -> page resets to 1 and slow CHEST must not win.
  await page.getByRole("button", { name: "Ngực", exact: true }).click();
  await page.getByRole("button", { name: "Chân", exact: true }).click();
  await expect(page.getByText("Back Squat")).toBeVisible();
  await page.waitForTimeout(550);
  await expect(page.getByText("Back Squat")).toBeVisible();
  await expect(page.getByText("Bench Press Tạ Đòn")).toHaveCount(0);
  expect(seenPages.at(-1)?.page).toBe("1");

  // Search with no match -> distinct message from empty catalog, and clear filters restores list.
  await page.getByLabel("Tìm kiếm bài tập").fill("none");
  await expect(page.getByText(/Không tìm thấy bài tập phù hợp/)).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page.getByText("Bench Press Tạ Đòn")).toBeVisible();
});

test("UC12 list: empty catalog vs unintegrated 404 vs network retry", async ({ page }) => {
  const f = await checkInFixture(true);
  await page.route("**/api/exercises/filters", (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "Not Found" }) }),
  );
  await page.route("**/api/exercises?*", (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "Not Found" }) }),
  );

  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Thư viện bài tập" }).click();
  await expect(page.getByText(/chưa tích hợp/i)).toBeVisible();

  // Switch to empty catalog response and retry.
  await page.unroute("**/api/exercises/filters");
  await page.unroute("**/api/exercises?*");
  await page.route("**/api/exercises/filters", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FILTERS) }),
  );
  await page.route("**/api/exercises?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], total: 0, page: 1, pageSize: 20 }),
    }),
  );
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByText(/Thư viện bài tập hiện chưa có bài nào/)).toBeVisible();
});

test("UC12 detail: instructions, inline video & media fallback, equipment status asOf, null history, 404 & filter preserved", async ({
  page,
}) => {
  const f = await checkInFixture(true);
  await page.route("**/api/exercises/filters", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FILTERS) }),
  );
  await page.route("**/api/exercises?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [BENCH, SQUAT], total: 2, page: 1, pageSize: 20 }),
    }),
  );
  await page.route(`**/api/exercises/${BENCH.id}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...BENCH,
        summary: "Bài tập đẩy tạ đòn nằm ghế phẳng phát triển cơ ngực.",
        secondaryMuscleGroups: [{ code: "TRICEPS", label: "Tay sau" }],
        instructions: ["Nằm chắc trên ghế, hai chân đặt vững trên sàn.", "Hạ tạ có kiểm soát xuống giữa ngực rồi đẩy lên."],
        safetyNotes: ["Không khóa cứng khớp khuỷu tay."],
        commonMistakes: ["Nhấc mông khỏi ghế khi đẩy nặng."],
        media: [
          { type: "IMAGE", url: "https://invalid.example.invalid/broken.png" },
          { type: "VIDEO", url: "https://invalid.example.invalid/demo.mp4", thumbnailUrl: null },
        ],
        equipmentStatus: {
          status: "OPERATIONAL",
          operationalCount: 2,
          asOf: "2026-11-30T08:00:00.000Z",
        },
        memberHistory: null,
      }),
    }),
  );
  await page.route(`**/api/exercises/${SQUAT.id}`, (route) =>
    route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ code: "EXERCISE_NOT_FOUND", message: "Bài tập không còn tồn tại hoặc đã lưu trữ." }),
    }),
  );

  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Thư viện bài tập" }).click();
  await page.getByLabel("Tìm kiếm bài tập").fill("Bench");
  await expect(page.getByText("Bench Press Tạ Đòn")).toBeVisible();

  await page.getByRole("button", { name: /Bench Press Tạ Đòn/ }).click();
  await expect(page.getByText("Bài tập đẩy tạ đòn nằm ghế phẳng phát triển cơ ngực.")).toBeVisible();
  await expect(page.getByText("Tay sau")).toBeVisible();
  await expect(page.getByText("Hạ tạ có kiểm soát xuống giữa ngực rồi đẩy lên.")).toBeVisible();
  await expect(page.getByText("Không khóa cứng khớp khuỷu tay.")).toBeVisible();
  await expect(page.getByText("Nhấc mông khỏi ghế khi đẩy nặng.")).toBeVisible();
  await expect(page.getByText(/OPERATIONAL.*2/)).toBeVisible();
  await expect(page.getByText(/Cập nhật lúc/)).toBeVisible();
  await expect(page.getByText("Chưa có lịch sử tập bài này")).toBeVisible();

  // Close detail: search query must remain preserved.
  await page.getByRole("button", { name: "Đóng chi tiết" }).click();
  await expect(page.getByLabel("Tìm kiếm bài tập")).toHaveValue("Bench");

  // Archived/not found exercise shows clear message and allows returning to list.
  await page.getByRole("button", { name: /Back Squat/ }).click();
  await expect(page.getByText(/Bài tập không còn tồn tại/)).toBeVisible();
  await page.getByRole("button", { name: "Quay lại danh sách" }).click();
  await expect(page.getByText("Bench Press Tạ Đòn")).toBeVisible();
});

test("UC12 + UC13 picker: pick exercise into workout draft without losing draft, prevent duplicate exerciseId, keep legacy edit", async ({
  page,
}) => {
  const f = await checkInFixture(true);
  let capturedSaveBody: any = null;

  await page.route("**/api/exercises/filters", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FILTERS) }),
  );
  await page.route("**/api/exercises?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [BENCH, SQUAT], total: 2, page: 1, pageSize: 20 }),
    }),
  );
  await page.route("**/api/workouts/my?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [
          {
            id: "old-session-1",
            title: "Legacy Push",
            performedOn: "2026-11-20",
            durationMinutes: 45,
            notes: null,
            totalVolume: 600,
            createdAt: "2026-11-20T10:00:00.000Z",
            updatedAt: "2026-11-20T10:00:00.000Z",
            exercises: [
              {
                id: "old-ex-1",
                exerciseId: null,
                exerciseName: "Custom Floor Press",
                orderIndex: 0,
                sets: [
                  { id: "s1", setNumber: 1, setType: "R", reps: 10, weightKg: 60, volume: 600, estimated1RM: 80, isPR: false },
                ],
              },
            ],
            newRecords: [],
          },
        ],
        total: 1,
        page: 1,
        pageSize: 10,
        stats: { month: "2026-11", sessionsThisMonth: 1, totalMinutesThisMonth: 45, totalVolumeThisMonth: 600, currentStreakDays: 1 },
      }),
    }),
  );
  await page.route("**/api/workouts", async (route) => {
    if (route.request().method() === "POST") {
      capturedSaveBody = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "new-session-1",
          title: capturedSaveBody.title,
          performedOn: capturedSaveBody.performedOn,
          durationMinutes: capturedSaveBody.durationMinutes,
          notes: capturedSaveBody.notes,
          totalVolume: 800,
          createdAt: "2026-11-30T10:00:00.000Z",
          updatedAt: "2026-11-30T10:00:00.000Z",
          exercises: [],
          newRecords: [],
        }),
      });
      return;
    }
    await route.continue();
  });

  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Mở nhật ký tập luyện" }).click();
  await expect(page.getByText("Nhật ký tập luyện", { exact: true })).toBeVisible();

  await page.getByLabel("Tiêu đề buổi tập").fill("Upper Catalog Day");
  await page.getByRole("button", { name: "Chọn từ thư viện" }).click();
  await expect(page.getByText("Bench Press Tạ Đòn")).toBeVisible();
  await page.getByRole("button", { name: `Chọn ${BENCH.name}` }).click();

  // Draft title is preserved and exercise was added.
  await expect(page.getByLabel("Tiêu đề buổi tập")).toHaveValue("Upper Catalog Day");
  await expect(page.getByText("Bench Press Tạ Đòn")).toBeVisible();

  // Picking the same exercise again is rejected as duplicate.
  await page.getByRole("button", { name: "Chọn từ thư viện" }).click();
  await page.getByRole("button", { name: `Chọn ${BENCH.name}` }).click();
  await expect(page.getByText(/đã có trong buổi tập/i)).toBeVisible();

  // Complete 1 set and save -> payload includes exerciseId.
  await page.getByLabel("Bench Press Tạ Đòn hiệp 1 mức tạ kg").fill("80");
  await page.getByLabel("Bench Press Tạ Đòn hiệp 1 số lần").fill("10");
  await page.getByRole("checkbox", { name: "Hoàn thành hiệp 1 Bench Press Tạ Đòn" }).click();
  await page.getByRole("button", { name: "Lưu buổi tập" }).click();
  await expect(page.getByTestId("save-result")).toBeVisible();
  expect(capturedSaveBody.exercises[0].exerciseId).toBe(BENCH.id);
  expect(capturedSaveBody.exercises[0].exerciseName).toBe(BENCH.name);

  // Legacy PA4 log without exerciseId can still be opened for editing.
  await page.getByRole("tab", { name: "Lịch sử" }).click();
  await page.getByText("Legacy Push").click();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await expect(page.getByText("Custom Floor Press")).toBeVisible();
});
