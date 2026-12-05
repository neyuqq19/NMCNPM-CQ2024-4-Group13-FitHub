import { expect, test, type Page } from "@playwright/test";

async function session(page: Page) {
  await page.addInitScript(() =>
    sessionStorage.setItem("fithub_token", "test-token"),
  );
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      json: {
        id: "admin",
        displayName: "Admin",
        role: "ADMIN",
        email: null,
        phone: null,
      },
    }),
  );
}

test("UC06 Admin create dialog retains input on duplicate and sends only account fields", async ({
  page,
}) => {
  await session(page);
  let submitted: unknown;
  let attempts = 0;
  await page.route("**/api/trainers", async (route) => {
    if (route.request().method() === "POST") {
      submitted = route.request().postDataJSON();
      attempts++;
      return route.fulfill(
        attempts === 1
          ? {
              status: 409,
              json: {
                code: "ACCOUNT_EXISTS",
                message: "Email đã được sử dụng.",
              },
            }
          : { status: 201, json: { id: "created" } },
      );
    }
    return route.fulfill({ json: { items: [] } });
  });
  await page.goto("/#/trainers");
  await page
    .getByRole("button", { name: "Tạo tài khoản PT", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Họ tên").fill("PT mới");
  await dialog.getByLabel("Email", { exact: true }).fill("pt@example.com");
  await dialog.getByLabel("Mật khẩu ban đầu").fill("Trainer123");
  await dialog
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(dialog).toContainText("Email đã được sử dụng.");
  await expect(dialog.getByLabel("Họ tên")).toHaveValue("PT mới");
  await dialog.getByLabel("Email", { exact: true }).fill("new@example.com");
  await dialog
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  expect(submitted).toEqual({
    displayName: "PT mới",
    email: "new@example.com",
    phone: "",
    password: "Trainer123",
  });
});

test("UC07 Admin sees leave warning and can register for selected trainer", async ({
  page,
}) => {
  await session(page);
  await page.route("**/api/trainers", (route) =>
    route.fulfill({
      json: {
        items: [{ id: "pt", displayName: "PT nghỉ phép", trainerCode: "PT01" }],
      },
    }),
  );
  await page.route("**/api/trainers/pt", (route) =>
    route.fulfill({ json: { workStatus: "ON_LEAVE" } }),
  );
  await page.route("**/api/trainers/pt/slots?*", (route) =>
    route.fulfill({ json: [] }),
  );
  let submitted: unknown;
  await page.route("**/api/trainers/pt/availability", (route) => {
    submitted = route.request().postDataJSON();
    return route.fulfill({
      status: 201,
      json: { slots: [{ id: "s" }], discardedMinutes: 0 },
    });
  });
  await page.goto("/#/trainers/schedule?day=2040-01-05");
  await expect(
    page.getByText(/Các ca OPEN hiện có tạm khóa đặt mới/),
  ).toBeVisible();
  await page.getByRole("button", { name: "+ Đăng ký giờ rảnh" }).click();
  await page.getByRole("button", { name: "Lưu lịch làm việc" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(submitted).toEqual({
    date: "2040-01-05",
    startTime: "08:00",
    endTime: "12:00",
  });
});
