import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomInt } from "node:crypto";

test("UC11 admin filters, pages, reads private images, and retries an interrupted inbox", async ({
  page,
}) => {
  const db = new PrismaClient();
  const code = "EQ-CARDIO-" + randomInt(100000000, 900000000);
  const reporter = await db.user.findUniqueOrThrow({
    where: { email: "trainer@fithub.vn" },
  });
  const equipment = await db.equipment.create({
    data: {
      code,
      name: "Máy kiểm thử UC11",
      category: "CARDIO",
      zone: "Khu kiểm thử",
      qrCodePayload: code,
    },
  });
  const bytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aOkAAAAASUVORK5CYII=",
    "base64",
  );
  try {
    const oldest = await db.equipmentIncident.create({
      data: {
        equipmentId: equipment.id,
        reportedById: reporter.id,
        incidentType: "NOISE",
        status: "RESOLVED",
        resolutionNote: "Đã kiểm tra",
        reportedAt: new Date(2020, 0, 1),
        description: "Tiếng động ở bàn đạp",
        images: {
          create: {
            uploadedById: reporter.id,
            content: bytes,
            contentHash: createHash("sha256").update(bytes).digest("hex"),
            mimeType: "image/png",
            sizeBytes: bytes.length,
            expiresAt: new Date(2020, 0, 2),
          },
        },
        supplements: {
          create: {
            reporterId: reporter.id,
            description: "Chỉ xuất hiện khi tăng tốc",
          },
        },
      },
    });
    await db.equipmentIncident.createMany({
      data: Array.from({ length: 10 }, (_, i) => ({
        equipmentId: equipment.id,
        reportedById: reporter.id,
        status: "RESOLVED" as const,
        resolutionNote: "Đã kiểm tra",
        description: `Phiếu lịch sử ${i}`,
      })),
    });
    await page.goto("/#/login");
    await page
      .getByLabel("Email hoặc số điện thoại", { exact: true })
      .fill("admin@fithub.vn");
    await page.getByLabel("Mật khẩu", { exact: true }).fill("FitHubDemo!2026");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Hội viên", exact: true }),
    ).toBeVisible();
    await page.goto("/#/equipments");
    await page.getByRole("link", { name: "Xem phiếu sự cố" }).click();
    await expect(page.getByRole("combobox", { name: "Trạng thái", exact: true })).toHaveValue(
      "OPEN",
    );
    await page
      .getByRole("combobox", { name: "Thiết bị", exact: true })
      .selectOption(equipment.id);
    await expect(
      page.getByRole("heading", { name: "Không có phiếu sự cố" }),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: "Trạng thái", exact: true })
      .selectOption("RESOLVED");
    await expect(page.getByRole("row")).toHaveCount(11);
    await page.getByRole("button", { name: "Sau", exact: true }).click();
    await page.getByRole("link", { name: oldest.id }).click();
    await expect(
      page.getByText(reporter.displayName, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Tiếng động ở bàn đạp")).toBeVisible();
    await expect(page.getByText("Chỉ xuất hiện khi tăng tốc")).toBeVisible();
    const image = page.getByRole("img", { name: "Ảnh sự cố 1" });
    await expect(image).toHaveAttribute("src", /^blob:/);
    await expect
      .poll(() =>
        image.evaluate((node) => (node as HTMLImageElement).naturalWidth),
      )
      .toBe(1);
    await page.getByRole("link", { name: "Quay lại" }).click();
    await expect(page.getByRole("link", { name: oldest.id })).toBeVisible();
    await expect(page.getByText("Trang 2 · 11 phiếu")).toBeVisible();
    await page.route("**/api/incidents?**", (route) => route.abort(), {
      times: 1,
    });
    await page.getByRole("button", { name: "Tải lại", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText(
      "Không kết nối được máy chủ",
    );
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByRole("link", { name: oldest.id })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    const where = { incident: { equipmentId: equipment.id } };
    await db.$transaction([
      db.incidentSupplement.deleteMany({ where }),
      db.incidentImage.deleteMany({ where }),
      db.equipmentIncident.deleteMany({ where: { equipmentId: equipment.id } }),
      db.equipment.delete({ where: { id: equipment.id } }),
    ]);
    await db.$disconnect();
  }
});
