import "reflect-metadata";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
import { CompletionService } from "../src/modules/pa5/completion.service";
import { IncidentsService } from "../src/modules/pa5/incidents.service";
import { ReportsService } from "../src/modules/pa5/reports.service";
import { PrismaService } from "../src/database/prisma.service";
import { PtBookingsService } from "../src/modules/pt-bookings/pt-bookings.service";
import { IncidentNoticesService } from "../src/modules/pa5/incident-notices.service";
import { SimulatedPushAdapter } from "../src/modules/notifications/push.adapter";
import { FcmPushAdapter } from "../src/modules/notifications/fcm-push.adapter";

for (const value of [process.env.DATABASE_URL, process.env.DIRECT_URL]) {
  const url = new URL(value || "postgresql://invalid/invalid");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/fithub_test"
  )
    throw Error("SCRUM-114 tests require isolated fithub_test.");
}
process.env.INCIDENT_OUTBOX_ENABLED = "false";
process.env.PT_COMMISSION_PER_SESSION_VND = "50000";
const db = new PrismaClient();
const passwordHash = `scrypt:${"a".repeat(32)}:${"b".repeat(128)}`;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const headers = (u: { token: string }) => ({
  Authorization: `Bearer ${u.token}`,
});
let app: Awaited<ReturnType<typeof NestFactory.create>>;
let api: ReturnType<typeof request>;
let completion: CompletionService;
let incidents: IncidentsService;
let reports: ReportsService;
type Actor = { id: string; token: string; profileId?: string };
let admin: Actor,
  trainer: Actor,
  member: Actor,
  stranger: Actor,
  otherTrainer: Actor;
let packId: string;
let slotNumber = 0;
const now = new Date("2045-05-15T03:00:00Z");

async function actor(role: "ADMIN" | "TRAINER" | "MEMBER"): Promise<Actor> {
  const user = await db.user.create({
    data: {
      email: `p5-${randomUUID()}@example.com`,
      displayName: `PA5 ${role}`,
      role,
      status: "ACTIVE",
      verifiedAt: new Date(),
      passwordHash,
    },
  });
  const token = randomUUID() + randomUUID();
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: hash(token),
      platform: "WEB",
      deviceId: randomUUID(),
      requestId: randomUUID(),
      expiresAt: new Date(Date.now() + 86400000),
    },
  });
  let profileId: string | undefined;
  if (role === "TRAINER")
    profileId = (
      await db.trainerProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, trainerCode: `PT5-${randomUUID()}` },
      })
    ).id;
  if (role === "MEMBER")
    profileId = (
      await db.memberProfile.create({
        data: { userId: user.id, memberCode: `HV5-${randomUUID()}` },
      })
    ).id;
  return { id: user.id, token, profileId };
}
async function paidMembership(
  u: Actor,
  confirmedAt = new Date(),
  amount = 100000,
  codePrefix = "PA5-",
) {
  return db.$transaction(async (tx) => {
    const m = await tx.membership.create({
      data: {
        code: `PA5-${randomUUID()}`,
        requestId: randomUUID(),
        memberId: u.profileId!,
        packageId: packId,
        packageNameSnapshot: "PA5",
        durationMonthsSnapshot: 1,
        priceSnapshot: amount,
        grantsGymAccessSnapshot: true,
        ptSessionsSnapshot: 3,
        ptSessionsRemaining: 2,
        status: "ACTIVE",
        startsOn: new Date("2045-01-01"),
        endsBefore: new Date("2046-01-01"),
      },
    });
    const payment = await tx.payment.create({
      data: {
        code: `${codePrefix}${randomUUID()}`,
        membershipId: m.id,
        amount,
        status: "CONFIRMED",
        confirmedById: admin.id,
        confirmedAt,
        idempotencyKey: randomUUID(),
      },
    });
    return { membership: m, payment };
  });
}
async function appointment() {
  const { membership } = await paidMembership(member);
  const day = new Date(Date.UTC(2045, 3, ++slotNumber))
    .toISOString()
    .slice(0, 10);
  const startTime = new Date(`${day}T02:00:00Z`),
    endTime = new Date(+startTime + 3600000);
  const slot = await db.workingSlot.create({
    data: {
      trainerId: trainer.profileId!,
      memberId: member.profileId!,
      workDate: new Date(day),
      startTime,
      endTime,
      status: "BOOKED",
    },
  });
  return db.appointment.create({
    data: {
      code: `PA5-${randomUUID()}`,
      memberId: member.profileId!,
      trainerId: trainer.profileId!,
      slotId: slot.id,
      membershipId: membership.id,
      status: "CONFIRMED",
      ptSessionState: "HELD",
    },
  });
}
async function equipment(
  status: "OPERATIONAL" | "OUT_OF_ORDER" | "RETIRED" = "OPERATIONAL",
) {
  return db.equipment.create({
    data: {
      code: `EQ-CARDIO-${Math.floor(Math.random() * 1e9)}`,
      name: "Máy thử PA5",
      category: "CARDIO",
      zone: "TEST",
      status,
      qrCodePayload: `QR-${randomUUID()}`,
    },
  });
}
const qr = (id: string, u = trainer) =>
  api.post(`/api/appointments/${id}/completion-qr`).set(headers(u));
