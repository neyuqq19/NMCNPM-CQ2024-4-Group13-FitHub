import { expect, test, type Page } from "@playwright/test";

async function login(page: Page) {
  await page.goto("/#/login");
  await page.getByLabel("Email hoặc số điện thoại", { exact: true }).fill("admin@fithub.vn");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("FitHubDemo!2026");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hội viên", exact: true })).toBeVisible();
}
const fixture = {
  period: { from: "2026-11-01", to: "2026-11-30", bucket: "DAY", timeZone: "Asia/Ho_Chi_Minh" },
  asOf: "2026-11-30T02:00:00.000Z",
  dataStatus: { payments: "CURRENT", appointments: "CURRENT", memberships: "DELAYED", checkIns: "CURRENT" },
  collections: { collected: 0, refunded: null, netCollected: 0, series: [{ periodStart: "2026-11-29", collected: 0, refunded: null }] },
  ptUtilization: { openedSlots: 5, bookedSlots: 3, ratePercent: 12.34567, completedWithMemberConfirmation: 2 },
  members: { newAccounts: 2, firstTimePurchasers: 1, churn: { numerator: 1, denominator: 20, ratePercent: 5 }, retentionRatePercent: 95, provisional: true },
  checkInsByTime: [{ periodStart: "2026-11-30T01:00:00.000Z", count: 3 }, { periodStart: "2026-11-30T12:00:00.000Z", count: 8 }],
};

test("UC17 report filters, preserves null vs zero, shows source status and accessible data tables", async ({ page }) => {
  await login(page);
  const queries: URL[] = [];
  await page.route("**/api/reports/operations?**", async (route) => {
    queries.push(new URL(route.request().url()));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fixture) });
  });
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await expect(page.getByRole("heading", { name: "Báo cáo vận hành" })).toBeVisible();
  await expect(page.getByText("Chậm cập nhật")).toBeVisible();
  await expect(page.getByText("Một hoặc nhiều nguồn dữ liệu cập nhật chậm.")).toBeVisible();
  await expect(page.locator(".finance-card").nth(0)).toContainText("0 ₫");
  await expect(page.locator(".finance-card").nth(1)).toContainText("Chưa đủ dữ liệu");
  await expect(page.getByText("Số liệu hội viên đang tạm tính.")).toBeVisible();
  await expect(page.getByText("12,34567%", { exact: true })).toBeVisible();
  await expect(page.locator(".report-details summary")).toContainText("Bảng dữ liệu thu và hoàn");
  await page.locator(".report-details summary").first().click();
  await expect(page.getByRole("table").first()).toBeVisible();
  await page.getByRole("button", { name: /đã thu/ }).first().focus();
  await expect(page.locator(".revenue-bar .chart-tooltip")).toBeVisible();
  await page.getByLabel("Nhóm thời gian").selectOption("YEAR");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  expect(queries.at(-1)?.searchParams.get("bucket")).toBe("YEAR");
  const count = queries.length;
  await page.getByLabel("Từ ngày").fill("2026-12-01");
  await page.getByLabel("Đến ngày").fill("2026-11-01");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.")).toBeVisible();
  expect(queries).toHaveLength(count);
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("UC17 report clears its prior state after REPORT_FORBIDDEN", async ({ page }) => {
  await login(page);
  await page.route("**/api/reports/operations?**", (route) => route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "REPORT_FORBIDDEN", message: "Không có quyền." }) }));
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await expect(page.getByText("Bạn không có quyền xem báo cáo vận hành.")).toBeVisible();
  await expect(page.locator(".finance-card")).toHaveCount(0);
});

test("UC17 report ignores an older response after filters change", async ({ page }) => {
  await login(page);
  const queries: string[] = [];
  await page.route("**/api/reports/operations?**", async (route) => {
    queries.push(route.request().url());
    if (queries.length === 1) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      try {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...fixture, collections: { ...fixture.collections, collected: 999 } }) });
      } catch { /* The older request may already have been aborted by its signal. */ }
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...fixture, collections: { ...fixture.collections, collected: 123 } }) });
  });
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await page.getByLabel("Từ ngày").fill("2026-10-01");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.locator(".finance-card").first()).toContainText("123 ₫");
  await page.waitForTimeout(500);
  await expect(page.locator(".finance-card").first()).not.toContainText("999 ₫");
  expect(queries).toHaveLength(2);
});

test("UC17 report keeps PT nulls distinct from zero and source insufficiency", async ({ page }) => {
  await login(page);
  let requestCount = 0;
  await page.route("**/api/reports/operations?**", async (route) => {
    requestCount++;
    const value = requestCount === 1
      ? { ...fixture, dataStatus: { ...fixture.dataStatus, appointments: "CURRENT" }, ptUtilization: { openedSlots: 4, bookedSlots: null, ratePercent: 0, completedWithMemberConfirmation: 1 } }
      : { ...fixture, dataStatus: { ...fixture.dataStatus, appointments: "INSUFFICIENT_HISTORY" }, ptUtilization: { openedSlots: null, bookedSlots: null, ratePercent: null, completedWithMemberConfirmation: null } };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(value) });
  });
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  const ptSection = page.locator(".report-two-columns section").first();
  await expect(ptSection).toContainText("0%");
  await expect(ptSection).toContainText("Chưa đủ dữ liệu");
  await page.getByLabel("Nhóm thời gian").selectOption("YEAR");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText("Nguồn lịch PT chưa đủ lịch sử.")).toBeVisible();
  await expect(ptSection).toContainText("Chưa đủ dữ liệu");
});
