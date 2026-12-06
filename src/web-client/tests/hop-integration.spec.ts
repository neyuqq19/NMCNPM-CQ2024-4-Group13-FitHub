import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { resolve } from "node:path";

async function session(page: Page, role = "ADMIN") {
  await page.addInitScript(() =>
    sessionStorage.setItem("fithub_token", "test-token"),
  );
  await page.route("**/api/auth/me", (r) =>
    r.fulfill({ json: { id: "user", role, displayName: "Test" } }),
  );
  await page.route("**/api/appointments?*", (r) =>
    r.fulfill({ json: { items: [], total: 0 } }),
  );
  await page.route("**/api/trainers", (r) =>
    r.fulfill({
      json: {
        items: [{ id: "pt", displayName: "PT Test", trainerCode: "PT01" }],
      },
    }),
  );
}

test("commissions use role-specific API, exact total, filters, pagination and retry", async ({
  page,
}) => {
  await session(page);
  const queries: URLSearchParams[] = [];
  let fail = false;
  await page.route("**/api/commissions?*", (r) => {
    const q = new URL(r.request().url()).searchParams;
    queries.push(q);
    return fail
      ? r.abort()
      : r.fulfill({
          json: {
            items: [],
            total: 21,
            totalVnd: "9007199254740993",
            page: Number(q.get("page")),
            pageSize: 20,
            period: {
              from: "2026-12-01",
              to: "2026-12-31",
              timeZone: "Asia/Ho_Chi_Minh",
            },
          },
        });
  });
  await page.goto("/#/pt-bookings");
  await page
    .getByRole("button", { name: "Xem hoa hồng PT", exact: true })
    .click();
  await expect(page.getByText(/9\.007\.199\.254\.740\.993/)).toBeVisible();
  await page.getByRole("button", { name: "Hoa hồng sau" }).click();
  await expect.poll(() => queries.at(-1)?.get("page")).toBe("2");
  await page.getByLabel("PT nhận hoa hồng").selectOption("pt");
  await expect.poll(() => queries.at(-1)?.get("trainerId")).toBe("pt");
  expect(queries.at(-1)?.get("page")).toBe("1");
  fail = true;
  await page.getByLabel("Tháng hoa hồng").fill("2026-11");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText(/9\.007\.199\.254\.740\.993/)).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Thử tải lại hoa hồng" }).click();
  await expect(page.getByText(/9\.007\.199\.254\.740\.993/)).toBeVisible();
});

test("trainer commissions never send a trainer identity and explain empty results", async ({
  page,
}) => {
  await session(page, "TRAINER");
  let query: URLSearchParams | undefined;
  await page.route("**/api/commissions/my?*", (r) => {
    query = new URL(r.request().url()).searchParams;
    return r.fulfill({
      json: {
        items: [],
        total: 0,
        totalVnd: "0",
        page: 1,
        pageSize: 20,
        period: {
          from: "2026-12-01",
          to: "2026-12-31",
          timeZone: "Asia/Ho_Chi_Minh",
        },
      },
    });
  });
  await page.goto("/#/pt-bookings");
  await page
    .getByRole("button", { name: "Xem hoa hồng PT", exact: true })
    .click();
  await expect(page.getByText("Chưa có hoa hồng trong kỳ này.")).toBeVisible();
  expect(query?.has("trainerId")).toBe(false);
  await expect(page.getByLabel("PT nhận hoa hồng")).toHaveCount(0);
});

