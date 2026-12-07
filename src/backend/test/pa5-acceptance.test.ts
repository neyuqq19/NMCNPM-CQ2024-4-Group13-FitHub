import "reflect-metadata";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { PrismaClient, Prisma } from "@prisma/client";
import { AppModule } from "../src/app.module";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
import { hashPassword } from "../src/modules/auth/password";
import { PrismaService } from "../src/database/prisma.service";
import { IncidentNoticesService } from "../src/modules/pa5/incident-notices.service";
import { SimulatedPushAdapter } from "../src/modules/notifications/push.adapter";
import { FcmPushAdapter } from "../src/modules/notifications/fcm-push.adapter";

for (const value of [process.env.DATABASE_URL, process.env.DIRECT_URL]) {
  const u = new URL(value || "postgresql://invalid/invalid");
  if (
    !["localhost", "127.0.0.1"].includes(u.hostname) ||
    u.pathname !== "/fithub_test"
  )
    throw Error("Acceptance requires isolated local fithub_test.");
}
process.env.INCIDENT_OUTBOX_ENABLED = "false";
process.env.PT_COMMISSION_PER_SESSION_VND = "50000";
const db = new PrismaClient();
let app: Awaited<ReturnType<typeof NestFactory.create>>;
let base: string;
let admin: Actor, member: Actor, trainer: Actor, outsider: Actor;
let packageId: string;
const password = "AcceptanceFixture!2026";
type Actor = { id: string; email: string; token: string; profileId?: string };
async function call(
  path: string,
  user?: Actor,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    headers: response.headers,
    body: await response.json(),
  };
}
async function actor(
  role: "ADMIN" | "MEMBER" | "TRAINER",
  passwordHash: string,
): Promise<Actor> {
  const user = await db.user.create({
    data: {
      email: `acceptance-${randomUUID()}@example.com`,
      displayName: `Acceptance ${role}`,
      role,
      status: "ACTIVE",
      verifiedAt: new Date(),
      passwordHash,
    },
  });
  let profileId: string | undefined;
  if (role === "MEMBER")
    profileId = (
      await db.memberProfile.create({
        data: { userId: user.id, memberCode: `ACC-${randomUUID()}` },
      })
    ).id;
  if (role === "TRAINER")
    profileId = (
      await db.trainerProfile.findUniqueOrThrow({ where: { userId: user.id } })
    ).id;
  const login = await call("/api/auth/login", undefined, {
    identifier: user.email,
    password,
    platform: role === "MEMBER" ? "MOBILE" : "WEB",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(login.status, 200, "real HTTP login must succeed");
  assert.ok(login.body.accessToken);
  return {
    id: user.id,
    email: user.email!,
    profileId,
    token: login.body.accessToken,
  };
}
async function paid(
  u: Actor,
  confirmedAt: Date,
  amount = 12345,
  prefix = "ACCEPT-",
) {
  return db.$transaction(async (tx) => {
    const m = await tx.membership.create({
      data: {
        code: `ACCEPT-${randomUUID()}`,
        requestId: randomUUID(),
        memberId: u.profileId!,
        packageId,
        packageNameSnapshot: "Acceptance",
        durationMonthsSnapshot: 1,
        priceSnapshot: amount,
        grantsGymAccessSnapshot: true,
        ptSessionsSnapshot: 2,
        ptSessionsRemaining: 1,
        status: "ACTIVE",
        startsOn: new Date("2026-01-01"),
        endsBefore: new Date("2099-01-01"),
      },
    });
    await tx.payment.create({
      data: {
        code: `${prefix}${randomUUID()}`,
        membershipId: m.id,
        amount,
        status: "CONFIRMED",
        confirmedAt,
        confirmedById: admin.id,
        idempotencyKey: randomUUID(),
      },
    });
    return m;
  });
}
async function equipment() {
  const created = await call("/api/equipments", admin, {
    name: "Acceptance equipment",
    category: "FUNCTIONAL",
    zone: `ACCEPT-${randomUUID()}`,
  });
  assert.equal(created.status, 201);
  return created.body;
}

before(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, "127.0.0.1");
  base = await app.getUrl();
  const passwordHash = await hashPassword(password);
  admin = await actor("ADMIN", passwordHash);
  member = await actor("MEMBER", passwordHash);
  trainer = await actor("TRAINER", passwordHash);
  outsider = await actor("MEMBER", passwordHash);
  packageId = (
    await db.package.create({
      data: {
        code: `ACCEPT-${randomUUID()}`,
        name: "Acceptance package",
        durationMonths: 1,
        price: 12345,
      },
    })
  ).id;
});
after(async () => {
  await app?.close();
  await db.$disconnect();
});

