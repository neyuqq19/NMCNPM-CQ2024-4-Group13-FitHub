import "reflect-metadata";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import request from "supertest";
import { PrismaClient } from "@prisma/client";
import { AppModule } from "../src/app.module";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
import { RegistrationService } from "../src/modules/auth/registration.service";
import { verifyPassword } from "../src/modules/auth/password";

const target = new URL(
  process.env.DATABASE_URL || "postgresql://invalid/invalid",
);
if (
  !["localhost", "127.0.0.1"].includes(target.hostname) ||
  target.pathname !== "/fithub_test"
)
  throw Error("Requires isolated fithub_test");

const db = new PrismaClient();
let app: Awaited<ReturnType<typeof NestFactory.create>>,
  api: ReturnType<typeof request>,
  service: RegistrationService;

const prefix = "reg-" + randomUUID();
const password = "MobileTest!2026";
const phones: string[] = [];
const phoneSeed = randomInt(100000, 999999);
let serial = 0;

const nextPhone = () => {
  const value = `03${phoneSeed}${String(++serial).padStart(2, "0")}`;
  phones.push(value);
  return value;
};
const nextEmail = () => `${prefix}-${++serial}@example.com`;
const body = (phone: string, extra: Record<string, unknown> = {}) => ({
  displayName: "Hội viên mới",
  phone,
  password,
  confirmPassword: password,
  ...extra,
});
const login = (
  identifier: string,
  deviceId = randomUUID(),
  requestId = randomUUID(),
) =>
  api.post("/api/auth/login").send({
    identifier,
    password,
    platform: "MOBILE",
    deviceId,
    requestId,
  });

before(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  api = request(app.getHttpServer());
  service = app.get(RegistrationService);
});

after(async () => {
  const users = await db.user.findMany({
    where: {
      OR: [{ phone: { in: phones } }, { email: { startsWith: prefix } }],
    },
    select: { id: true },
  });
  await db.memberProfile.deleteMany({
    where: { userId: { in: users.map((u) => u.id) } },
  });
  await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
  await app.close();
  await db.$disconnect();
});

test("UC01-01: validates name, 10-digit VN phone, optional email, strong password and confirmPassword", async () => {
  assert.equal(
    (await api.post("/api/auth/register").send(body(nextPhone(), { displayName: "   " }))).status,
    400,
  );
  for (const badPhone of ["0123456789", "091234567", "09123456789", "abc"]) {
    assert.equal(
      (await api.post("/api/auth/register").send(body(badPhone))).status,
      400,
    );
  }
  for (const weakPwd of [
    "Short!1",
    "lowercase!1",
    "UPPERCASE!1",
    "NoSpecial123",
    "NoNumber!abc",
  ]) {
    assert.equal(
      (
        await api
          .post("/api/auth/register")
          .send(body(nextPhone(), { password: weakPwd, confirmPassword: weakPwd }))
      ).status,
      400,
    );
  }
  assert.equal(
    (
      await api
        .post("/api/auth/register")
        .send(body(nextPhone(), { confirmPassword: "Mismatch!2026" }))
    ).status,
    400,
  );
  assert.equal(
    (
      await api
        .post("/api/auth/register")
        .send(body(nextPhone(), { email: "not-an-email" }))
    ).status,
    400,
  );

  const phone = nextPhone();
  const res = await api.post("/api/auth/register").send(
    body(`+84 ${phone.slice(1, 4)}.${phone.slice(4, 7)}.${phone.slice(7)}`, {
      displayName: "  Nguyễn Văn A  ",
      email: "   ",
    }),
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.registered, true);
  assert.equal(res.body.phone, phone);
  assert.equal(res.body.email, null);
  assert.equal(res.body.displayName, "Nguyễn Văn A");

  const stored = await db.user.findUniqueOrThrow({
    where: { phone },
    include: { memberProfile: true },
  });
  assert.equal(stored.status, "ACTIVE");
  assert.ok(stored.verifiedAt);
  assert.equal(stored.displayName, "Nguyễn Văn A");
  assert.equal(stored.email, null);
  assert.equal(await verifyPassword(password, stored.passwordHash!), true);
  assert.ok(stored.memberProfile?.memberCode.startsWith("HV"));

  const loggedIn = await login(phone);
  assert.equal(loggedIn.status, 200);
  assert.equal(loggedIn.body.membership.state, "NONE");
});