test("incident reject preserves reason and idempotency after lost response", async ({
  page,
}) => {
  await session(page);
  const item = {
    id: "ticket",
    equipmentId: "eq",
    equipmentCode: "EQ01",
    equipmentName: "Máy chạy",
    status: "OPEN",
    incidentType: "NOISE",
    severity: "MEDIUM",
    description: "Tiếng động",
    reportedAt: "2026-12-01T00:00:00Z",
    images: [],
    supplements: [],
  };
  await page.route("**/api/incidents/ticket", (r) => r.fulfill({ json: item }));
  await page.route("**/api/equipments/eq", (r) =>
    r.fulfill({
      json: { code: "EQ01", name: "Máy chạy", zone: "Khu 1", incidents: [] },
    }),
  );
  const bodies: { requestId: string; reason: string }[] = [];
  await page.route("**/api/incidents/ticket/reject", (r) => {
    bodies.push(r.request().postDataJSON());
    if (bodies.length === 1) return r.abort();
    item.status = "REJECTED";
    return r.fulfill({ json: { ...item, resolutionNote: bodies[1].reason } });
  });
  await page.goto("/#/equipments/incidents?id=ticket");
  await page
    .getByRole("button", { name: "Từ chối phiếu", exact: true })
    .click();
  const reason = page.getByLabel("Lý do từ chối");
  await reason.fill("  Kiểm tra không có lỗi  ");
  await page.getByRole("button", { name: "Xác nhận từ chối" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(reason).toHaveValue("  Kiểm tra không có lỗi  ");
  await page.getByRole("button", { name: "Xác nhận từ chối" }).click();
  await expect(page.getByText("Đã từ chối", { exact: true })).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[0].reason).toBe("Kiểm tra không có lỗi");
  expect(bodies[0].requestId).toMatch(/^[0-9a-f-]{36}$/);
  await expect(reason).toHaveCount(0);
});

test("incident conflict refreshes closed state without a second rejection", async ({
  page,
}) => {
  await session(page);
  let closed = false;
  await page.route("**/api/incidents/ticket", (r) =>
    r.fulfill({
      json: {
        id: "ticket",
        equipmentId: "eq",
        equipmentCode: "EQ01",
        equipmentName: "Máy chạy",
        status: closed ? "RESOLVED" : "OPEN",
        incidentType: "NOISE",
        severity: "LOW",
        description: "Đã kiểm tra",
        reportedAt: "2026-12-01T00:00:00Z",
        images: [],
        supplements: [],
      },
    }),
  );
  await page.route("**/api/equipments/eq", (r) =>
    r.fulfill({ json: { zone: "Khu 1", incidents: [] } }),
  );
  let posts = 0;
  await page.route("**/api/incidents/ticket/reject", (r) => {
    posts++;
    closed = true;
    return r.fulfill({
      status: 409,
      json: { code: "INCIDENT_CLOSED", message: "Incident closed" },
    });
  });
  await page.goto("/#/equipments/incidents?id=ticket");
  await page
    .getByRole("button", { name: "Từ chối phiếu", exact: true })
    .click();
  await page.getByLabel("Lý do từ chối").fill("   ");
  await expect(
    page.getByRole("button", { name: "Xác nhận từ chối" }),
  ).toBeDisabled();
  await page.getByLabel("Lý do từ chối").fill("Không phát hiện lỗi");
  await page.getByRole("button", { name: "Xác nhận từ chối" }).click();
  await expect(page.getByLabel("Lý do từ chối")).toHaveValue(
    "Không phát hiện lỗi",
  );
  await page
    .getByRole("button", { name: "Tải lại phiếu", exact: true })
    .click();
  await expect(page.getByText("Đã xử lý", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Từ chối phiếu", exact: true }),
  ).toHaveCount(0);
  expect(posts).toBe(1);
});

test("real Hop backend: Admin rejects once and Admin/PT read persisted commissions", async ({
  page,
}) => {
  execFileSync(process.execPath, ["--import", "tsx", "prisma/seed-pa5.ts"], {
    cwd: resolve("../backend"),
  });
  const db = new PrismaClient();
  let accrualId: string | undefined;
  async function login(email: string) {
    await page.goto("/#/login");
    await page
      .getByLabel("Email hoặc số điện thoại", { exact: true })
      .fill(email);
    await page
      .getByLabel("Mật khẩu", { exact: true })
      .fill(process.env.SEED_PASSWORD!);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Đăng xuất", exact: true }),
    ).toBeVisible();
  }
  try {
    const admin = await db.user.findUniqueOrThrow({
      where: { email: "admin@fithub.vn" },
    });
    const code = "EQ-CARDIO-" + randomInt(100000000, 900000000);
    const equipment = await db.equipment.create({
      data: {
        code,
        name: "Máy thử từ chối",
        category: "CARDIO",
        zone: "Test",
        qrCodePayload: code,
        status: "OUT_OF_ORDER",
      },
    });
    const incident = await db.equipmentIncident.create({
      data: {
        equipmentId: equipment.id,
        reportedById: admin.id,
        description: "Báo nhầm",
        severity: "LOW",
      },
    });
    const appointment = await db.appointment.findUniqueOrThrow({
      where: { code: "LH-PA5-DEMO" },
    });
    const accrual = await db.commissionAccrual.create({
      data: {
        appointmentId: appointment.id,
        trainerId: appointment.trainerId,
        amountVnd: 123456,
        createdAt: new Date("2098-04-01T00:00:00+07:00"),
      },
    });
    accrualId = accrual.id;
    await login("admin@fithub.vn");
    await page.goto(`/#/equipments/incidents?id=${incident.id}`);
    await page
      .getByRole("button", { name: "Từ chối phiếu", exact: true })
      .click();
    await page
      .getByLabel("Lý do từ chối")
      .fill("Đã kiểm tra, thiết bị hoạt động bình thường");
    await page.getByRole("button", { name: "Xác nhận từ chối" }).click();
    await expect(page.getByText("Đã từ chối", { exact: true })).toBeVisible();
    expect(
      (await db.equipment.findUniqueOrThrow({ where: { id: equipment.id } }))
        .status,
    ).toBe("OPERATIONAL");
    expect(
      await db.auditLog.count({
        where: { entityId: incident.id, action: "INCIDENT_REJECT" },
      }),
    ).toBe(1);
    await page.reload();
    await expect(
      page.getByText("Đã kiểm tra, thiết bị hoạt động bình thường", {
        exact: true,
      }),
    ).toBeVisible();
    await page.screenshot({
      path: test.info().outputPath("incident-rejected.png"),
      fullPage: true,
    });
    for (const trainer of [false, true]) {
      if (trainer) {
        await page
          .getByRole("button", { name: "Đăng xuất", exact: true })
          .click();
        await login("pa5.trainer@example.com");
      }
      await page.goto("/#/pt-bookings");
      await page
        .getByRole("button", { name: "Xem hoa hồng PT", exact: true })
        .click();
      await page.getByLabel("Tháng hoa hồng").fill("2098-04");
      if (!trainer)
        await page
          .getByLabel("PT nhận hoa hồng")
          .selectOption(appointment.trainerId);
      const section = page.getByRole("region", {
        name: "Hoa hồng PT",
        exact: true,
      });
      await expect(section.getByText(/Tổng hoa hồng: 123\.456/)).toBeVisible();
      await expect(
        section.getByRole("cell", { name: appointment.id, exact: true }),
      ).toBeVisible();
      await expect(
        section.getByRole("cell", { name: "Đã ghi nhận", exact: true }),
      ).toBeVisible();
      await page.setViewportSize({ width: trainer ? 390 : 1280, height: 900 });
      await expect(page.locator("main")).toHaveCSS("margin-left", trainer ? "0px" : "300px");
      await expect.poll(() => page.locator("h1").evaluate(el => el.getBoundingClientRect().left)).toBeGreaterThanOrEqual(trainer ? 0 : 300);
      await page.screenshot({
        path: test
          .info()
          .outputPath(
            trainer
              ? "commissions-trainer-mobile.png"
              : "commissions-admin.png",
          ),
        fullPage: true,
        animations: "disabled",
      });
    }
  } finally {
    if (accrualId)
      await db.commissionAccrual.delete({ where: { id: accrualId } });
    await db.$disconnect();
  }
});
