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
import { hashPassword } from "../src/modules/auth/password";

const url = new URL(process.env.DATABASE_URL || "postgresql://invalid/invalid");
if (
  !["127.0.0.1", "localhost"].includes(url.hostname) ||
  url.pathname !== "/fithub_test"
)
  throw new Error("Requires isolated fithub_test.");
const db = new PrismaClient();
let app: Awaited<ReturnType<typeof NestFactory.create>>;
let api: ReturnType<typeof request>;
let adminId: string, token: string, trainerToken: string;
const suffix = randomUUID();
const password = "FitHubTest!2026";
const email = `admin-${suffix}@example.com`;
const users: string[] = [];
const auth = () => `Bearer ${token}`;
const uniqueEmail = () => `uc04-${randomUUID()}@example.com`;
async function login(identifier: string, platform = "WEB") {
  return api.post("/api/auth/login").send({
    identifier,
    password,
    platform,
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
}
before(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  api = request(app.getHttpServer());
  const passwordHash = await hashPassword(password);
  for (const role of ["ADMIN", "TRAINER"] as const) {
    const user = await db.user.create({
      data: {
        email: role === "ADMIN" ? email : `trainer-${suffix}@example.com`,
        displayName: "UC04 test",
        passwordHash,
        status: "ACTIVE",
        verifiedAt: new Date(),
        role,
      },
    });
    users.push(user.id);
    const res = await login(user.email!);
    assert.equal(res.status, 200);
    if (role === "ADMIN") {
      token = res.body.accessToken;
      adminId = user.id;
    } else trainerToken = res.body.accessToken;
  }
});
after(async () => {
  // Delete only this run's fixtures; never truncate the database.
  const audit = await db.auditLog.findMany({
    where: { actorId: adminId },
    select: { entityId: true },
  });
  const profiles = await db.memberProfile.findMany({
    where: { id: { in: audit.map((a) => a.entityId) } },
  });
  users.push(...profiles.map((p) => p.userId));
  const allUserIds = [...new Set(users)];
  await db.auditLog.deleteMany({
    where: {
      OR: [
        { actorId: { in: allUserIds } },
        { entityId: { in: profiles.map((p) => p.id) } },
      ],
    },
  });
  await db.memberProfile.deleteMany({
    where: { id: { in: profiles.map((p) => p.id) } },
  });
  await db.user.deleteMany({ where: { id: { in: allUserIds } } });
  await app.close();
  await db.$disconnect();
});

test("UC04-01: auth, role, pagination, search and 404", async () => {
  assert.equal((await api.get("/api/members")).status, 401);
  assert.equal(
    (
      await api
        .get("/api/members")
        .set("Authorization", `Bearer ${trainerToken}`)
    ).status,
    403,
  );
  assert.equal(
    (await api.get("/api/members?page=0").set("Authorization", auth())).status,
    400,
  );
  const res = await api
    .get("/api/members?q=not-found-" + suffix)
    .set("Authorization", auth());
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 0);
  assert.equal(res.body.pageSize, 20);
  assert.equal(
    (await api.get("/api/members/" + randomUUID()).set("Authorization", auth()))
      .status,
    404,
  );
});
test("UC04-02: validation and auto-activated account with temporary password persisted", async () => {
  const { STRONG_PASSWORD_REGEX } = await import("@fithub/contracts");
  const invalid = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "New" });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.body.fieldErrors.contact);
  const email = uniqueEmail();
  const created = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({
      displayName: "  Nguyễn Hội Viên  ",
      email: `  ${email.toUpperCase()} `,
      injuryHistory: null,
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.accountStatus, "ACTIVE");
  assert.ok(created.body.verifiedAt);
  assert.match(created.body.temporaryPassword, STRONG_PASSWORD_REGEX);
  assert.equal(created.body.email, email);
  assert.equal(created.body.injuryHistory, null);
  assert.equal("passwordHash" in created.body, false);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  assert.ok(user.passwordHash);
  assert.ok(user.verifiedAt);
  const page = await api
    .get("/api/members?status=ACTIVE&pageSize=1&q=" + email)
    .set("Authorization", auth());
  assert.equal(page.body.items.length, 1);
  assert.equal(page.body.total, 1);
  const byName = await api
    .get("/api/members?q=" + encodeURIComponent("nguyen hoi vien"))
    .set("Authorization", auth());
  assert.ok(
    byName.body.items.some((m: { id: string }) => m.id === created.body.id),
  );
  const fetched = await api
    .get("/api/members/" + created.body.id)
    .set("Authorization", auth());
  assert.equal(fetched.body.displayName, "Nguyễn Hội Viên");
  assert.equal("temporaryPassword" in fetched.body, false);
  const mobileLogin = await api.post("/api/auth/login").send({
    identifier: email,
    password: created.body.temporaryPassword,
    platform: "MOBILE",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(mobileLogin.status, 200);
});
test("UC04-03: duplicate create including concurrent requests makes one profile", async () => {
  const body = { displayName: "Concurrent", email: uniqueEmail() };
  const results = await Promise.all(
    [1, 2].map(() =>
      api.post("/api/members").set("Authorization", auth()).send(body),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await db.user.count({ where: { email: body.email } }), 1);
  const existing = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send(body);
  assert.equal(existing.body.code, "MEMBER_EXISTS");
  assert.ok(existing.body.memberId);
  const role = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "Wrong role", email });
  assert.equal(role.status, 409);
  assert.equal(role.body.code, "CONTACT_ROLE_CONFLICT");
});
test("UC04-04: attach an existing member only after explicit confirmation", async () => {
  const member = await db.user.create({
    data: { displayName: "Existing", email: uniqueEmail() },
  });
  users.push(member.id);
  const body = { displayName: "Existing", email: member.email, heightCm: 170 };
  const first = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send(body);
  assert.equal(first.status, 409);
  assert.equal(first.body.existingUserId, member.id);
  const second = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ ...body, existingUserId: member.id });
  assert.equal(second.status, 201);
  assert.equal(
    await db.memberProfile.count({ where: { userId: member.id } }),
    1,
  );
  const other = await db.user.create({
    data: { displayName: "Other", phone: "098" + String(Date.now()).slice(-7) },
  });
  users.push(other.id);
  const conflict = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ ...body, phone: other.phone });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, "CONTACT_CONFLICT");
});
test("UC04-05: update, field validation, email immutability and optimistic concurrency", async () => {
  const created = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "Before", email: uniqueEmail() });
  const id = created.body.id;
  for (const extra of [
    { heightCm: -1 },
    { weightKg: 0 },
    { heightCm: 0.001 },
    { dateOfBirth: "2099-01-01" },
    { dateOfBirth: "2026-02-30" },
    { email: uniqueEmail() },
  ]) {
    assert.equal(
      (
        await api
          .patch("/api/members/" + id)
          .set("Authorization", auth())
          .send({ displayName: "After", version: 0, ...extra })
      ).status,
      400,
    );
  }
  const updated = await api
    .patch("/api/members/" + id)
    .set("Authorization", auth())
    .send({ displayName: "After", heightCm: 175, version: 0 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.version, 1);
  const stale = await api
    .patch("/api/members/" + id)
    .set("Authorization", auth())
    .send({ displayName: "Stale", version: 0 });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, "VERSION_CONFLICT");
  const simultaneous = await Promise.all(
    ["A", "B"].map((displayName) =>
      api
        .patch("/api/members/" + id)
        .set("Authorization", auth())
        .send({ displayName, version: 1 }),
    ),
  );
  assert.deepEqual(simultaneous.map((r) => r.status).sort(), [200, 409]);
});
test("UC04 phone: Admin adds and changes normalized phone; Mobile reads fresh contact and login alias", async () => {
  const created = await api.post('/api/members').set('Authorization',auth())
    .send({displayName:'Phone profile',email:uniqueEmail()});
  assert.equal(created.status,201);
  const profile=await db.memberProfile.findUniqueOrThrow({where:{id:created.body.id}});
  await db.user.update({where:{id:profile.userId},data:{status:'ACTIVE',verifiedAt:new Date(),passwordHash:await hashPassword(password)}});
  const phone='09'+randomInt(10000000,100000000);
  const updated=await api.patch('/api/members/'+profile.id).set('Authorization',auth())
    .send({displayName:'Phone profile',phone:'+84 '+phone.slice(1),version:0});
  assert.equal(updated.status,200);assert.equal(updated.body.phone,phone);assert.equal(updated.body.version,1);
  const mobile=await login(phone,'MOBILE');assert.equal(mobile.status,200);
  const contact=await api.get('/api/members/me').set('Authorization','Bearer '+mobile.body.accessToken);
  assert.equal(contact.body.phone,phone);
  const otherPhone='08'+randomInt(10000000,100000000);
  const changed=await api.patch('/api/members/'+profile.id).set('Authorization',auth())
    .send({displayName:'Phone profile',phone:otherPhone,version:1});
  assert.equal(changed.status,200);assert.equal(changed.body.version,2);
  const fresh=await api.get('/api/members/me').set('Authorization','Bearer '+mobile.body.accessToken);
  assert.equal(fresh.body.phone,otherPhone);
  const audit=await db.auditLog.findFirstOrThrow({where:{entityId:profile.id,action:'MEMBER_UPDATE'},orderBy:{createdAt:'desc'}});
  assert.ok(audit.changedFields.includes('phone'));
  const self=await api.patch('/api/members/me').set('Authorization','Bearer '+mobile.body.accessToken)
    .send({displayName:'Phone profile',phone,version:2});
  assert.equal(self.status,400);
  const invalid=await api.patch('/api/members/'+profile.id).set('Authorization',auth())
    .send({displayName:'Phone profile',phone:'12345',version:2});
  assert.equal(invalid.status,400);assert.ok(invalid.body.fieldErrors.phone);
});