const confirm = (
  id: string,
  qrPayload: string,
  requestId = randomUUID(),
  u = member,
) =>
  api
    .post(`/api/appointments/${id}/confirm-completion`)
    .set(headers(u))
    .send({ qrPayload, requestId });
const incident = (equipmentId: string, u = member, requestId = randomUUID()) =>
  api
    .post("/api/incidents")
    .set(headers(u))
    .send({ equipmentId, incidentType: "DAMAGE", requestId });
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH1sAAAAASUVORK5CYII=",
  "base64",
);
const upload = (u = member) =>
  api
    .post("/api/incidents/uploads")
    .set(headers(u))
    .set("Content-Type", "image/png")
    .send(png);

before(async () => {
  admin = await actor("ADMIN");
  trainer = await actor("TRAINER");
  member = await actor("MEMBER");
  stranger = await actor("MEMBER");
  otherTrainer = await actor("TRAINER");
  packId = (
    await db.package.create({
      data: {
        code: `P5-${randomUUID()}`,
        name: "PA5",
        durationMonths: 1,
        price: 100000,
      },
    })
  ).id;
  app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  api = request(app.getHttpServer());
  completion = app.get(CompletionService);
  completion.now = () => now;
  incidents = app.get(IncidentsService);
  reports = app.get(ReportsService);
  app.get(PtBookingsService).now = () => now;
});
after(async () => {
  await app?.close();
  await db.$disconnect();
});

test("SCRUM-120: commissions isolate trainers, paginate totals, and use Vietnam date boundaries", async () => {
  const ids: string[] = [];
  for (const [createdAt, amountVnd] of [["2049-02-28T17:00:00Z", 100], ["2049-03-31T16:59:59Z", 200], ["2049-03-31T17:00:00Z", 400]] as const) {
    const a = await appointment();
    const r = await db.commissionAccrual.create({ data: { appointmentId: a.id, trainerId: trainer.profileId!, amountVnd, createdAt: new Date(createdAt) } });
    ids.push(r.id);
  }
  try {
    const url = "/api/commissions/my?month=2049-03&pageSize=1";
    const res = await api.get(url).set(headers(trainer));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.total, 2); assert.equal(res.body.totalVnd, "300");
    assert.equal(res.body.items.length, 1); assert.equal(res.body.items[0].amountVnd, 200);
    assert.equal((await api.get(url).set(headers(otherTrainer))).body.total, 0);
    assert.equal((await api.get(url).set(headers(member))).status, 403);
    assert.equal((await api.get("/api/commissions?month=2049-03").set(headers(trainer))).status, 403);
    const all = await api.get(`/api/commissions?month=2049-03&trainerId=${trainer.profileId}`).set(headers(admin));
    assert.equal(all.body.totalVnd, "300");
    for (const q of ["month=2049-13", "from=2049-02-30&to=2049-03-01", "month=2049-03&from=2049-03-01", "pageSize=0", `trainerId=${otherTrainer.profileId}`])
      assert.equal((await api.get(`/api/commissions/my?${q}`).set(headers(trainer))).status, 400, q);
  } finally { await db.commissionAccrual.deleteMany({ where: { id: { in: ids } } }); }
});

test("SCRUM-120: reject is Admin-only, replay-safe, and writes equipment history/audit once", async () => {
  const eq = await equipment();
  const created = await api.post(`/api/equipments/${eq.id}/incidents`).set(headers(admin)).send({ description: "False alarm", severity: "LOW" });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.incidents.find((r: { status: string }) => r.status === "OPEN").id;
  assert.equal(await db.incidentNotice.count({ where: { incidentId: id } }), 1);
  const detail = await api.get(`/api/incidents/${id}`).set(headers(admin));
  assert.equal(detail.body.equipmentCode, eq.code); assert.equal(detail.body.equipmentName, eq.name);
  const endpoint = `/api/incidents/${id}/reject`, body = { requestId: randomUUID(), reason: "Duplicate report" };
  assert.equal((await api.post(endpoint).set(headers(member)).send(body)).status, 403);
  assert.equal((await api.post(endpoint).set(headers(admin)).send({ ...body, reason: " " })).status, 400);
  const responses = await Promise.all([api.post(endpoint).set(headers(admin)).send(body), api.post(endpoint).set(headers(admin)).send(body)]);
  assert.equal(responses[0].status, 200, JSON.stringify(responses[0].body));
  assert.deepEqual(responses[0].body, responses[1].body);
  assert.equal(responses[0].body.status, "REJECTED");
  assert.equal((await db.equipment.findUniqueOrThrow({ where: { id: eq.id } })).status, "OPERATIONAL");
  assert.equal(await db.auditLog.count({ where: { entityId: id, action: "INCIDENT_REJECT" } }), 1);
  assert.equal(await db.equipmentHistory.count({ where: { equipmentId: eq.id, action: "INCIDENT_REJECTED" } }), 1);
  assert.equal((await api.post(endpoint).set(headers(admin)).send({ ...body, requestId: randomUUID() })).status, 409);
  assert.equal((await api.post(endpoint).set(headers(admin)).send({ ...body, reason: "Different" })).status, 409);
});