test("Acceptance HTTP: every PA5 read/write route enforces session and report capability", async () => {
  for (const path of [
    "/api/incidents",
    "/api/incidents/notifications",
    "/api/incidents/equipment-lookup?code=unknown",
    "/api/reports/operations?from=2026-01-01&to=2026-01-01",
  ])
    assert.equal((await call(path)).status, 401);
  for (const u of [member, trainer])
    assert.equal(
      (await call("/api/reports/operations?from=2026-01-01&to=2026-01-01", u))
        .body.code,
      "REPORT_FORBIDDEN",
    );
  const invalid = await call("/api/incidents", member, {
    requestId: "not-a-uuid",
    incidentType: "INVALID",
  });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, "VALIDATION_ERROR");
  assert.equal(
    (await call(`/api/incidents/${randomUUID()}`, member)).status,
    404,
  );
});

test("Acceptance HTTP: real trainer/member completion, durable replay and revoked login", async () => {
  const m = await paid(member, new Date());
  const workDate = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const startTime = new Date(`${workDate}T01:00:00Z`);
  const slot = await db.workingSlot.create({
    data: {
      trainerId: trainer.profileId!,
      memberId: member.profileId!,
      workDate: new Date(workDate),
      startTime,
      endTime: new Date(+startTime + 3600000),
      status: "BOOKED",
    },
  });
  const appointment = await db.appointment.create({
    data: {
      code: `ACCEPT-${randomUUID()}`,
      trainerId: trainer.profileId!,
      memberId: member.profileId!,
      membershipId: m.id,
      slotId: slot.id,
    },
  });
  const path = `/api/appointments/${appointment.id}`;
  const issued = await call(`${path}/completion-qr`, trainer, {});
  assert.equal(issued.status, 201);
  assert.equal(issued.headers.get("cache-control"), "no-store");
  assert.equal(
    (
      await call(`${path}/confirm-completion`, outsider, {
        requestId: randomUUID(),
        qrPayload: issued.body.qrPayload,
      })
    ).status,
    403,
  );
  const body = { requestId: randomUUID(), qrPayload: issued.body.qrPayload };
  const result = await call(`${path}/confirm-completion`, member, body);
  assert.equal(result.status, 200);
  assert.equal(result.body.appointment.status, "COMPLETED");
  assert.equal(result.body.commission.amountVnd, 50000);
  assert.deepEqual(
    (await call(`${path}/confirm-completion`, member, body)).body,
    result.body,
  );
  assert.equal(
    await db.commissionAccrual.count({
      where: { appointmentId: appointment.id },
    }),
    1,
  );
  assert.equal(
    (await db.membership.findUniqueOrThrow({ where: { id: m.id } }))
      .ptSessionsRemaining,
    1,
  );
  const reader = await actor("MEMBER", await hashPassword(password));
  assert.equal((await call("/api/auth/logout", reader, {})).status, 200);
  assert.equal((await call("/api/incidents", reader)).status, 401);
});

