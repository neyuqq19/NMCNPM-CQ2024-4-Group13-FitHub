import { test, expect } from "@playwright/test";
import { checkInFixture } from "../../backend/test/check-in-fixture";

test("UC11 member reports with a photo, retries a lost response and supplements the same open incident", async ({
  page,
}) => {
  const member = await checkInFixture(false);
  const api = "http://127.0.0.1:3102/api";
  const login = await page.request.post(api + "/auth/login", {
    data: {
      identifier: "admin@fithub.vn",
      password: "FitHubDemo!2026",
      platform: "WEB",
      deviceId: crypto.randomUUID(),
      requestId: crypto.randomUUID(),
    },
  });
  expect(login.ok()).toBeTruthy();
  const created = await page.request.post(api + "/equipments", {
    headers: { Authorization: "Bearer " + (await login.json()).accessToken },
    data: {
      name: "Máy tập kiểm thử UC11",
      zone: "Khu chức năng",
      category: "FUNCTIONAL",
    },
  });
  expect(created.status()).toBe(201);
  const equipment = await created.json();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await page
    .getByLabel("Email hoặc số điện thoại", { exact: true })
    .fill(member.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(member.password);
  await button("Đăng nhập").click();
  await page.getByRole("button", { name: /Báo sự cố thiết bị/ }).click();
  await button("Phiếu của tôi").click();
  await expect(page.getByText("Bạn chưa gửi phiếu sự cố nào.")).toBeVisible();
  await button("Báo sự cố").click();
  const code = page.getByLabel("Mã thiết bị", { exact: true });
  await code.fill(equipment.code);
  await button("Tra thiết bị").click();
  await expect(page.getByText(equipment.name, { exact: true })).toBeVisible();
  await code.fill("UNKNOWN-UC11");
  await button("Tra thiết bị").click();
  await expect(page.getByText(/Không tìm thấy thiết bị/)).toBeVisible();
  await expect(page.getByText(equipment.name, { exact: true })).toHaveCount(0);
  await code.fill(equipment.code);
  await button("Tra thiết bị").click();
  await button("Khác").click();
  await button("Xem lại thông tin").click();
  await expect(
    page.getByText("Hãy nhập mô tả trước khi tiếp tục."),
  ).toBeVisible();
  await page.getByLabel("Mô tả sự cố").fill("Dây cáp trượt khi tập.");
  const chooser = page.waitForEvent("filechooser");
  await button("Thêm ảnh").first().click();
  await (
    await chooser
  ).setFiles({
    name: "cable.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kimoAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(page.getByLabel("Ảnh đính kèm 1", { exact: true })).toBeVisible();
  await expect(button("Xem lại thông tin")).toBeEnabled();
  await button("Xem lại thông tin").click();
  let requestId = "";
  await page.route(
    "**/api/incidents",
    async (route) => {
      requestId = route.request().postDataJSON().requestId;
      const committed = await route.fetch();
      expect(committed.status()).toBe(201);
      await route.abort();
    },
    { times: 1 },
  );
  await button("Xác nhận gửi").click();
  await expect(page.getByText(/Không kết nối được máy chủ/)).toBeVisible();
  const retry = page.waitForRequest(
    (r) => r.url().endsWith("/api/incidents") && r.method() === "POST",
  );
  await button("Xác nhận gửi").click();
  expect((await retry).postDataJSON().requestId).toBe(requestId);
  await expect(
    page.getByText("Đã ghi nhận, thiết bị đang ngừng sử dụng."),
  ).toBeVisible();
  await expect(page.getByLabel("Ảnh sự cố 1")).toBeVisible();
  await button("Báo sự cố").click();
  await code.fill(equipment.code);
  await button("Tra thiết bị").click();
  await expect(
    page.getByText("Thiết bị đã có phiếu đang mở của bạn."),
  ).toBeVisible();
  await button("Bổ sung thông tin").click();
  await page.getByLabel("Mô tả sự cố").fill("Phát tiếng kêu khi kéo.");
  await button("Xem lại thông tin").click();
  await button("Xác nhận gửi").click();
  await expect(page.getByText("Đã ghi nhận thông tin bổ sung.")).toBeVisible();
  await button("Trở về lịch sử phiếu").click();
  const records = page.getByRole("button", { name: /Khác · Đang mở/ });
  await expect(records).toHaveCount(1);
  await records.click();
  await expect(
    page.getByText("Phát tiếng kêu khi kéo.", { exact: true }),
  ).toBeVisible();
});
