// UC14 (Ticket 04) — Progress 1RM/PR, Recovery Heatmap, stale/empty/range states.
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
  period: { from: "2026-09-01", to: "2026-11-30", timeZone: "Asia/Ho_Chi_Minh" },
  asOf: "2026-11-30T09:00:00.000Z",
  sourceUpdatedAt: "2026-11-30T08:55:00.000Z",
  freshness: "STALE",
  exerciseProgress: [
    {
      exerciseId: "ex-bench",
      exerciseName: "Bench Press",
      history: [
        { performedOn: "2026-10-01", estimated1RMKg: 70, isPR: false, isBaseline: true },
        { performedOn: "2026-11-15", estimated1RMKg: 77.5, isPR: true, isBaseline: false },
      ],
      currentPRKg: 77.5,
    },
    {
      exerciseId: "ex-squat",
      exerciseName: "Back Squat",
      history: [],
      currentPRKg: null,
    },
  ],
  muscleRecovery: [
    {
      muscleGroup: { code: "CHEST", label: "Ngực" },
      hardSetsLast72h: 6,
      lastHardSetAt: "2026-11-30T02:00:00.000Z",
      recoveryState: "RED",
    },
    {
      muscleGroup: { code: "BACK", label: "Lưng" },
      hardSetsLast72h: 3,
      lastHardSetAt: "2026-11-28T02:00:00.000Z",
      recoveryState: "YELLOW",
    },
    {
      muscleGroup: { code: "LEGS", label: "Chân" },
      hardSetsLast72h: 0,
      lastHardSetAt: "2026-11-25T02:00:00.000Z",
      recoveryState: "GREEN",
    },
    {
      muscleGroup: { code: "SHOULDERS", label: "Vai" },
      hardSetsLast72h: 0,
      lastHardSetAt: null,
      recoveryState: "NO_DATA",
    },
  ],
};

const PROGRESS_7D = {
  ...PROGRESS_90D,
  freshness: "CURRENT",
  exerciseProgress: [
    {
      exerciseId: "ex-ohp",
      exerciseName: "Overhead Press",
      history: [{ performedOn: "2026-11-28", estimated1RMKg: 45, isPR: false, isBaseline: true }],
      currentPRKg: 45,
    },
  ],
};

test("UC14: 30d default, stale response ignored on preset switch, 1RM chart+table, recovery states, STALE banner & invalid range", async ({
  page,
}) => {
  const f = await checkInFixture(true);
  const queries: Array<{ from: string | null; to: string | null }> = [];

  await page.route("**/api/progress/my?*", async (route) => {
    const url = new URL(route.request().url());
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    queries.push({ from, to });

    if (queries.length === 2) {
      // Second request (7d) is artificially slow so third request (90d) must win.
      await new Promise((r) => setTimeout(r, 450));
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PROGRESS_7D) });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PROGRESS_90D) });
  });

  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Xem tiến độ 1RM & Phục hồi" }).click();
  await expect(page.getByText("Tiến độ & Phục hồi", { exact: true })).toBeVisible();

  // Default 30d window fetched.
  expect(queries[0]?.from).toBeTruthy();
  expect(queries[0]?.to).toBeTruthy();

  // Switch 7d (slow) then 90d -> 90d wins.
  await page.getByRole("button", { name: "7 ngày", exact: true }).click();
  await page.getByRole("button", { name: "90 ngày", exact: true }).click();
  await expect(page.getByText("77,5 kg")).toBeVisible();
  await page.waitForTimeout(550);
  await expect(page.getByText("77,5 kg")).toBeVisible();
  await expect(page.getByText("Overhead Press")).toHaveCount(0);

  // STALE banner and accessible table + recovery labels.
  await expect(page.getByText(/Dữ liệu cũ/i)).toBeVisible();
  await expect(page.getByTestId("progress-1rm-table")).toBeVisible();
  await expect(page.getByText("Mốc cơ sở")).toBeVisible();
  await expect(page.getByText(/Chưa phục hồi \(RED\)/)).toBeVisible();
  await expect(page.getByText(/Đang phục hồi \(YELLOW\)/)).toBeVisible();
  await expect(page.getByText(/Sẵn sàng \(GREEN\)/)).toBeVisible();
  await expect(page.getByText(/Chưa đủ dữ liệu \(NO_DATA\)/)).toBeVisible();
  await expect(page.getByText(/ước tính theo nhật ký tập/i)).toBeVisible();

  // Switch to exercise with null PR -> not shown as 0 kg.
  await page.getByRole("button", { name: "Back Squat", exact: true }).click();
  await expect(page.getByText(/Chưa có kỷ lục 1RM trong kỳ/i)).toBeVisible();

  // Invalid date range from > to shows validation error without calling API.
  const countBefore = queries.length;
  await page.getByLabel("Từ ngày").fill("2026-12-01");
  await page.getByLabel("Đến ngày").fill("2026-11-01");
  await page.getByRole("button", { name: "Áp dụng kỳ" }).click();
  await expect(page.getByText(/Từ ngày phải nhỏ hơn hoặc bằng đến ngày/)).toBeVisible();
  expect(queries.length).toBe(countBefore);
});
