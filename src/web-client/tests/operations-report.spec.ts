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
  provisional: true,
  metrics: {
    collectedVnd: { value: "0", dataStatus: "CURRENT", reason: null },
    refundedVnd: { value: null, dataStatus: "INSUFFICIENT_HISTORY", reason: "NO_REFUND_LEDGER" },
    netCollectedVnd: { value: null, dataStatus: "INSUFFICIENT_HISTORY", reason: "NO_REFUND_LEDGER" },
    newMembers: { value: 2, dataStatus: "CURRENT", reason: null },
    firstTimePurchasers: { value: 1, dataStatus: "CURRENT", reason: null },
    checkIns: { value: 11, dataStatus: "CURRENT", reason: null },
    ptUtilization: { value: null, dataStatus: "INSUFFICIENT_HISTORY", reason: "NO_SLOT_STATUS_HISTORY" },
    churn: { value: null, dataStatus: "INSUFFICIENT_HISTORY", reason: "NO_MEMBERSHIP_STATUS_HISTORY" },
    retention: { value: null, dataStatus: "INSUFFICIENT_HISTORY", reason: "NO_MEMBERSHIP_STATUS_HISTORY" },
  },
  series: [
    { bucket: "2026-11-29", collectedVnd: "0", newMembers: 1, firstTimePurchasers: 0, checkIns: 3 },
    { bucket: "2026-11-30", collectedVnd: "500000", newMembers: 1, firstTimePurchasers: 1, checkIns: 8 },
  ],
  checkInsByHour: [
    { hour: 8, count: 3 },
    { hour: 19, count: 8 },
  ],
};

test("UC17 report filters, preserves 0 vs INSUFFICIENT_HISTORY, provisional notice and accessible tables", async ({ page }) => {
  await login(page);
  const queries: URL[] = [];
  await page.route("**/api/reports/operations?**", async (route) => {
    queries.push(new URL(route.request().url()));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fixture) });
  });
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await expect(page.getByRole("heading", { name: "Báo cáo vận hành" })).toBeVisible();
  await expect(page.getByText(/số liệu đang ở trạng thái tạm tính/i)).toBeVisible();
  await expect(page.locator(".finance-card").nth(0)).toContainText("0 ₫");
  await expect(page.locator(".finance-card").nth(1)).toContainText("Chưa đủ dữ liệu");
  await expect(page.locator(".finance-card").nth(1)).toContainText("Chưa có sổ hoàn tiền");
  await expect(page.locator(".report-details summary").first()).toContainText("Bảng dữ liệu theo kỳ");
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
  await page.route("**/api/reports/operations?**", (route) =>
    route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "REPORT_FORBIDDEN", message: "Không có quyền." }) }),
  );
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await expect(page.getByText("Bạn không có quyền xem báo cáo vận hành.")).toBeVisible();
  await expect(page.locator(".finance-card")).toHaveCount(0);
});

test("UC17 report ignores an older response after filters change", async ({ page }) => {
  await login(page);
  const queries: string[] = [];
  await page.route("**/api/reports/operations?**", async (route) => {
    const reqUrl = route.request().url();
    queries.push(reqUrl);
    if (!reqUrl.includes("from=2026-10-01")) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      try {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            ...fixture,
            metrics: { ...fixture.metrics, collectedVnd: { value: "999", dataStatus: "CURRENT", reason: null } },
          }),
        });
      } catch {
        /* Older request may be aborted. */
      }
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ...fixture,
        metrics: { ...fixture.metrics, collectedVnd: { value: "123", dataStatus: "CURRENT", reason: null } },
      }),
    });
  });
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await page.getByLabel("Từ ngày").fill("2026-10-01");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.locator(".finance-card").first()).toContainText("123 ₫");
  await page.waitForTimeout(500);
  await expect(page.locator(".finance-card").first()).not.toContainText("999 ₫");
  expect(queries.some((u) => u.includes("from=2026-10-01"))).toBe(true);
});

test("UC17 report keeps 0% PT utilization distinct from INSUFFICIENT_HISTORY", async ({ page }) => {
  await login(page);
  await page.route("**/api/reports/operations?**", async (route) => {
    const bucket = new URL(route.request().url()).searchParams.get("bucket");
    const value =
      bucket === "DAY"
        ? {
            ...fixture,
            metrics: { ...fixture.metrics, ptUtilization: { value: 0, dataStatus: "CURRENT", reason: null } },
          }
        : fixture;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(value) });
  });
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  const ptSection = page.locator(".report-two-columns section").first();
  await expect(ptSection).toContainText("0%");
  await page.getByLabel("Nhóm thời gian").selectOption("YEAR");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(ptSection).toContainText("Chưa đủ dữ liệu");
});

test("UC17 live integration against real backend and PostgreSQL", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Báo cáo vận hành" }).first().click();
  await expect(page.getByRole("heading", { name: "Báo cáo vận hành" })).toBeVisible();
  await expect(page.locator(".finance-card").first()).toContainText("₫");
  await expect(page.getByRole("heading", { name: "Giờ cao điểm check-in" })).toBeVisible();
  await expect(page.getByText(/Chưa có sổ hoàn tiền/).first()).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất CSV" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^bao-cao-van-hanh_.*\.csv$/);
});