test("UC04 phone: competing Admin updates cannot take the same phone or remove the only login contact", async () => {
  const created=await Promise.all([0,1].map(i=>api.post('/api/members').set('Authorization',auth())
    .send({displayName:'Phone race '+i,email:uniqueEmail()})));
  assert.ok(created.every(r=>r.status===201));
  const phone='09'+randomInt(10000000,100000000);
  const updates=await Promise.all(created.map(r=>api.patch('/api/members/'+r.body.id).set('Authorization',auth())
    .send({displayName:'Changed',phone,version:0})));
  assert.deepEqual(updates.map(r=>r.status).sort(),[200,409]);
  assert.equal(updates.find(r=>r.status===409)!.body.code,'CONTACT_CONFLICT');
  assert.equal(await db.user.count({where:{phone}}),1);
  const loser=created[updates.findIndex(r=>r.status===409)].body.id;
  const untouched=await db.memberProfile.findUniqueOrThrow({where:{id:loser},include:{user:true}});
  assert.equal(untouched.version,0);assert.equal(untouched.user.phone,null);
  const only=await api.post('/api/members').set('Authorization',auth())
    .send({displayName:'Phone only',phone:'08'+randomInt(10000000,100000000)});
  assert.equal(only.status,201);
  const clear=await api.patch('/api/members/'+only.body.id).set('Authorization',auth())
    .send({displayName:'Phone only',phone:null,version:0});
  assert.equal(clear.status,400);assert.ok(clear.body.fieldErrors.phone);
});