test("Acceptance HTTP: incident lifecycle, binary owner-only upload and sanitized input", async () => {
  const eq = await equipment();
  const lookup = await call(
    `/api/incidents/equipment-lookup?code=${encodeURIComponent(eq.code)}`,
    member,
  );
  assert.equal(lookup.status, 200);
  assert.equal(lookup.body.qrCodePayload, undefined);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH1sAAAAASUVORK5CYII=",
    "base64",
  );
  const uploaded = await fetch(base + "/api/incidents/uploads", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${member.token}`,
      "Content-Type": "image/png",
    },
    body: png,
  });
  assert.equal(uploaded.status, 201);
  const image = await uploaded.json();
  const body = {
    requestId: randomUUID(),
    equipmentId: eq.id,
    incidentType: "OTHER",
    description: " Cáp máy bị kẹt ",
    imageIds: [image.id],
    reportedById: outsider.id,
    severity: "LOW",
  };
  const reported = await call("/api/incidents", member, body);
  assert.equal(reported.status, 201);
  assert.equal(reported.body.severity, "MEDIUM");
  const stored = await db.equipmentIncident.findUniqueOrThrow({
    where: { id: reported.body.id },
  });
  assert.equal(stored.reportedById, member.id);
  assert.equal(stored.description, "Cáp máy bị kẹt");
  const binary = await fetch(base + image.contentPath, {
    headers: { Authorization: `Bearer ${member.token}` },
  });
  assert.equal(binary.status, 200);
  assert.equal(binary.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await binary.arrayBuffer()), png);
  assert.equal(
    (
      await fetch(base + image.contentPath, {
        headers: { Authorization: `Bearer ${outsider.token}` },
      })
    ).status,
    403,
  );
  assert.equal(
    (await call(`/api/incidents?equipmentId=${eq.id}`, outsider)).body.total,
    0,
  );
  assert.equal(
    (await call(`/api/incidents?equipmentId=${eq.id}`, admin)).body.total,
    1,
  );
  const supplement = await call(
    `/api/incidents/${reported.body.id}/supplements`,
    member,
    { requestId: randomUUID(), description: "Không thể sử dụng" },
  );
  assert.equal(supplement.status, 200);
  assert.equal(supplement.body.supplements.length, 1);
  const resolved = await call(
    `/api/equipments/${eq.id}/resolve-maintenance`,
    admin,
    { resolutionNote: "Đã sửa và thử máy", nextStatus: "OPERATIONAL" },
  );
  assert.equal(resolved.status, 200);
  assert.equal(
    (await call(`/api/incidents/${reported.body.id}`, member)).body.status,
    "RESOLVED",
  );
});

test("Acceptance HTTP: month/year boundaries, Decimal money and zero versus unavailable", async () => {
  const query =
    "/api/reports/operations?from=2061-12-31&to=2062-01-01&bucket=MONTH";
  const baseline = await call(query, admin);
  await paid(member, new Date("2061-12-31T16:59:59.999Z"), 12345);
  await paid(member, new Date("2061-12-31T17:00:00.000Z"), 23456);
  await paid(member, new Date("2062-01-01T17:00:00.000Z"), 99999);
  const result = await call(query, admin);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.equal(
    BigInt(result.body.metrics.collectedVnd.value) -
      BigInt(baseline.body.metrics.collectedVnd.value),
    35801n,
  );
  assert.deepEqual(
    result.body.series.map((s: any) => s.bucket),
    ["2061-12", "2062-01"],
  );
  assert.equal(result.body.provisional, true);
  assert.equal(result.body.metrics.netCollectedVnd.value, null);
  assert.equal(result.body.metrics.netCollectedVnd.reason, "NO_REFUND_LEDGER");
  assert.equal(
    (
      await call(
        "/api/reports/operations?from=2060-01-01&to=2060-01-01&bucket=INVALID",
        admin,
      )
    ).status,
    400,
  );
  assert.equal(
    (await call("/api/reports/operations?from=2060-02-30&to=2060-03-01", admin))
      .status,
    400,
  );
});

test("Acceptance worker: each event gets a fresh 60s lease after a slow previous delivery", async (t) => {
  const eq = await equipment();
  const incident = await db.equipmentIncident.create({
    data: { equipmentId: eq.id, description: "Lease acceptance fixture" },
  });
  const first = await db.incidentNotice.create({
    data: {
      incidentId: incident.id,
      kind: "INCIDENT_REPORTED",
      createdAt: new Date(0),
    },
  });
  const second = await db.incidentNotice.create({
    data: {
      incidentId: incident.id,
      kind: "INCIDENT_SUPPLEMENTED",
      createdAt: new Date(1),
    },
  });
  await db.pushDevice.create({
    data: {
      userId: admin.id,
      deviceId: randomUUID(),
      platform: "WEB",
      pushToken: "acceptance-lease-device",
    },
  });
  let advanced = false,
    checked = false;
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const adapter: SimulatedPushAdapter = {
    async sendPush(message) {
      if (message.data?.eventId === first.id && !advanced) {
        advanced = true;
        t.mock.timers.tick(65000);
      }
      if (message.data?.eventId === second.id) {
        const row = await db.incidentNotice.findUniqueOrThrow({
          where: { id: second.id },
        });
        assert.ok(
          row.leaseUntil && +row.leaseUntil - Date.now() >= 59000,
          "a later event must not receive an already expired batch lease",
        );
        checked = true;
      }
    },
  };
  try {
    await new IncidentNoticesService(
      app.get(PrismaService),
      adapter,
    ).dispatch();
    assert.equal(advanced, true);
    assert.equal(checked, true);
    assert.equal(
      (await db.incidentNotice.findUniqueOrThrow({ where: { id: second.id } }))
        .status,
      "SENT",
    );
  } finally {
    t.mock.timers.reset();
  }
});

test("SCRUM-120 acceptance HTTP: server capabilities, commissions isolation and strict queries", async () => {
  assert.deepEqual((await call("/api/auth/me", admin)).body.capabilities, ["REPORTS_VIEW"]);
  assert.deepEqual((await call("/api/auth/me", trainer)).body.capabilities, []);
  for (const path of ["/api/commissions", "/api/commissions/my"])
    assert.equal((await call(path)).status, 401);
  assert.equal((await call("/api/commissions", trainer)).status, 403);
  assert.equal((await call("/api/commissions/my", admin)).status, 403);
  const mine = await call("/api/commissions/my", trainer);
  assert.equal(mine.status, 200);
  assert.ok(mine.body.total > 0);
  assert.ok(mine.body.items.every((item: { trainerId: string }) => item.trainerId === trainer.profileId));
  const filtered = await call(`/api/commissions?trainerId=${trainer.profileId}`, admin);
  assert.equal(filtered.body.totalVnd, mine.body.totalVnd);
  assert.equal(filtered.body.total, mine.body.total);
  for (const q of ["month=2101-01", "from=2026-12-06", "from=2026-12-07&to=2026-12-06", "from=2025-01-01&to=2026-12-01", "pageSize=51"])
    assert.equal((await call(`/api/commissions/my?${q}`, trainer)).status, 400, q);
});

test("SCRUM-120 acceptance HTTP: reject versus resolve has one winner and complete audit", async () => {
  const eq = await equipment();
  const created = await call(`/api/equipments/${eq.id}/incidents`, admin, { description: "Acceptance race", severity: "MEDIUM" });
  assert.equal(created.status, 201);
  const id = created.body.incidents.find((item: { status: string }) => item.status === "OPEN").id;
  const payload = { requestId: randomUUID(), reason: "Report was inaccurate" };
  assert.equal((await call(`/api/incidents/${id}/reject`, undefined, payload)).status, 401);
  assert.equal((await call(`/api/incidents/${id}/reject`, trainer, payload)).status, 403);
  const [rejected, resolved] = await Promise.all([
    call(`/api/incidents/${id}/reject`, admin, payload),
    call(`/api/equipments/${eq.id}/resolve-maintenance`, admin, { resolutionNote: "Checked equipment", nextStatus: "OPERATIONAL" }),
  ]);
  assert.deepEqual([rejected.status, resolved.status].sort(), [200, 409]);
  const incident = await db.equipmentIncident.findUniqueOrThrow({ where: { id } });
  assert.equal(incident.status, rejected.status === 200 ? "REJECTED" : "RESOLVED");
  assert.equal((await db.equipment.findUniqueOrThrow({ where: { id: eq.id } })).status, "OPERATIONAL");
  const rows = await db.equipmentHistory.findMany({ where: { equipmentId: eq.id, action: { in: ["INCIDENT_REJECTED", "MAINTENANCE_RESOLVED"] } } });
  assert.equal(rows.length, 1);
  const listed = await call(`/api/incidents?equipmentId=${eq.id}`, admin);
  assert.equal(listed.body.items[0].equipmentCode, eq.code);
  assert.equal(listed.body.items[0].equipmentName, eq.name);
});

test("SCRUM-120 acceptance worker: failed device must not starve other Admin devices", async () => {
  const attempts: string[] = [];
  const event = { id: randomUUID(), incidentId: randomUUID(), attempts: 0 };
  let state = "PENDING";
  const updates: unknown[] = [];
  // Scope this regression to one event and deterministic device ordering. No real provider is called.
  const fixture = {
    incidentNotice: {
      findMany: async () => [event],
      updateMany: async (args: { data: { status: string } }) => {
        updates.push(args.data);
        if (args.data.status === "FAILED" && state === "PENDING") return { count: 0 };
        state = args.data.status;
        return { count: 1 };
      },
    },
    pushDevice: { findMany: async () => [{ pushToken: "bad-device" }, { pushToken: "good-device" }] },
  } as unknown as PrismaService;
  const adapter = new FcmPushAdapter("unused", async message => {
    attempts.push(message.token);
    if (message.token === "bad-device") throw new Error("private provider response");
  });
  const worker = new IncidentNoticesService(fixture, adapter);
  const result = await worker.dispatch();
  assert.deepEqual(attempts, ["bad-device", "good-device"]);
  assert.equal(state, "FAILED"); // partial failure remains retryable, never incorrectly marked SENT
  assert.equal(result.pushMode, "FCM");
  assert.equal(result.processed, 1);
  assert.ok(!JSON.stringify(updates).includes("private provider response"));
});
