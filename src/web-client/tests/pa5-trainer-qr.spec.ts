import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

test("UC09 trainer issues, expires and renews a QR for an eligible appointment", async ({
  page,
}) => {
  execFileSync(process.execPath, ["--import", "tsx", "prisma/seed-pa5.ts"], {
    cwd: resolve("../backend"),
  });
  await page.goto("/#/login");
  await page
    .getByLabel("Email hoặc số điện thoại")
    .fill("pa5.trainer@example.com");
  await page
    .getByLabel("Mật khẩu", { exact: true })
    .fill(process.env.SEED_PASSWORD!);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByRole("link", { name: "Lịch hẹn PT" }).click();
  const row = page.getByRole("row").filter({ hasText: "LH-PA5-DEMO" });
  await page.clock.install();
  await row.getByRole("button", { name: "Tạo QR xác nhận" }).click();
  const qr = row.getByRole("img", { name: "Mã xác nhận lịch LH-PA5-DEMO" });
  await expect(qr.locator("svg")).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(qr).toHaveCount(0);
  await expect(row.getByText("Mã QR đã hết hạn.")).toBeVisible();
  await row.getByRole("button", { name: "Tạo QR xác nhận" }).click();
  await expect(qr.locator("svg")).toBeVisible();
});
