import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { checkInFixture } from "../../backend/test/check-in-fixture";
import { hashPassword } from "../../backend/src/modules/auth/password";

test("member reviews PT session, replays a lost confirmation, and receives one receipt", async ({
  page,
}) => {
  const member = await checkInFixture(true);
  const db = new PrismaClient();
  try {
    const trainer = await db.user.create({
      data: {
        email: `pt-qr-${randomUUID()}@example.com`,
        displayName: "PT kiểm thử QR",
        role: "TRAINER",
        status: "ACTIVE",
        verifiedAt: new Date(),
        passwordHash: await hashPassword(member.password),
      },
    });
    const profile = await db.trainerProfile.findUniqueOrThrow({
      where: { userId: trainer.id },
    });
    const membership = await db.membership.findFirstOrThrow({
      where: { memberId: member.memberId },
    });
    await db.membership.update({
      where: { id: membership.id },
      data: { ptSessionsSnapshot: 2, ptSessionsRemaining: 1 },
    });
    // Use a completed daytime slot even when this test runs overnight in Vietnam.
    const workDate = new Date(Date.now() + 7 * 3600_000 - 86400_000).toISOString().slice(0, 10);
    const startTime = new Date(`${workDate}T10:00:00+07:00`);
    const endTime = new Date(`${workDate}T11:00:00+07:00`);
    const slot = await db.workingSlot.create({
      data: {
        trainerId: profile.id,
        memberId: member.memberId,
        startTime,
        endTime,
        workDate: new Date(workDate),
        status: "BOOKED",
      },
    });
    const appointment = await db.appointment.create({
      data: {
        code: `PT-${randomUUID()}`,
        trainerId: profile.id,
        memberId: member.memberId,
        membershipId: membership.id,
        slotId: slot.id,
      },
    });
    await page.goto("/");
    await page
      .getByLabel("Email hoặc số điện thoại", { exact: true })
      .fill(member.email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(member.password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.getByRole("button", { name: "Tìm huấn luyện viên" }).click();
    await page.getByRole("button", { name: "Xem tất cả", exact: true }).click();
    await page
      .getByRole("button", {
        name: `Quét mã xác nhận lịch ${appointment.code}`,
      })
      .click();
    await page.getByRole("button", { name: "Mở camera quét QR" }).click();
    await expect(
      page.getByRole("heading", { name: "Quét mã QR" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    const input = page.getByLabel("Mã QR do PT cung cấp");
    await input.fill("invalid-code");
    await page.getByRole("button", { name: "Kiểm tra lịch" }).click();
    await page
      .getByRole("button", { name: "Xác nhận hoàn tất", exact: true })
      .click();
    await expect(
      page.getByText("Mã không hợp lệ hoặc không khớp lịch.", { exact: false }),
    ).toBeVisible();
    const base = "http://127.0.0.1:3102/api";
    const login = await page.request.post(`${base}/auth/login`, {
      data: {
        identifier: trainer.email,
        password: member.password,
        platform: "WEB",
        deviceId: randomUUID(),
        requestId: randomUUID(),
      },
    });
    expect(login.ok()).toBe(true);
    const issued = await page.request.post(
      `${base}/appointments/${appointment.id}/completion-qr`,
      {
        headers: {
          Authorization: `Bearer ${(await login.json()).accessToken}`,
        },
        data: {},
      },
    );
    expect(issued.status()).toBe(201);
    await input.fill((await issued.json()).qrPayload);
    await page.getByRole("button", { name: "Kiểm tra lịch" }).click();
    let firstId: string | undefined;
    await page.route("**/confirm-completion", async (route) => {
      const id = route.request().postDataJSON().requestId;
      if (!firstId) {
        firstId = id;
        expect((await route.fetch()).status()).toBe(200);
        await route.abort();
      } else {
        expect(id).toBe(firstId);
        await route.continue();
      }
    });
    await page
      .getByRole("button", { name: "Xác nhận hoàn tất", exact: true })
      .click();
    await expect(page.getByText("Biên nhận hoàn tất buổi PT")).toHaveCount(0);
    await page.getByRole("button", { name: "Thử lại xác nhận" }).click();
    await expect(page.getByText("Đã hoàn thành · COMPLETED")).toBeVisible();
    await expect(
      page.getByText(`Lịch ${appointment.code} · PT ${trainer.displayName}`, {
        exact: true,
      }),
    ).toBeVisible();
    expect(
      await db.commissionAccrual.count({
        where: { appointmentId: appointment.id },
      }),
    ).toBe(1);
  } finally {
    await db.$disconnect();
  }
});
