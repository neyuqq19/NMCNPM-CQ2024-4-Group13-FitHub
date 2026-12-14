import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { ptCompletionFixture } from "../../backend/test/pt-completion-fixture";

test("UC09 trainer issues, expires and renews a QR for an eligible appointment", async ({
  page,
}) => {
  const fixture = await ptCompletionFixture();
  try {
    await page.goto("/#/login");
    await page
      .getByLabel("Email hoặc số điện thoại")
      .fill(fixture.trainerEmail);
    await page
      .getByLabel("Mật khẩu", { exact: true })
      .fill(fixture.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.getByRole("link", { name: "Lịch hẹn PT" }).click();
    const row = page.getByRole("row").filter({ hasText: fixture.appointmentCode });
    await expect(row.getByText(/Đủ điều kiện phát QR/)).toHaveCount(0);
    await page.clock.install();
    await row.getByRole("button", { name: "Tạo QR xác nhận" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const qr = dialog.getByRole("img", { name: `Mã xác nhận lịch ${fixture.appointmentCode}` });
    await expect(qr.locator("svg")).toBeVisible();
    await expect(dialog.locator(".pt-manual-code-value")).toHaveText(
      /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/,
    );
    await page.clock.fastForward(61_000);
    await expect(qr).toHaveCount(0);
    await expect(dialog.getByText("Mã QR đã hết hạn.")).toBeVisible();
    await dialog.getByRole("button", { name: "Tạo QR xác nhận" }).click();
    await expect(qr.locator("svg")).toBeVisible();
    await expect(dialog.locator(".pt-manual-code-value")).toHaveText(
      /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/,
    );
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();

    await page.setViewportSize({ width: 390, height: 844 });
    const nav = page.locator(".mobile-bottom-nav");
    await expect(nav).toBeVisible();
    await expect(nav.locator("a")).toHaveCount(3);
    for (const path of ["/trainers/me", "/trainers/schedule", "/pt-bookings"]) {
      await page.goto(`/#${path}`);
      await expect(page.locator("#main-content")).toBeVisible();
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth + 1,
      );
      expect(overflow).toBe(true);
    }
    await page.getByRole("button", { name: "Mở menu" }).click();
    await expect(page.locator(".sidebar-mobile-account")).toBeVisible();
  } finally {
    const db = new PrismaClient();
    try {
      await db.user.updateMany({
        where: { id: { in: [fixture.trainerUserId, fixture.memberUserId] } },
        data: { status: "DEACTIVATED" },
      });
    } finally {
      await db.$disconnect();
    }
  }
});
