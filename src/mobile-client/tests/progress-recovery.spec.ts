// UC14 — Progress 1RM/PR, Recovery Heatmap, stale/NO_DATA/range states & live BMI/TDEE persistence.
import { test, expect, type Page } from "@playwright/test";
import { checkInFixture } from "../../backend/test/check-in-fixture";

async function login(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Email hoặc số điện thoại", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("GÓI TẬP HIỆN TẠI")).toBeVisible();
}

const PROGRESS_90D = {
  from: "2026-09-01",
  to: "2026-11-30",
  asOf: "2026-11-30T09:00:00.000Z",
  freshness: "STALE",
  hasUnmappedWorkouts: false,
  exerciseSeries: [
    {
      exerciseId: "ex-bench",
      exerciseName: "Bench Press",
      primaryMuscle: "CHEST",
      currentRecord: {
        oneRepMax: 77.5,
        weightKg: 70,
        reps: 3,
        achievedOn: "2026-11-15",
        isBaseline: false,
        isPR: true,
      },
      points: [
        { sessionId: "s1", performedOn: "2026-10-01", performedAt: null, best1RM: 70, totalVolume: 700, isPR: false, isBaseline: true },
        { sessionId: "s2", performedOn: "2026-11-15", performedAt: null, best1RM: 77.5, totalVolume: 775, isPR: true, isBaseline: false },
      ],
    },
    {
      exerciseId: "ex-squat",
      exerciseName: "Back Squat",
      primaryMuscle: "QUADS",
      currentRecord: null,
      points: [],
    },
  ],
  recoveryHeatmap: [
    {
      muscleGroup: "CHEST",
      status: "RED",
      hardSetsLast72h: 6,
      hoursSinceLastHardSet: 10,
      lastTrainedAt: "2026-11-30T02:00:00.000Z",
      freshness: "CURRENT",
      timestampSource: "EXACT_TIMESTAMP",
    },
    {
      muscleGroup: "BACK",
      status: "YELLOW",
      hardSetsLast72h: 3,
      hoursSinceLastHardSet: 55,
      lastTrainedAt: "2026-11-28T02:00:00.000Z",
      freshness: "CURRENT",
      timestampSource: "EXACT_TIMESTAMP",
    },
    {
      muscleGroup: "QUADS",
      status: "GREEN",
      hardSetsLast72h: 0,
      hoursSinceLastHardSet: 80,
      lastTrainedAt: "2026-11-25T02:00:00.000Z",
      freshness: "CURRENT",
      timestampSource: "EXACT_TIMESTAMP",
    },
    {
      muscleGroup: "SHOULDERS",
      status: "NO_DATA",
      hardSetsLast72h: 0,
      hoursSinceLastHardSet: null,
      lastTrainedAt: null,
      freshness: "NO_DATA",
      timestampSource: "NONE",
    },
  ],
  bodyMetrics: {
    heightCm: 170,
    weightKg: 68,
    activityLevel: "MODERATE",
    measuredAt: "2026-11-29T02:00:00.000Z",
    bmi: 23.5,
    bmiCategory: "Bình thường",
    bmr: 1580,
    tdee: 2449,
    missingInputs: [],
  },
};

const PROGRESS_7D = {
  ...PROGRESS_90D,
  freshness: "CURRENT",
  exerciseSeries: [
    {
      exerciseId: "ex-ohp",
      exerciseName: "Overhead Press",
      primaryMuscle: "SHOULDERS",
      currentRecord: {
        oneRepMax: 45,
        weightKg: 40,
        reps: 4,
        achievedOn: "2026-11-28",
        isBaseline: true,
        isPR: false,
      },
      points: [
        { sessionId: "s3", performedOn: "2026-11-28", performedAt: null, best1RM: 45, totalVolume: 450, isPR: false, isBaseline: true },
      ],
    },
  ],
};

