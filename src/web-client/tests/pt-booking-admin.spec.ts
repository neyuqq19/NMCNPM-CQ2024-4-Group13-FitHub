import { expect, test, type Page } from "@playwright/test";

const now = new Date("2030-05-15T02:00:00Z");
const appointment = {
  id: "appointment",
  code: "LH-TEST",
  status: "CONFIRMED",
  ptSessionState: "HELD",
  slotId: "slot",
  workDate: "2030-05-15",
  startTime: "2030-05-15T01:01:00Z",
  endTime: "2030-05-15T02:01:00Z",
  trainer: { id: "trainer", displayName: "PT Test", trainerCode: "PT01" },
  member: { id: "member", displayName: "Hội viên Test", memberCode: "HV01" },
  compensationGranted: false,
  cancelReason: null,
  cancelledAt: null,
  createdAt: now.toISOString(),
};
async function open(page: Page, role = "ADMIN") {
  await page.addInitScript(() =>
    sessionStorage.setItem("fithub_token", "test-token"),
  );
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      json: { id: "user", displayName: "Test", email: null, phone: null, role },
    }),
  );
  await page.goto("/#/pt-bookings");
}

test("UC08 Admin selects member and slot, retains form after conflict, submits exact payload", async ({
  page,
}) => {
  await page.route("**/api/appointments?*", (route) =>
    route.fulfill({ json: { items: [], total: 0, page: 1, pageSize: 20 } }),
  );
  await page.route("**/api/members?*", (route) =>
    route.fulfill({
      json: {
        items: [
          { id: "member", displayName: "Hội viên Test", memberCode: "HV01" },
        ],
        total: 1,
        page: 1,
        pageSize: 20,
      },
    }),
  );
  await page.route("**/api/trainers", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "trainer",
            displayName: "PT Test",
            trainerCode: "PT01",
            workStatus: "ACTIVE",
            accountStatus: "ACTIVE",
          },
          {
            id: "leave",
            displayName: "PT nghỉ",
            workStatus: "ON_LEAVE",
            accountStatus: "ACTIVE",
          },
        ],
      },
    }),
  );
  let slotReads = 0;
  await page.route("**/available-slots?*", (route) => {
    slotReads++;
    return route.fulfill({
      json: [
        {
          id: "slot",
          status: "OPEN",
          startTime: "2030-05-15T03:00:00Z",
          endTime: "2030-05-15T04:00:00Z",
        },
      ],
    });
  });
  let posts = 0;
  await page.route("**/api/appointments", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      memberId: "member",
      slotId: "slot",
    });
    posts++;
    return posts === 1
      ? route.fulfill({
          status: 409,
          json: {
            code: "SLOT_ALREADY_BOOKED",
            message: "Ca vừa có người đặt.",
          },
        })
      : route.fulfill({
          json: { appointment, ptAvailable: 1, ptSessionOutcome: null },
        });
  });
  await open(page);
  await page
    .getByRole("button", { name: "Đặt lịch hộ hội viên", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("combobox", { name: "Hội viên", exact: true })
    .selectOption("member");
  await expect(
    dialog.getByRole("combobox", { name: "PT", exact: true }).locator("option"),
  ).toHaveCount(2);
  await dialog
    .getByRole("combobox", { name: "PT", exact: true })
    .selectOption("trainer");
  await dialog.getByLabel("Ngày tập").fill("2030-05-15");
  await dialog
    .getByRole("combobox", { name: "Ca trống", exact: true })
    .selectOption("slot");
  await dialog.getByRole("button", { name: "Xác nhận đặt lịch" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Ca vừa có người đặt");
  await expect(
    dialog.getByRole("combobox", { name: "Hội viên", exact: true }),
  ).toHaveValue("member");
  await expect(
    dialog.getByRole("combobox", { name: "Ca trống", exact: true }),
  ).toHaveValue("");
  await expect.poll(() => slotReads).toBe(2);
  await dialog
    .getByRole("combobox", { name: "Ca trống", exact: true })
    .selectOption("slot");
  await dialog.getByRole("button", { name: "Xác nhận đặt lịch" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(/LH-TEST: Đã đặt lịch/)).toBeVisible();
  expect(posts).toBe(2);
});

test("UC08 pagination follows server metadata and filters reset page", async ({
  page,
}) => {
  const queries: URLSearchParams[] = [];
  await page.route("**/api/appointments?*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    queries.push(q);
    return route.fulfill({
      json: {
        items: [appointment],
        total: 21,
        page: Number(q.get("page")),
        pageSize: 20,
      },
    });
  });
  await open(page);
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.getByText("Trang 2 / 2 · 21 lịch hẹn")).toBeVisible();
  await page.getByRole("combobox", { name: "Trạng thái lịch hẹn" }).click();
  await page.getByRole("option", { name: "Đã hoàn thành", exact: true }).click();
  await expect.poll(() => queries.at(-1)?.get("page")).toBe("1");
  expect(queries.at(-1)?.get("status")).toBe("COMPLETED");
});

test("UC09 QR explains eligibility before end, enables at exact end, rejects short slots", async ({
  page,
}) => {
  await page.clock.install({ time: now });
  await page.route("**/api/appointments?*", (route) =>
    route.fulfill({
      json: {
        items: [
          appointment,
          {
            ...appointment,
            id: "short",
            code: "LH-SHORT",
            startTime: "2030-05-15T01:30:00Z",
            endTime: "2030-05-15T02:00:00Z",
          },
        ],
        total: 2,
      },
    }),
  );
  await open(page, "TRAINER");
  await expect(
    page.getByRole("button", { name: "Đặt lịch hộ hội viên" }),
  ).toHaveCount(0);
  const row = page.getByRole("row").filter({ hasText: "LH-TEST" });
  await expect(row.getByText(/Có thể phát QR từ 09:01/)).toBeVisible();
  await expect(
    row.getByRole("button", { name: "Tạo QR xác nhận" }),
  ).toBeDisabled();
  const short = page.getByRole("row").filter({ hasText: "LH-SHORT" });
  await expect(short.getByText(/ca tập phải đủ ít nhất 60 phút/)).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(
    row.getByRole("button", { name: "Tạo QR xác nhận" }),
  ).toBeEnabled();
  await expect(
    short.getByRole("button", { name: "Tạo QR xác nhận" }),
  ).toBeDisabled();
});

test("UC08 booking dialog traps focus, closes on Escape and retries failed lookups", async ({
  page,
}) => {
  await page.route("**/api/appointments?*", (route) =>
    route.fulfill({ json: { items: [], total: 0 } }),
  );
  let memberFailed = true,
    trainerFailed = true,
    slotFailed = true;
  const failure = {
    status: 503,
    json: { code: "TEMPORARY", message: "Tạm thời không tải được." },
  };
  await page.route("**/api/members?*", (route) =>
    memberFailed
      ? route.fulfill(failure)
      : route.fulfill({
          json: {
            items: [
              {
                id: "member",
                displayName: "Hội viên Test",
                memberCode: "HV01",
              },
            ],
            page: 1,
            pageSize: 20,
            total: 1,
          },
        }),
  );
  await page.route("**/api/trainers", (route) =>
    trainerFailed
      ? route.fulfill(failure)
      : route.fulfill({
          json: {
            items: [
              {
                id: "trainer",
                displayName: "PT Test",
                trainerCode: "PT01",
                accountStatus: "ACTIVE",
                workStatus: "ACTIVE",
              },
            ],
          },
        }),
  );
  await page.route("**/available-slots?*", (route) =>
    slotFailed ? route.fulfill(failure) : route.fulfill({ json: [] }),
  );
  await open(page);
  const trigger = page.getByRole("button", {
    name: "Đặt lịch hộ hội viên",
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Tìm hội viên")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog).toHaveJSProperty("open", true);
  expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(true);
  expect(
    await dialog.evaluate(
      (el) =>
        document.activeElement === document.body ||
        el.contains(document.activeElement),
    ),
  ).toBe(true);
  await page.keyboard.press("Tab");
  await expect(dialog.getByLabel("Tìm hội viên")).toBeFocused();
  await expect(
    dialog.getByRole("button", { name: "Thử lại hội viên" }),
  ).toBeVisible();
  memberFailed = false;
  await dialog.getByRole("button", { name: "Thử lại hội viên" }).click();
  await dialog
    .getByRole("combobox", { name: "Hội viên", exact: true })
    .selectOption("member");
  await expect(
    dialog.getByRole("button", { name: "Thử lại PT" }),
  ).toBeVisible();
  trainerFailed = false;
  await dialog.getByRole("button", { name: "Thử lại PT" }).click();
  await dialog
    .getByRole("combobox", { name: "PT", exact: true })
    .selectOption("trainer");
  await dialog.getByLabel("Ngày tập").fill("2030-05-15");
  await expect(
    dialog.getByRole("button", { name: "Thử lại ca trống" }),
  ).toBeVisible();
  slotFailed = false;
  await dialog.getByRole("button", { name: "Thử lại ca trống" }).click();
  await expect(
    dialog.getByText("Không có ca trống trong ngày này."),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
