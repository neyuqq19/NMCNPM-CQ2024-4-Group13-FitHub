import { expect, test } from "@playwright/test";

test("UC11 caches equipment across pages, retains tickets on detail failure, dispatches notices", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("fithub_token", "test-token"),
  );
  await page.route("**/api/auth/me", (r) =>
    r.fulfill({ json: { id: "admin", role: "ADMIN", displayName: "Admin" } }),
  );
  const incident = {
    id: "ticket",
    equipmentId: "eq",
    status: "OPEN",
    incidentType: "NOISE",
    reportedAt: "2030-01-01T00:00:00Z",
    severity: "MEDIUM",
    description: "Tiếng động",
    images: [],
    supplements: [],
  };
  await page.route("**/api/incidents?*", (r) =>
    r.fulfill({
      json: {
        items: [incident],
        total: 11,
        page: Number(new URL(r.request().url()).searchParams.get("page")),
        pageSize: 10,
      },
    }),
  );
  await page.route("**/api/equipments", (r) =>
    r.fulfill({ json: { items: [], total: 0 } }),
  );
  let details = 0;
  await page.route("**/api/equipments/eq", (r) => {
    details++;
    return details === 2
      ? r.abort()
      : r.fulfill({
          json: {
            id: "eq",
            code: "EQ01",
            name: "Máy chạy",
            zone: "Tầng 1",
            incidents: [{ id: "ticket", reportedBy: "PT Test" }],
          },
        });
  });
  await page.route("**/api/incidents/notifications?*", (r) =>
    r.fulfill({
      json: {
        items: [],
        total: 0,
        page: 1,
        pageSize: 10,
        pushMode: "SIMULATED",
      },
    }),
  );
  let sends = 0;
  await page.route("**/api/incidents/notifications/dispatch", (r) => {
    sends++;
    expect(r.request().method()).toBe("POST");
    return r.fulfill({ json: { processed: 2, pushMode: "SIMULATED" } });
  });
  await page.goto("/#/equipments/incidents");
  await expect(page.getByText("PT Test", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sau", exact: true }).click();
  await expect(page.getByText("Trang 2 · 11 phiếu")).toBeVisible();
  expect(details).toBe(1);
  await page.getByRole("button", { name: "Tải lại", exact: true }).click();
  await expect(
    page.getByText("Một số thông tin thiết bị chưa tải được.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "ticket", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.getByText("PT Test", { exact: true })).toBeVisible();
  expect(details).toBe(3);
  await page.getByText("Theo dõi thông báo sự cố", { exact: true }).click();
  await expect(
    page.getByText("Thông báo đẩy đang ở chế độ mô phỏng", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Gửi thông báo đến hạn" }).click();
  await expect(
    page.getByText("Đã xử lý 2 thông báo.", { exact: false }),
  ).toBeVisible();
  expect(sends).toBe(1);
});