test("UC04-06: deactivate revokes sessions, preserves package/payment, blocks writes and login", async () => {
  const memberEmail = uniqueEmail();
  const created = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "Deactivate", email: memberEmail });
  const profile = await db.memberProfile.findUniqueOrThrow({
    where: { id: created.body.id },
  });
  await db.user.update({
    where: { id: profile.userId },
    data: {
      status: "ACTIVE",
      verifiedAt: new Date(),
      passwordHash: await hashPassword(password),
    },
  });
  const pkg = await db.package.create({
    data: {
      code: randomUUID(),
      name: "UC04 history",
      price: 500000,
      durationMonths: 1,
    },
  });
  const membership = await db.membership.create({
    data: {
      code: randomUUID(),
      requestId: randomUUID(),
      memberId: profile.id,
      packageId: pkg.id,
      packageNameSnapshot: pkg.name,
      durationMonthsSnapshot: 1,
      priceSnapshot: pkg.price,
      grantsGymAccessSnapshot: true,
      startsOn: new Date("2026-11-01"),
      endsBefore: new Date("2026-12-01"),
    },
  });
  const payment = await db.payment.create({
    data: {
      code: randomUUID(),
      membershipId: membership.id,
      amount: 500000,
      idempotencyKey: randomUUID(),
    },
  });
  const history = await api
    .get("/api/members/" + profile.id)
    .set("Authorization", auth());
  assert.equal(history.body.purchaseHistory.length, 1);
  assert.equal(history.body.purchaseHistory[0].packageName, pkg.name);
  assert.equal(history.body.purchaseHistory[0].price, 500000);
  assert.equal(history.body.totalSpent, 0);
  assert.equal(history.body.purchaseHistory[0].payment.code, payment.code);
  assert.equal(history.body.purchaseHistory[0].payment.status, "PENDING");
  assert.equal(
    "idempotencyKey" in history.body.purchaseHistory[0].payment,
    false,
  );
  const session = await login(memberEmail, "MOBILE");
  assert.equal(session.status, 200);
  assert.equal(
    (
      await api
        .post("/api/members/" + profile.id + "/deactivate")
        .set("Authorization", auth())
        .send({ version: 0, reason: "" })
    ).status,
    400,
  );
  const res = await api
    .post("/api/members/" + profile.id + "/deactivate")
    .set("Authorization", auth())
    .send({ version: 0, reason: "Hội viên yêu cầu" });
  assert.equal(res.status, 201);
  assert.equal(res.body.accountStatus, "DEACTIVATED");
  assert.equal(
    (
      await api
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${session.body.accessToken}`)
    ).status,
    401,
  );
  assert.equal((await login(memberEmail, "MOBILE")).status, 403);
  assert.equal(
    (
      await api
        .patch("/api/members/" + profile.id)
        .set("Authorization", auth())
        .send({ displayName: "No", version: 1 })
    ).status,
    409,
  );
  const log = await db.auditLog.findFirstOrThrow({
    where: { entityId: profile.id, action: "MEMBER_DEACTIVATE" },
  });
  assert.equal(log.reason, "Hội viên yêu cầu");
  assert.equal(await db.membership.count({ where: { id: membership.id } }), 1);
  assert.equal(await db.payment.count({ where: { id: payment.id } }), 1);
  await db.payment.delete({ where: { id: payment.id } });
  await db.membership.delete({ where: { id: membership.id } });
  await db.package.delete({ where: { id: pkg.id } });
});
test("UC04-07: logout revokes server session", async () => {
  const session = await login(email);
  const header = `Bearer ${session.body.accessToken}`;
  assert.equal(
    (await api.post("/api/auth/logout").set("Authorization", header)).status,
    200,
  );
  assert.equal(
    (await api.get("/api/auth/me").set("Authorization", header)).status,
    401,
  );
});

test("UC04-08: overview counts all profiles and only confirmed payments contribute to spending", async () => {
  assert.equal((await api.get("/api/members/overview")).status, 401);
  assert.equal(
    (
      await api
        .get("/api/members/overview")
        .set("Authorization", `Bearer ${trainerToken}`)
    ).status,
    403,
  );
  const overview = await api
    .get("/api/members/overview")
    .set("Authorization", auth());
  assert.equal(overview.status, 200);
  assert.equal(overview.body.total, await db.memberProfile.count());
  assert.equal(
    overview.body.total,
    overview.body.active +
      overview.body.pendingVerification +
      overview.body.unavailable,
  );
  const created = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "Overview fixture", email: uniqueEmail() });
  assert.equal(created.body.totalSpent, 0);
  assert.ok(created.body.createdAt);
  const updated = await api
    .get("/api/members/overview")
    .set("Authorization", auth());
  assert.equal(updated.body.total, overview.body.total + 1);
  assert.equal(updated.body.active, overview.body.active + 1);
});

test("UC04-09: admin resets password (activates pending, clears lock, revokes sessions) and member updates /api/members/me", async () => {
  const { STRONG_PASSWORD_REGEX } = await import("@fithub/contracts");
  const memberEmail = uniqueEmail();
  const created = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "Reset Self", email: memberEmail });
  assert.equal(created.status, 201);
  assert.equal(created.body.accountStatus, "ACTIVE");
  const createdProfile = await db.memberProfile.findUniqueOrThrow({
    where: { id: created.body.id },
  });
  await db.user.update({
    where: { id: createdProfile.userId },
    data: { status: "PENDING_VERIFY", passwordHash: null, verifiedAt: null },
  });

  assert.equal(
    (
      await api
        .post(`/api/members/${created.body.id}/reset-password`)
        .set("Authorization", `Bearer ${trainerToken}`)
    ).status,
    403,
  );

  const resetRes = await api
    .post(`/api/members/${created.body.id}/reset-password`)
    .set("Authorization", auth());
  assert.equal(resetRes.status, 200);
  assert.match(resetRes.body.temporaryPassword, STRONG_PASSWORD_REGEX);
  assert.equal(resetRes.body.accountStatus, "ACTIVE");

  const memberLogin = await api.post("/api/auth/login").send({
    identifier: memberEmail,
    password: resetRes.body.temporaryPassword,
    platform: "MOBILE",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(memberLogin.status, 200);
  const memberAuth = `Bearer ${memberLogin.body.accessToken}`;

  assert.equal(
    (await api.get("/api/members/me").set("Authorization", auth())).status,
    403,
  );
  const me = await api.get("/api/members/me").set("Authorization", memberAuth);
  assert.equal(me.status, 200);
  assert.equal(me.body.displayName, "Reset Self");

  const stale = await api
    .patch("/api/members/me")
    .set("Authorization", memberAuth)
    .send({ displayName: "Stale", version: me.body.version + 1 });
  assert.equal(stale.status, 409);

  const updated = await api
    .patch("/api/members/me")
    .set("Authorization", memberAuth)
    .send({
      displayName: "Nguyễn Minh Mới",
      dateOfBirth: "1998-05-20",
      gender: "MALE",
      address: "Quận 1, TP.HCM",
      version: me.body.version,
    });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.displayName, "Nguyễn Minh Mới");
  assert.equal(updated.body.dateOfBirth, "1998-05-20");
  assert.equal(updated.body.gender, "MALE");
  assert.equal(updated.body.address, "Quận 1, TP.HCM");
  assert.equal(updated.body.version, me.body.version + 1);

  const resetAgain = await api
    .post(`/api/members/${created.body.id}/reset-password`)
    .set("Authorization", auth());
  assert.equal(resetAgain.status, 200);
  assert.equal(resetAgain.body.sessionsRevoked, 1);
  assert.equal(
    (await api.get("/api/members/me").set("Authorization", memberAuth)).status,
    401,
  );
});

test("UC04-10: member changes password via POST /api/auth/change-password", async () => {
  const memberEmail = uniqueEmail();
  const created = await api
    .post("/api/members")
    .set("Authorization", auth())
    .send({ displayName: "Change Pwd", email: memberEmail });
  assert.equal(created.status, 201);
  const tempPassword: string = created.body.temporaryPassword;
  const newPassword = "NewFitHub!2027";
  const profile = await db.memberProfile.findUniqueOrThrow({
    where: { id: created.body.id },
  });
  users.push(profile.userId);

  assert.equal(
    (
      await api.post("/api/auth/change-password").send({
        currentPassword: tempPassword,
        newPassword,
        confirmPassword: newPassword,
      })
    ).status,
    401,
  );

  const loginRes = await api.post("/api/auth/login").send({
    identifier: memberEmail,
    password: tempPassword,
    platform: "MOBILE",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(loginRes.status, 200);
  const memberAuth = `Bearer ${loginRes.body.accessToken}`;

  const wrongCurrent = await api
    .post("/api/auth/change-password")
    .set("Authorization", memberAuth)
    .send({
      currentPassword: "WrongPassword!1",
      newPassword,
      confirmPassword: newPassword,
    });
  assert.equal(wrongCurrent.status, 400);
  assert.equal(wrongCurrent.body.code, "INVALID_CURRENT_PASSWORD");
  assert.equal(
    (await api.get("/api/auth/me").set("Authorization", memberAuth)).status,
    200,
  );

  const weak = await api
    .post("/api/auth/change-password")
    .set("Authorization", memberAuth)
    .send({
      currentPassword: tempPassword,
      newPassword: "weak",
      confirmPassword: "weak",
    });
  assert.equal(weak.status, 400);
  assert.equal(weak.body.code, "WEAK_PASSWORD");

  const mismatch = await api
    .post("/api/auth/change-password")
    .set("Authorization", memberAuth)
    .send({
      currentPassword: tempPassword,
      newPassword,
      confirmPassword: "DifferentPassword!1",
    });
  assert.equal(mismatch.status, 400);
  assert.equal(mismatch.body.code, "PASSWORD_MISMATCH");

  const same = await api
    .post("/api/auth/change-password")
    .set("Authorization", memberAuth)
    .send({
      currentPassword: tempPassword,
      newPassword: tempPassword,
      confirmPassword: tempPassword,
    });
  assert.equal(same.status, 400);
  assert.equal(same.body.code, "SAME_PASSWORD");

  const changed = await api
    .post("/api/auth/change-password")
    .set("Authorization", memberAuth)
    .send({
      currentPassword: tempPassword,
      newPassword,
      confirmPassword: newPassword,
    });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.changed, true);

  assert.equal(
    (await api.get("/api/auth/me").set("Authorization", memberAuth)).status,
    200,
  );

  const oldLogin = await api.post("/api/auth/login").send({
    identifier: memberEmail,
    password: tempPassword,
    platform: "MOBILE",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await api.post("/api/auth/login").send({
    identifier: memberEmail,
    password: newPassword,
    platform: "MOBILE",
    deviceId: randomUUID(),
    requestId: randomUUID(),
  });
  assert.equal(newLogin.status, 200);

  const audit = await db.auditLog.findFirstOrThrow({
    where: { actorId: profile.userId, action: "PASSWORD_CHANGE" },
  });
  assert.deepEqual(audit.changedFields, ["passwordHash"]);
  const event = await db.authEvent.findFirstOrThrow({
    where: { userId: profile.userId, result: "PASSWORD_CHANGED" },
  });
  assert.ok(event.id);
});