test("UC01-02: optional email is normalized and allows login by phone or email", async () => {
  const phone = nextPhone();
  const rawEmail = `UPPER-${prefix}-${serial}@EXAMPLE.COM`;
  const res = await api
    .post("/api/auth/register")
    .send(body(phone, { email: rawEmail }));
  assert.equal(res.status, 201);
  assert.equal(res.body.email, rawEmail.toLowerCase());

  const byPhone = await login(phone);
  assert.equal(byPhone.status, 200);
  const byEmail = await login(rawEmail.toLowerCase());
  assert.equal(byEmail.status, 200);
  assert.equal(
    (
      await api
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${byEmail.body.accessToken}`)
    ).status,
    200,
  );
  assert.equal(
    (
      await api
        .get("/api/auth/membership")
        .set("Authorization", `Bearer ${byEmail.body.accessToken}`)
    ).body.state,
    "NONE",
  );
});

test("UC01-03: duplicate phone and duplicate email are rejected atomically under concurrent requests", async () => {
  const phone = nextPhone();
  const attempts = await Promise.all([
    api.post("/api/auth/register").send(body(phone)),
    api.post("/api/auth/register").send(body(phone)),
  ]);
  assert.deepEqual(
    attempts.map((r) => r.status).sort(),
    [201, 409],
  );
  assert.equal(await db.user.count({ where: { phone } }), 1);

  const email = nextEmail();
  const firstWithEmail = await api
    .post("/api/auth/register")
    .send(body(nextPhone(), { email }));
  assert.equal(firstWithEmail.status, 201);
  const duplicateEmail = await api
    .post("/api/auth/register")
    .send(body(nextPhone(), { email }));
  assert.equal(duplicateEmail.status, 409);
  assert.equal(duplicateEmail.body.code, "EMAIL_ALREADY_REGISTERED");
});

test("UC02: retry returns a usable session and concurrent devices leave one active session", async () => {
  const phone = nextPhone();
  await service.register(body(phone));
  const device = randomUUID(),
    req = randomUUID();
  const first = await login(phone, device, req),
    retry = await login(phone, device, req);
  assert.equal(first.status, 200);
  assert.equal(retry.body.accessToken, first.body.accessToken);
  assert.equal(
    (
      await api
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${retry.body.accessToken}`)
    ).status,
    200,
  );
  const attempts = await Promise.all([login(phone), login(phone)]);
  assert.ok(attempts.every((r) => r.status === 200));
  const user = await db.user.findUniqueOrThrow({ where: { phone } });
  assert.equal(
    await db.session.count({ where: { userId: user.id, revokedAt: null } }),
    1,
  );
  const valid = await Promise.all(
    attempts.map((r) =>
      api
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${r.body.accessToken}`),
    ),
  );
  assert.deepEqual(valid.map((r) => r.status).sort(), [200, 401]);
});

test("UC02: five simultaneous wrong passwords lock account and valid password cannot bypass lock", async () => {
  const phone = nextPhone();
  await service.register(body(phone));
  const attempts = await Promise.all(
    Array.from({ length: 5 }, () =>
      api.post("/api/auth/login").send({
        identifier: phone,
        password: "WrongPassword!9",
        platform: "MOBILE",
        deviceId: randomUUID(),
        requestId: randomUUID(),
      }),
    ),
  );
  assert.ok(attempts.every((r) => r.status === 401 || r.status === 403));
  const user = await db.user.findUniqueOrThrow({ where: { phone } });
  assert.ok(user.loginLockedUntil && user.loginLockedUntil > new Date());
  assert.equal((await login(phone)).status, 403);
});

test("UC02: blocks TRAINER on MOBILE platform and returns REPORTS_VIEW capability only for ADMIN", async () => {
  const { hashPassword } = await import("../src/modules/auth/password");
  const pwdHash = await hashPassword(password);
  const adminEmail = `${prefix}-admin@example.com`;
  const trainerEmail = `${prefix}-trainer@example.com`;
  await db.user.createMany({
    data: [
      {
        email: adminEmail,
        displayName: "Admin Cap",
        passwordHash: pwdHash,
        role: "ADMIN",
        status: "ACTIVE",
        verifiedAt: new Date(),
      },
      {
        email: trainerEmail,
        displayName: "Trainer Mobile Block",
        passwordHash: pwdHash,
        role: "TRAINER",
        status: "ACTIVE",
        verifiedAt: new Date(),
      },
    ],
  });

  const trainerMobile = await login(trainerEmail);
  assert.equal(trainerMobile.status, 403);
  assert.equal(trainerMobile.body.code, "PLATFORM_FORBIDDEN");

  const adminWeb = await api.post("/api/auth/login").send({
    identifier: adminEmail,
    password,
    platform: "WEB",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(adminWeb.status, 200);
  assert.deepEqual(adminWeb.body.user.capabilities, ["REPORTS_VIEW"]);

  const adminMe = await api
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${adminWeb.body.accessToken}`);
  assert.equal(adminMe.status, 200);
  assert.deepEqual(adminMe.body.capabilities, ["REPORTS_VIEW"]);

  const phone = nextPhone();
  await service.register(body(phone));
  const memberRes = await login(phone);
  assert.equal(memberRes.status, 200);
  assert.deepEqual(memberRes.body.user.capabilities, []);
});