test("SCRUM-120: rejection keeps RETIRED equipment and pagination is opt-in", async () => {
  const eq = await equipment("RETIRED");
  const inc = await db.equipmentIncident.create({ data: { equipmentId: eq.id, description: "Old report", severity: "LOW", reportedById: admin.id } });
  const r = await api.post(`/api/incidents/${inc.id}/reject`).set(headers(admin)).send({ requestId: randomUUID(), reason: "Archived" });
  assert.equal(r.status, 200);
  assert.equal((await db.equipment.findUniqueOrThrow({ where: { id: eq.id } })).status, "RETIRED");
  const legacy = await api.get("/api/equipments").set(headers(admin));
  const paged = await api.get("/api/equipments?page=1&pageSize=1").set(headers(admin));
  assert.equal(legacy.body.page, undefined); assert.equal(paged.body.total, legacy.body.items.length);
  assert.equal(paged.body.items.length, 1); assert.deepEqual(paged.body.items[0], legacy.body.items[0]);
  assert.deepEqual(paged.body.overview, legacy.body.overview);
  assert.equal((await api.get("/api/equipments?page=0").set(headers(admin))).status, 400);
});

test("SCRUM-120: reports require server capability and FCM errors do not expose tokens", async () => {
  await assert.rejects(reports.operations({ id: admin.id, role: "ADMIN", displayName: "Admin", email: "test@example.com", phone: null, capabilities: [] }, { from: "2049-01-01", to: "2049-01-01" }), /REPORTS_VIEW/);
  const sent: string[] = [];
  const fcm = new FcmPushAdapter("unused", async message => { sent.push(message.token); });
  const message = { token: "private-device-token", title: "Incident", body: "Review required" };
  await fcm.sendPush(message); assert.deepEqual(sent, [message.token]); assert.equal(fcm.mode, "FCM");
  const failing = new FcmPushAdapter("unused", async () => { throw new Error(message.token); });
  await assert.rejects(failing.sendPush(message), { message: "PUSH_UNAVAILABLE" });
});