test("UC14: 30d default, stale response ignored on preset switch, 1RM chart+table, recovery states, STALE banner & invalid range", async ({
  page,
}) => {
  const f = await checkInFixture(true);
  const svgErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && /WebShape|onStartShouldSetResponder|non-boolean attribute/i.test(msg.text())) {
      svgErrors.push(msg.text());
    }
  });
  const queries: Array<{ from: string | null; to: string | null }> = [];

  await page.route("**/api/progress/my?*", async (route) => {
    const url = new URL(route.request().url());
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    queries.push({ from, to });

    if (queries.length === 2) {
      await new Promise((r) => setTimeout(r, 450));
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PROGRESS_7D) });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PROGRESS_90D) });
  });

  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Xem tiến độ & Phục hồi" }).click();
  await expect(page.getByText("Tiến độ & Phục hồi", { exact: true })).toBeVisible();
  await expect(page.getByTestId("body-metrics-card")).toContainText("2.449 kcal/ngày");

  expect(queries[0]?.from).toBeTruthy();
  expect(queries[0]?.to).toBeTruthy();

  await page.getByRole("button", { name: "7 ngày", exact: true }).click();
  await page.getByRole("button", { name: "90 ngày", exact: true }).click();
  await expect(page.getByRole("cell", { name: "77,5 kg" })).toBeVisible();
  await page.waitForTimeout(550);
  await expect(page.getByRole("cell", { name: "77,5 kg" })).toBeVisible();
  await expect(page.getByText("Overhead Press")).toHaveCount(0);

  await expect(page.getByText(/Dữ liệu từ lần tải trước/i)).toBeVisible();
  await expect(page.getByTestId("progress-1rm-table")).toBeVisible();
  await page.getByRole("button", { name: "Xem mốc 01/10/2026" }).click();
  await expect(page.getByText(/01\/10\/2026 · 70 kg · Mốc cơ sở/)).toBeVisible();
  expect(svgErrors).toEqual([]);
  await expect(page.getByRole("cell", { name: "Mốc cơ sở" })).toBeVisible();
  await expect(page.getByText("Chưa phục hồi").first()).toBeVisible();
  await expect(page.getByText("Đang phục hồi").first()).toBeVisible();
  await expect(page.getByText("Sẵn sàng").first()).toBeVisible();
  await expect(page.getByText("Chưa đủ dữ liệu").first()).toBeVisible();
  await expect(page.getByText(/ước tính theo nhật ký tập/i)).toBeVisible();

  await page.getByRole("button", { name: "Back Squat", exact: true }).click();
  await expect(page.getByText(/Chưa có kỷ lục sức mạnh trong kỳ/i)).toBeVisible();

  const countBefore = queries.length;
  await page.getByLabel("Từ ngày").fill("2026-12-01");
  await page.getByLabel("Đến ngày").fill("2026-11-01");
  await page.getByRole("button", { name: "Áp dụng kỳ" }).click();
  await expect(page.getByText(/Từ ngày phải nhỏ hơn hoặc bằng đến ngày/)).toBeVisible();
  expect(queries.length).toBe(countBefore);
});

test("UC14 BMI/TDEE: missing inputs stay explicit and metric retry reuses requestId", async ({ page }) => {
  const f = await checkInFixture(true);
  const metric = { heightCm: 170, weightKg: 68, activityLevel: "MODERATE", measuredAt: null, bmi: null, bmiCategory: null, bmr: null, tdee: null, missingInputs: ["dateOfBirth", "gender"] };
  await page.route("**/api/progress/my?*", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...PROGRESS_90D, bodyMetrics: metric }) }));
  const requests: Record<string, unknown>[] = [];
  await page.route("**/api/progress/my/body-metrics", async (route) => {
    const payload = route.request().postDataJSON() as Record<string, unknown>;
    requests.push(payload);
    if (requests.length === 1) {
      await route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ code: "VALIDATION_ERROR", message: "Kiểm tra lại số đo.", fieldErrors: { weightKg: "Cân nặng chưa hợp lệ." } }) });
      return;
    }
    if (requests.length === 2) { await route.abort("failed"); return; }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...metric, ...payload, bmi: 23.5, bmiCategory: "Bình thường", bmr: 1580, tdee: 2449, measuredAt: "2026-11-30T02:00:00.000Z", missingInputs: [] }) });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Xem tiến độ & Phục hồi" }).click();
  await expect(page.getByTestId("body-metrics-card")).toContainText("ngày sinh, giới tính");
  await expect(page.getByTestId("body-metrics-card")).toContainText("Chưa đủ dữ liệu");
  await page.getByRole("button", { name: "Cập nhật số đo" }).click();
  await page.getByLabel("Chiều cao (cm)").fill("");
  await page.getByRole("button", { name: "Lưu số đo" }).click();
  await expect(page.getByText("Chiều cao phải từ 100 đến 250 cm.")).toBeVisible();
  expect(requests).toHaveLength(0);
  await page.getByLabel("Chiều cao (cm)").fill("171");
  await page.getByLabel("Cân nặng (kg)").fill("69");
  await page.getByRole("button", { name: "Vừa", exact: true }).click();
  await page.getByRole("button", { name: "Lưu số đo" }).click();
  await expect(page.getByText("Cân nặng chưa hợp lệ.")).toBeVisible();
  await page.getByLabel("Cân nặng (kg)").fill("69.5");
  await page.getByRole("button", { name: "Lưu số đo" }).click();
  await expect(page.getByText(/Mất kết nối hoặc máy chủ/)).toBeVisible();
  await page.getByRole("button", { name: "Lưu số đo" }).click();
  await expect(page.getByText("23,5", { exact: true })).toBeVisible();
  expect(requests).toHaveLength(3);
  expect(requests[1]).toEqual(requests[2]);
  expect(requests[1]?.requestId).toBeTruthy();
});

test("UC14 live integration: BMI updates persist across reloads against PostgreSQL", async ({ page }) => {
  const f = await checkInFixture(true);
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Xem tiến độ & Phục hồi" }).click();
  await expect(page.getByText(/Chưa có dữ liệu tập luyện trong kỳ này/)).toBeVisible();
  await page.getByRole("button", { name: "Cập nhật số đo" }).click();
  await page.getByLabel("Chiều cao (cm)").fill("170");
  await page.getByLabel("Cân nặng (kg)").fill("68");
  await page.getByRole("button", { name: "Vừa", exact: true }).click();
  await page.getByRole("button", { name: "Lưu số đo" }).click();
  await expect(page.getByTestId("body-metrics-card")).toContainText("23,5");
  await expect(page.getByTestId("body-metrics-card")).toContainText("Bình thường");
  await page.reload();
  await page.getByRole("button", { name: "Xem tiến độ & Phục hồi" }).click();
  await expect(page.getByTestId("body-metrics-card")).toContainText("23,5");
});