test("UC09: ownership, ended-time guard, signed QR, atomic completion and stable idempotency", async () => {
  const a = await appointment();
  assert.equal(
    (await api.post(`/api/appointments/${a.id}/completion-qr`)).status,
    401,
  );
  assert.equal((await qr(a.id, member)).status, 403);
  assert.equal((await qr(a.id, otherTrainer)).status, 403);
  const slot = await db.workingSlot.findUniqueOrThrow({
    where: { id: a.slotId },
  });
  completion.now = () => new Date(+slot.endTime - 1);
  assert.equal((await qr(a.id)).body.code, "SESSION_NOT_ENDED");
  completion.now = () => slot.endTime;
  const issued = await qr(a.id);
  assert.equal(issued.status, 201, JSON.stringify(issued.body));
  assert.match(issued.body.manualCode, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
  assert.equal(
    +new Date(issued.body.expiresAt) - +new Date(issued.body.serverNow),
    60000,
  );
  assert.equal(
    (await confirm(a.id, issued.body.qrPayload, randomUUID(), stranger)).status,
    403,
  );
  assert.equal(
    (await confirm(a.id, issued.body.qrPayload + "x")).body.code,
    "QR_INVALID",
  );
  const tampered =
    issued.body.qrPayload.slice(0, -1) +
    (issued.body.qrPayload.endsWith("0") ? "1" : "0");
  assert.equal((await confirm(a.id, tampered)).body.code, "QR_INVALID");
  const id = randomUUID();
  const [x, y] = await Promise.all([
    confirm(a.id, issued.body.qrPayload, id),
    confirm(a.id, issued.body.qrPayload, id),
  ]);
  assert.equal(x.status, 200, JSON.stringify(x.body));
  assert.deepEqual(x.body, y.body);
  assert.equal(x.body.appointment.status, "COMPLETED");
  assert.equal(x.body.appointment.ptSessionState, "CONSUMED");
  assert.equal(x.body.commission.amountVnd, 50000);
  assert.equal(
    await db.commissionAccrual.count({ where: { appointmentId: a.id } }),
    1,
  );
  assert.equal(
    (await db.membership.findUniqueOrThrow({ where: { id: a.membershipId } }))
      .ptSessionsRemaining,
    2,
  );
  assert.equal(
    (await confirm(a.id, issued.body.qrPayload, randomUUID())).status,
    409,
  );
  assert.equal(
    (await confirm(a.id, issued.body.qrPayload + "x", id)).body.code,
    "IDEMPOTENCY_KEY_REUSED",
  );
  // A newly constructed service (restart) can verify persistent replay records without raw QR storage.
  const restarted = new CompletionService(app.get(PrismaService));
  restarted.onModuleInit();
  restarted.now = () => slot.endTime;
  const replay = await restarted.confirm(
    {
      id: member.id,
      role: "MEMBER",
      displayName: "Member",
      email: null,
      phone: null,
    },
    a.id,
    { requestId: id, qrPayload: issued.body.qrPayload },
  );
  assert.deepEqual(replay, x.body);
  const persisted = await db.completionChallenge.findFirstOrThrow({
    where: { appointmentId: a.id },
  });
  assert.equal(persisted.payloadHash, hash(issued.body.qrPayload));
  assert.ok(persisted.consumedAt);
  completion.now = () => now;
});

test("UC09: renewal revokes old challenge; expiry boundary and cross-appointment payloads fail", async () => {
  const a = await appointment(),
    b = await appointment();
  const first = await qr(a.id),
    second = await qr(a.id);
  assert.equal(
    (await confirm(a.id, first.body.qrPayload)).body.code,
    "QR_ALREADY_USED",
  );
  assert.equal(
    (await confirm(b.id, second.body.qrPayload)).body.code,
    "QR_INVALID",
  );
  completion.now = () => new Date(second.body.expiresAt);
  assert.equal(
    (await confirm(a.id, second.body.qrPayload)).body.code,
    "QR_EXPIRED",
  );
  completion.now = () => now;
  assert.equal(
    (await db.appointment.findUniqueOrThrow({ where: { id: a.id } })).status,
    "CONFIRMED",
  );
  assert.equal(
    await db.commissionAccrual.count({ where: { appointmentId: a.id } }),
    0,
  );
});

test("UC09: 5-char manual code confirms completion, normalizes case/whitespace, and respects revocation/expiry", async () => {
  const a = await appointment(),
    b = await appointment();
  const first = await qr(a.id),
    second = await qr(a.id);
  assert.match(first.body.manualCode, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
  assert.match(second.body.manualCode, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
  if (first.body.manualCode !== second.body.manualCode) {
    assert.equal(
      (await confirm(a.id, first.body.manualCode)).body.code,
      "QR_ALREADY_USED",
    );
  }
  assert.equal(
    (await confirm(b.id, second.body.manualCode)).body.code,
    "QR_INVALID",
  );
  completion.now = () => new Date(second.body.expiresAt);
  assert.equal(
    (await confirm(a.id, second.body.manualCode)).body.code,
    "QR_EXPIRED",
  );
  completion.now = () => now;
  const fresh = await qr(a.id);
  const formatted = `${fresh.body.manualCode.slice(0, 2).toLowerCase()} ${fresh.body.manualCode.slice(2)}`;
  const reqId = randomUUID();
  const ok = await confirm(a.id, formatted, reqId);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.appointment.status, "COMPLETED");
  assert.equal(ok.body.commission.amountVnd, 50000);
  const replay = await confirm(a.id, formatted, reqId);
  assert.deepEqual(replay.body, ok.body);
  assert.equal(
    (await confirm(a.id, fresh.body.manualCode, randomUUID())).body.code,
    "APPOINTMENT_NOT_CONFIRMED",
  );
});

test("UC09: different concurrent request IDs / NO_SHOW race have exactly one terminal transition", async () => {
  const a = await appointment();
  const issued = await qr(a.id);
  const res = await Promise.all([
    confirm(a.id, issued.body.qrPayload),
    confirm(a.id, issued.body.qrPayload),
  ]);
  assert.deepEqual(res.map((r) => r.status).sort(), [200, 409]);
  const b = await appointment();
  const q = await qr(b.id);
  const race = await Promise.all([
    confirm(b.id, q.body.qrPayload),
    api.post(`/api/appointments/${b.id}/verify-no-show`).set(headers(admin)),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  const final = await db.appointment.findUniqueOrThrow({ where: { id: b.id } });
  assert.equal(
    await db.commissionAccrual.count({ where: { appointmentId: b.id } }),
    final.status === "COMPLETED" ? 1 : 0,
  );
});

test("UC09: transaction rollback preserves challenge/appointment when accrual write fails", async () => {
  const a = await appointment();
  const issued = await qr(a.id);
  // Force a real database unique conflict after the status update (no mocked transaction).
  await db.commissionAccrual.create({
    data: { appointmentId: a.id, trainerId: a.trainerId, amountVnd: 1 },
  });
  assert.equal((await confirm(a.id, issued.body.qrPayload)).status, 500);
  assert.equal(
    (await db.appointment.findUniqueOrThrow({ where: { id: a.id } })).status,
    "CONFIRMED",
  );
  assert.equal(
    (
      await db.completionChallenge.findFirstOrThrow({
        where: { appointmentId: a.id },
      })
    ).consumedAt,
    null,
  );
  await db.commissionAccrual.deleteMany({ where: { appointmentId: a.id } });
  assert.equal((await confirm(a.id, issued.body.qrPayload)).status, 200);
});

test("UC11: safe lookup and real private image storage enforce identity/MIME/expiry", async () => {
  const eq = await equipment();
  const found = await api
    .get("/api/incidents/equipment-lookup")
    .query({ code: eq.code })
    .set(headers(member));
  assert.equal(found.status, 200);
  assert.equal(found.body.qrCodePayload, undefined);
  assert.equal(
    (
      await api
        .get("/api/incidents/equipment-lookup")
        .query({ qrPayload: eq.qrCodePayload })
        .set(headers(trainer))
    ).status,
    200,
  );
  assert.equal(
    (
      await api
        .get("/api/incidents/equipment-lookup")
        .query({ code: eq.code, qrPayload: eq.qrCodePayload })
        .set(headers(member))
    ).status,
    400,
  );
  assert.equal(
    (await api.get("/api/equipments").set(headers(member))).status,
    403,
  );
  assert.equal(
    (
      await api
        .get("/api/incidents/equipment-lookup")
        .query({ code: (await equipment("RETIRED")).code })
        .set(headers(member))
    ).body.code,
    "EQUIPMENT_RETIRED",
  );
  assert.equal(
    (
      await api
        .post("/api/incidents/uploads")
        .set(headers(member))
        .set("Content-Type", "image/png")
        .send(Buffer.from("fake"))
    ).status,
    400,
  );
  assert.equal(
    (
      await api
        .post("/api/incidents/uploads")
        .set(headers(member))
        .set("Content-Type", "text/plain")
        .send("fake")
    ).status,
    415,
  );
  assert.equal(
    (
      await api
        .post("/api/incidents/uploads")
        .set(headers(member))
        .set("Content-Type", "image/png")
        .send(Buffer.alloc(5 * 1024 * 1024 + 1))
    ).status,
    413,
  );
  const image = await upload();
  assert.equal(image.status, 201, JSON.stringify(image.body));
  assert.equal(
    (await api.get(image.body.contentPath).set(headers(member))).status,
    200,
  );
  assert.equal(
    (await api.get(image.body.contentPath).set(headers(stranger))).status,
    403,
  );
  await db.incidentImage.update({
    where: { id: image.body.id },
    data: { expiresAt: new Date(0) },
  });
  assert.equal(
    (await api.get(image.body.contentPath).set(headers(member))).body.code,
    "IMAGE_EXPIRED",
  );
  assert.equal(
    (
      await api.post("/api/incidents").set(headers(member)).send({
        requestId: randomUUID(),
        equipmentId: eq.id,
        incidentType: "OTHER",
        description: " ",
      })
    ).status,
    400,
  );
});

test("UC11: expired worker leases recover, concurrent workers claim each event once, and inbox survives", async () => {
  const eq = await equipment();
  const row = await db.equipmentIncident.create({
    data: { equipmentId: eq.id, description: "Outbox lease fixture" },
  });
  const event = await db.incidentNotice.create({
    data: {
      incidentId: row.id,
      kind: "INCIDENT_REPORTED",
      status: "PROCESSING",
      attempts: 1,
      leaseUntil: new Date(0),
      createdAt: new Date(0),
    },
  });
  const exhausted = await db.incidentNotice.create({
    data: {
      incidentId: row.id,
      kind: "INCIDENT_SUPPLEMENTED",
      status: "PROCESSING",
      attempts: 5,
      leaseUntil: new Date(0),
      createdAt: new Date(0),
    },
  });
  await db.pushDevice.create({
    data: {
      userId: admin.id,
      deviceId: randomUUID(),
      platform: "WEB",
      pushToken: "valid-worker-fixture",
    },
  });
  const messages: string[] = [];
  // This is an explicit test adapter, not a claim of real FCM delivery.
  const adapter: SimulatedPushAdapter = {
    async sendPush(message) {
      if (message.data?.eventId === event.id) messages.push(message.token);
    },
  };
  const one = new IncidentNoticesService(app.get(PrismaService), adapter);
  const two = new IncidentNoticesService(app.get(PrismaService), adapter);
  const deviceCount = await db.pushDevice.count({
    where: { enabled: true, user: { role: "ADMIN", status: "ACTIVE" } },
  });
  await Promise.all([one.dispatch(), two.dispatch()]);
  const sent = await db.incidentNotice.findUniqueOrThrow({
    where: { id: event.id },
  });
  assert.equal(sent.status, "SENT");
  assert.equal(sent.attempts, 2);
  assert.equal(
    messages.length,
    deviceCount,
    "each enabled device received the event once in this competing-worker run",
  );
  assert.ok(messages.includes("valid-worker-fixture"));
  const failed = await db.incidentNotice.findUniqueOrThrow({
    where: { id: exhausted.id },
  });
  assert.equal(failed.status, "FAILED");
  assert.equal(failed.lastError, "MAX_ATTEMPTS_REACHED");
  assert.ok(await db.equipmentIncident.findUnique({ where: { id: row.id } }));
});

test("UC11: atomic create, duplicate replay, attachments, ownership and Admin UC10 resolution", async () => {
  const u = await actor("MEMBER"),
    eq = await equipment(),
    image = await upload(u),
    requestId = randomUUID();
  const payload = {
    equipmentId: eq.id,
    incidentType: "ELECTRICAL",
    description: "Có tia lửa",
    imageIds: [image.body.id],
    requestId,
  };
  const [x, y] = await Promise.all([
    api.post("/api/incidents").set(headers(u)).send(payload),
    api.post("/api/incidents").set(headers(u)).send(payload),
  ]);
  assert.equal(x.status, 201, JSON.stringify(x.body));
  assert.deepEqual(x.body, y.body);
  assert.equal(x.body.severity, "HIGH");
  assert.equal(x.body.images.length, 1);
  assert.equal(
    (await db.equipment.findUniqueOrThrow({ where: { id: eq.id } })).status,
    "OUT_OF_ORDER",
  );
  assert.equal(
    await db.equipmentHistory.count({
      where: { equipmentId: eq.id, action: "INCIDENT_REPORTED" },
    }),
    1,
  );
  assert.equal(
    await db.incidentNotice.count({ where: { incidentId: x.body.id } }),
    1,
  );
  assert.equal(
    (
      await api
        .post("/api/incidents")
        .set(headers(u))
        .send({ ...payload, description: "khác" })
    ).body.code,
    "IDEMPOTENCY_KEY_REUSED",
  );
  assert.equal(
    (await api.get(`/api/incidents/${x.body.id}`).set(headers(stranger)))
      .status,
    403,
  );
  const supplementId = randomUUID();
  const supplement = {
    requestId: supplementId,
    description: "Thông tin bổ sung",
  };
  assert.equal(
    (
      await api
        .post(`/api/incidents/${x.body.id}/supplements`)
        .set(headers(stranger))
        .send(supplement)
    ).status,
    403,
  );
  assert.equal(
    (
      await api
        .post(`/api/incidents/${x.body.id}/supplements`)
        .set(headers(u))
        .send(supplement)
    ).status,
    200,
  );
  assert.equal(
    (
      await api
        .post(`/api/incidents/${x.body.id}/supplements`)
        .set(headers(u))
        .send(supplement)
    ).status,
    200,
  );
  assert.equal(
    await db.incidentSupplement.count({ where: { incidentId: x.body.id } }),
    1,
  );
  assert.equal(
    (
      await api
        .get("/api/incidents")
        .query({ status: "OPEN", pageSize: 1 })
        .set(headers(admin))
    ).status,
    200,
  );
  assert.equal(
    (
      await api
        .get("/api/incidents")
        .query({ pageSize: 51 })
        .set(headers(admin))
    ).status,
    400,
  );
  const resolved = await api
    .post(`/api/equipments/${eq.id}/resolve-maintenance`)
    .set(headers(admin))
    .send({ resolutionNote: "Đã sửa", nextStatus: "OPERATIONAL" });
  assert.equal(resolved.status, 200, JSON.stringify(resolved.body));
  assert.equal(
    (
      await api
        .post(`/api/incidents/${x.body.id}/supplements`)
        .set(headers(u))
        .send({ ...supplement, requestId: randomUUID() })
    ).body.code,
    "INCIDENT_CLOSED",
  );
  // Bound images remain available to their owner/Admin even after the upload TTL.
  await db.incidentImage.update({
    where: { id: image.body.id },
    data: { expiresAt: new Date(0) },
  });
  assert.equal(
    (await api.get(image.body.contentPath).set(headers(admin))).status,
    200,
  );
});

test("UC11: competing reporters / bad attachments rollback without duplicate history", async () => {
  const a = await actor("MEMBER"),
    b = await actor("TRAINER"),
    eq = await equipment();
  const [x, y] = await Promise.all([incident(eq.id, a), incident(eq.id, b)]);
  assert.deepEqual([x.status, y.status].sort(), [201, 409]);
  const eq2 = await equipment(),
    foreignImage = await upload(a);
  const bad = await api
    .post("/api/incidents")
    .set(headers(b))
    .send({
      requestId: randomUUID(),
      equipmentId: eq2.id,
      incidentType: "DAMAGE",
      imageIds: [foreignImage.body.id],
    });
  assert.equal(bad.status, 400);
  assert.equal(
    (await db.equipment.findUniqueOrThrow({ where: { id: eq2.id } })).status,
    "OPERATIONAL",
  );
  assert.equal(
    await db.equipmentIncident.count({ where: { equipmentId: eq2.id } }),
    0,
  );
  assert.equal(
    await db.equipmentHistory.count({ where: { equipmentId: eq2.id } }),
    0,
  );
});

test("UC11: rate limit is persistent and outbox failures do not roll back incidents", async () => {
  const u = await actor("MEMBER");
  for (let n = 0; n < 5; n++)
    assert.equal((await incident((await equipment()).id, u)).status, 201);
  assert.equal((await incident((await equipment()).id, u)).status, 429);
  await db.pushDevice.create({
    data: {
      userId: admin.id,
      deviceId: randomUUID(),
      platform: "WEB",
      pushToken: "invalid-test-device",
    },
  });
  assert.equal(
    (await api.get("/api/incidents/notifications").set(headers(u))).status,
    403,
  );
  assert.equal(
    (
      await api
        .post("/api/incidents/notifications/dispatch")
        .set(headers(admin))
    ).status,
    200,
  );
  const notices = await api
    .get("/api/incidents/notifications")
    .set(headers(admin));
  assert.equal(notices.body.pushMode, "SIMULATED");
  assert.ok(notices.body.total > 0);
  assert.ok(
    await db.incidentNotice.count({
      where: { status: "FAILED", lastError: "PUSH_UNAVAILABLE" },
    }),
  );
  assert.equal((await api.get("/api/incidents").set(headers(u))).body.total, 5);
});

test("UC17: VN date boundaries, all-history first purchase, test exclusions and honest unavailable metrics", async () => {
  const u = await actor("MEMBER"),
    repeat = await actor("MEMBER");
  const from = "2048-01-01",
    to = "2048-01-01",
    start = new Date("2047-12-31T17:00:00Z");
  const baseline = (
    await api
      .get("/api/reports/operations")
      .query({ from, to })
      .set(headers(admin))
  ).body;
  const old = await paidMembership(repeat, new Date(+start - 1), 100000);
  await paidMembership(repeat, start, 200000);
  const first = await paidMembership(u, new Date(+start + 1000), 300000);
  await paidMembership(u, new Date(+start + 86400000), 400000);
  await paidMembership(await actor("MEMBER"), start, 500000, "GD-TESTQR-");
  // Check-in with durable event at the local midnight boundary; duplicate requests aren't records.
  const scanner = await db.checkInScanner.create({
    data: {
      sessionId: (
        await db.session.findFirstOrThrow({ where: { userId: admin.id } })
      ).id,
      adminId: admin.id,
      deviceId: randomUUID(),
      label: "PA5 report",
    },
  });
  const transaction = await db.checkInTransaction.create({
    data: {
      id: randomUUID(),
      scannerId: scanner.id,
      payloadHash: hash("PA5 REPORT"),
      result: {},
    },
  });
  await db.checkInRecord.create({
    data: {
      transactionId: transaction.id,
      memberId: u.profileId!,
      membershipId: first.membership.id,
      checkedInAt: start,
    },
  });
  const result = await api
    .get("/api/reports/operations")
    .query({ from, to, bucket: "DAY" })
    .set(headers(admin));
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(
    BigInt(result.body.metrics.collectedVnd.value) -
      BigInt(baseline.metrics.collectedVnd.value),
    500000n,
  );
  assert.equal(
    result.body.metrics.firstTimePurchasers.value -
      baseline.metrics.firstTimePurchasers.value,
    1,
  );
  assert.equal(
    result.body.metrics.checkIns.value - baseline.metrics.checkIns.value,
    1,
  );
  assert.equal(
    result.body.checkInsByHour[0].count - baseline.checkInsByHour[0].count,
    1,
  );
  assert.equal(result.body.series.length, 1);
  for (const metric of [
    "refundedVnd",
    "netCollectedVnd",
    "ptUtilization",
    "churn",
    "retention",
  ]) {
    assert.equal(result.body.metrics[metric].value, null);
    assert.equal(
      result.body.metrics[metric].dataStatus,
      "INSUFFICIENT_HISTORY",
    );
  }
  assert.equal(
    (
      await api
        .get("/api/reports/operations")
        .query({ from, to })
        .set(headers(member))
    ).body.code,
    "REPORT_FORBIDDEN",
  );
  assert.equal(
    (
      await api
        .get("/api/reports/operations")
        .query({ from: "2048-02-30", to })
        .set(headers(admin))
    ).status,
    400,
  );
  assert.equal(
    (
      await api
        .get("/api/reports/operations")
        .query({ from: to, to: "2047-01-01" })
        .set(headers(admin))
    ).status,
    400,
  );
  assert.equal(
    (
      await api
        .get("/api/reports/operations")
        .query({ from: "2040-01-01", to: "2042-01-01" })
        .set(headers(admin))
    ).status,
    400,
  );
  const empty = await api
    .get("/api/reports/operations")
    .query({ from: "2049-12-30", to: "2050-01-01", bucket: "YEAR" })
    .set(headers(admin));
  assert.equal(empty.body.metrics.collectedVnd.value, "0");
  assert.equal(empty.body.series.length, 2);
  assert.equal(
    (await api.get("/api/dashboard").set(headers(admin))).status,
    200,
  );
});

test("UC11: three-image cap and reused upload rollback supplements; legacy incident is still readable", async () => {
  const u = await actor("MEMBER"),
    eq = await equipment();
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push((await upload(u)).body.id);
  const created = await api.post("/api/incidents").set(headers(u)).send({
    requestId: randomUUID(),
    equipmentId: eq.id,
    incidentType: "NOISE",
    imageIds: ids,
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.images.length, 3);
  assert.equal(created.body.severity, "MEDIUM");
  const fourth = await upload(u);
  assert.equal(
    (
      await api
        .post(`/api/incidents/${created.body.id}/supplements`)
        .set(headers(u))
        .send({
          requestId: randomUUID(),
          description: "Thêm ảnh",
          imageIds: [fourth.body.id],
        })
    ).status,
    400,
  );
  assert.equal(
    await db.incidentSupplement.count({
      where: { incidentId: created.body.id },
    }),
    0,
  );
  const eq2 = await equipment();
  assert.equal(
    (
      await api
        .post("/api/incidents")
        .set(headers(u))
        .send({
          requestId: randomUUID(),
          equipmentId: eq2.id,
          incidentType: "DAMAGE",
          imageIds: [ids[0]],
        })
    ).body.code,
    "IMAGE_UNAVAILABLE",
  );
  assert.equal(
    await db.equipmentIncident.count({ where: { equipmentId: eq2.id } }),
    0,
  );
  const legacy = await api
    .post(`/api/equipments/${eq2.id}/incidents`)
    .set(headers(admin))
    .send({ description: "Legacy Admin UC10", severity: "LOW" });
  assert.equal(legacy.status, 201);
  const row = await db.equipmentIncident.findFirstOrThrow({
    where: { equipmentId: eq2.id },
  });
  const detail = await api.get(`/api/incidents/${row.id}`).set(headers(admin));
  assert.equal(detail.body.incidentType, null);
  assert.deepEqual(detail.body.images, []);
});

test("UC09: different config affects new accruals only; expired QR stays rejected after service restart", async () => {
  const a = await appointment(),
    issued = await qr(a.id);
  const original = await confirm(a.id, issued.body.qrPayload);
  assert.equal(original.status, 200);
  process.env.PT_COMMISSION_PER_SESSION_VND = "75000";
  const restarted = new CompletionService(app.get(PrismaService));
  restarted.onModuleInit();
  restarted.now = () => now;
  const b = await appointment();
  const user = {
    id: member.id,
    role: "MEMBER" as const,
    displayName: "Test",
    email: null,
    phone: null,
  };
  const code = await restarted.issue(
    { ...user, id: trainer.id, role: "TRAINER" },
    b.id,
  );
  restarted.now = () => new Date(code.expiresAt);
  await assert.rejects(
    () =>
      restarted.confirm(user, b.id, {
        requestId: randomUUID(),
        qrPayload: code.qrPayload,
      }),
    (e: any) => e.getResponse().code === "QR_EXPIRED",
  );
  restarted.now = () => now;
  const finished = await restarted.confirm(user, b.id, {
    requestId: randomUUID(),
    qrPayload: code.qrPayload,
  });
  assert.equal(finished.commission.amountVnd, 75000);
  assert.equal(
    (
      await db.commissionAccrual.findUniqueOrThrow({
        where: { appointmentId: a.id },
      })
    ).amountVnd,
    50000,
  );
  for (const value of ["-1", "1.5", "NaN", "2147483648"]) {
    process.env.PT_COMMISSION_PER_SESSION_VND = value;
    assert.throws(() =>
      new CompletionService(app.get(PrismaService)).onModuleInit(),
    );
  }
  process.env.PT_COMMISSION_PER_SESSION_VND = "50000";
});
