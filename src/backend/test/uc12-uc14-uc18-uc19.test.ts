// UC12, UC14, UC18, UC19 — Integration tests against PostgreSQL (isolated fithub_test only).
import "reflect-metadata";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { PrismaClient, type Role } from "@prisma/client";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { hashPassword } from "../src/modules/auth/password";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
import { seedUc12Catalog, UC12_SEED_EXERCISES } from "../prisma/seed-uc12";

const url = new URL(process.env.DATABASE_URL || "postgresql://invalid/invalid");
if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/fithub_test") {
  throw Error("PA5 integration tests require isolated fithub_test.");
}

process.env.AI_PROVIDER_MODE = "FAKE";

const db = new PrismaClient();
let app: Awaited<ReturnType<typeof NestFactory.create>>;
let api: ReturnType<typeof request>;
let passwordHash: string;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function createAccount(role: Role = "MEMBER") {
  const user = await db.user.create({
    data: {
      email: `pa5-${randomUUID()}@example.com`,
      displayName: `User ${role}`,
      passwordHash,
      role,
      status: "ACTIVE",
      verifiedAt: new Date(),
    },
  });
  let memberId: string | null = null;
  if (role === "MEMBER") {
    const mp = await db.memberProfile.create({
      data: { userId: user.id, memberCode: `PA5-${randomUUID().slice(0, 8)}` },
    });
    memberId = mp.id;
  }
  const token = randomUUID() + randomUUID();
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: createHash("sha256").update(token).digest("hex"),
      requestId: randomUUID(),
      deviceId: randomUUID(),
      platform: "MOBILE",
      expiresAt: new Date(Date.now() + 86400_000),
    },
  });
  return { userId: user.id, memberId, token };
}

before(async () => {
  passwordHash = await hashPassword("Pa5IntegrationTest!123");
  await seedUc12Catalog(db);
  app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  api = request(app.getHttpServer());
});

after(async () => {
  if (app) await app.close();
  await db.$disconnect();
});

test("UC12 integration: pagination, combined q+muscle filter, role isolation, empty history", async () => {
  const member = await createAccount("MEMBER");
  const trainer = await createAccount("TRAINER");
  const admin = await createAccount("ADMIN");

  // Pagination across all ACTIVE exercises in UC12 seed
  const expectedActiveCount = await db.exercise.count({ where: { status: "ACTIVE" } });
  const pageSize = 5;
  const totalPages = Math.ceil(expectedActiveCount / pageSize);
  const allIds: string[] = [];
  for (let p = 1; p <= totalPages; p++) {
    const res = await api.get(`/api/exercises?page=${p}&pageSize=${pageSize}`).set(auth(member.token)).expect(200);
    assert.equal(res.body.total, expectedActiveCount);
    allIds.push(...res.body.items.map((x: any) => x.id));
  }
  assert.equal(allIds.length, expectedActiveCount);
  assert.equal(new Set(allIds).size, expectedActiveCount);

  // Combined q + muscle filter uses AND (not overwritten OR)
  const filtered = await api
    .get("/api/exercises?q=bench&muscle=CHEST")
    .set(auth(member.token))
    .expect(200);
  assert.ok(filtered.body.total >= 1);
  assert.ok(filtered.body.items.every((x: any) => x.name.toLowerCase().includes("bench")));
  assert.ok(
    filtered.body.items.every((x: any) =>
      ["AVAILABLE", "UNAVAILABLE", "UNKNOWN"].includes(x.equipmentState),
    ),
  );

  // Detail exposes equipmentStatus.instances without admin qrCodePayload or notes
  const detail = await api
    .get(`/api/exercises/${filtered.body.items[0].id}`)
    .set(auth(member.token))
    .expect(200);
  assert.ok(Array.isArray(detail.body.equipmentStatus.instances));
  for (const inst of detail.body.equipmentStatus.instances) {
    assert.ok(inst.id && inst.code && inst.name && inst.zone);
    assert.equal(inst.qrCodePayload, undefined);
    assert.equal(inst.notes, undefined);
  }

  // Role permissions
  await api.get("/api/exercises/filters").set(auth(trainer.token)).expect(200);
  await api.get("/api/exercises/filters").set(auth(admin.token)).expect(403);
  await api
    .get("/api/exercises/11111111-1111-4111-8111-111111111101/history")
    .set(auth(trainer.token))
    .expect(403);

  // Empty history returns []
  const emptyHist = await api
    .get("/api/exercises/11111111-1111-4111-8111-111111111110/history")
    .set(auth(member.token))
    .expect(200);
  assert.deepEqual(emptyHist.body, []);
});

test("UC14 integration: recovery 48h/72h, excludes IN_PROGRESS & isCompleted=false, owner isolation", async () => {
  const m1 = await createAccount("MEMBER");
  const m2 = await createAccount("MEMBER");
  const now = Date.now();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

  // Completed session 10h ago (RED for CHEST)
  await api
    .post("/api/workouts")
    .set(auth(m1.token))
    .send({
      title: "Completed Chest",
      performedOn: today,
      performedAt: new Date(now - 10 * 3600_000).toISOString(),
      status: "COMPLETED",
      exercises: [
        {
          exerciseId: "11111111-1111-4111-8111-111111111101",
          exerciseName: "Bench Press",
          isCompleted: true,
          sets: [{ setType: "R", reps: 5, weightKg: 80 }],
        },
      ],
    })
    .expect(201);

  // IN_PROGRESS session 2h ago for QUADS -> must NOT affect recovery
  await api
    .post("/api/workouts")
    .set(auth(m1.token))
    .send({
      title: "In Progress Quads",
      performedOn: today,
      performedAt: new Date(now - 2 * 3600_000).toISOString(),
      status: "IN_PROGRESS",
      exercises: [
        {
          exerciseId: "11111111-1111-4111-8111-111111111108",
          exerciseName: "Back Squat",
          isCompleted: false,
          sets: [{ setType: "R", reps: 5, weightKg: 100 }],
        },
      ],
    })
    .expect(201);

  const prog1 = await api.get(`/api/progress/my?from=${today}&to=${today}`).set(auth(m1.token)).expect(200);
  const chest = prog1.body.recoveryHeatmap.find((h: any) => h.muscleGroup === "CHEST");
  const quads = prog1.body.recoveryHeatmap.find((h: any) => h.muscleGroup === "QUADS");
  assert.equal(chest.status, "RED");
  assert.equal(quads.status, "NO_DATA");

  // Member 2 has NO_DATA (no leakage)
  const prog2 = await api.get(`/api/progress/my?from=${today}&to=${today}`).set(auth(m2.token)).expect(200);
  assert.equal(prog2.body.freshness, "NO_DATA");
});

test("UC14 integration: PUT /api/progress/my/body-metrics validates, persists, enforces idempotency and reflects in GET /api/progress/my", async () => {
  const m1 = await createAccount("MEMBER");
  const trainer = await createAccount("TRAINER");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

  await db.memberProfile.update({
    where: { id: m1.memberId! },
    data: { dateOfBirth: new Date("2000-03-19T00:00:00Z"), gender: "MALE" },
  });

  // Role forbidden for TRAINER
  await api
    .put("/api/progress/my/body-metrics")
    .set(auth(trainer.token))
    .send({ requestId: randomUUID(), heightCm: 170, weightKg: 68, activityLevel: "MODERATE" })
    .expect(403);

  // Validation error -> 400 VALIDATION_ERROR with fieldErrors
  const bad = await api
    .put("/api/progress/my/body-metrics")
    .set(auth(m1.token))
    .send({ requestId: randomUUID(), heightCm: 50, weightKg: 68, activityLevel: "MODERATE" })
    .expect(400);
  assert.equal(bad.body.code, "VALIDATION_ERROR");
  assert.ok(bad.body.fieldErrors?.heightCm);

  // Valid update + idempotent retry + mismatch 409
  const reqId = randomUUID();
  const payload = { requestId: reqId, heightCm: 170, weightKg: 68, activityLevel: "MODERATE" };
  const updated = await api
    .put("/api/progress/my/body-metrics")
    .set(auth(m1.token))
    .send(payload)
    .expect(200);
  assert.equal(updated.body.bmi, 23.5);
  assert.equal(updated.body.bmiCategory, "Bình thường");
  assert.ok(updated.body.bmr > 1500 && updated.body.tdee > 2300);
  assert.deepEqual(updated.body.missingInputs, []);

  const replay = await api
    .put("/api/progress/my/body-metrics")
    .set(auth(m1.token))
    .send(payload)
    .expect(200);
  assert.equal(replay.body.measuredAt, updated.body.measuredAt);

  await api
    .put("/api/progress/my/body-metrics")
    .set(auth(m1.token))
    .send({ ...payload, weightKg: 70 })
    .expect(409);

  // Reflected in GET /api/progress/my
  const prog = await api.get(`/api/progress/my?from=${today}&to=${today}`).set(auth(m1.token)).expect(200);
  assert.equal(prog.body.bodyMetrics.bmi, 23.5);
  assert.equal(prog.body.bodyMetrics.tdee, updated.body.tdee);
});

test("UC18 integration: preview idempotency, stale draft version conflict, atomic apply & current", async () => {
  const m1 = await createAccount("MEMBER");
  const m2 = await createAccount("MEMBER");

  const init = await api.get("/api/ai/training-plans/my/current").set(auth(m1.token)).expect(200);
  assert.equal(init.body.plan, null);

  const req1 = randomUUID();
  const payload1 = {
    requestId: req1,
    goal: "FITNESS",
    daysPerWeek: 2,
    availableDays: ["MON", "THU"],
    sessionMinutes: 45,
    equipmentCodes: ["BODYWEIGHT", "BARBELL"],
    healthDisclosure: { status: "NOT_ANSWERED" },
  };
  const d1 = await api.post("/api/ai/training-plans/preview").set(auth(m1.token)).send(payload1).expect(201);
  assert.equal(d1.body.version, 1);

  // Same requestId + different payload -> 409 IDEMPOTENCY_KEY_REUSED
  await api
    .post("/api/ai/training-plans/preview")
    .set(auth(m1.token))
    .send({ ...payload1, goal: "FAT_LOSS" })
    .expect(409);

  // Member 2 cannot apply Member 1's draft
  await api
    .post(`/api/ai/training-plans/${d1.body.draftId}/apply`)
    .set(auth(m2.token))
    .send({ requestId: randomUUID(), expectedVersion: 1 })
    .expect(403);

  // Create newer draft v2 -> v1 becomes stale
  const d2 = await api
    .post("/api/ai/training-plans/preview")
    .set(auth(m1.token))
    .send({ ...payload1, requestId: randomUUID() })
    .expect(201);
  assert.equal(d2.body.version, 2);

  await api
    .post(`/api/ai/training-plans/${d1.body.draftId}/apply`)
    .set(auth(m1.token))
    .send({ requestId: randomUUID(), expectedVersion: 1 })
    .expect(409);

  // Apply v2 atomically
  const applyReqId = randomUUID();
  const applied = await api
    .post(`/api/ai/training-plans/${d2.body.draftId}/apply`)
    .set(auth(m1.token))
    .send({ requestId: applyReqId, expectedVersion: 2 })
    .expect(201);
  assert.equal(applied.body.version, 2);

  // Idempotent double apply
  const appliedAgain = await api
    .post(`/api/ai/training-plans/${d2.body.draftId}/apply`)
    .set(auth(m1.token))
    .send({ requestId: applyReqId, expectedVersion: 2 })
    .expect(201);
  assert.equal(appliedAgain.body.id, applied.body.id);

  const cur = await api.get("/api/ai/training-plans/my/current").set(auth(m1.token)).expect(200);
  assert.equal(cur.body.plan.id, applied.body.id);
});

test("UC19 integration: chat safety, swap suggestions, atomic replace, SESSION_CHANGED & idempotency", async () => {
  const m1 = await createAccount("MEMBER");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

  // Acute pain blocked
  await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(m1.token))
    .send({ requestId: randomUUID(), message: "Tôi bị đau nhói vai" })
    .expect(422);

  // Create IN_PROGRESS session
  const sess = await api
    .post("/api/workouts")
    .set(auth(m1.token))
    .send({
      title: "Live Session",
      performedOn: today,
      status: "IN_PROGRESS",
      exercises: [
        {
          exerciseId: "11111111-1111-4111-8111-111111111101",
          exerciseName: "Bench Press",
          isCompleted: true,
          sets: [{ setType: "R", reps: 5, weightKg: 80 }],
        },
        {
          exerciseId: "11111111-1111-4111-8111-111111111102",
          exerciseName: "Dumbbell Chest Press",
          isCompleted: false,
          sets: [{ setType: "R", reps: 10, weightKg: 20 }],
        },
      ],
    })
    .expect(201);

  const targetExId = sess.body.exercises[1].id;
  const swap = await api
    .post("/api/ai/exercise-assistant/swap-suggestions")
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      workoutSessionId: sess.body.id,
      workoutExerciseId: targetExId,
      reason: "EQUIPMENT_OCCUPIED",
    })
    .expect(201);
  assert.ok(swap.body.options.length >= 1 && swap.body.options.length <= 3);
  const newExId = swap.body.options[0].exerciseId;

  // Stale session updatedAt -> 409 SESSION_CHANGED
  await api
    .post(`/api/workouts/${sess.body.id}/exercises/${targetExId}/replace`)
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      suggestionId: swap.body.suggestionId,
      replacementExerciseId: newExId,
      expectedSessionUpdatedAt: "2020-01-01T00:00:00.000Z",
    })
    .expect(409);

  // Valid replace
  const replaceReqId = randomUUID();
  const replaced = await api
    .post(`/api/workouts/${sess.body.id}/exercises/${targetExId}/replace`)
    .set(auth(m1.token))
    .send({
      requestId: replaceReqId,
      suggestionId: swap.body.suggestionId,
      replacementExerciseId: newExId,
      expectedSessionUpdatedAt: sess.body.updatedAt,
    })
    .expect(201);
  assert.equal(replaced.body.newExerciseId, newExId);
  assert.equal(replaced.body.session.exercises[0].exerciseName, "Bench Press");

  // Retry same requestId with different replacementExerciseId -> 409 IDEMPOTENCY_KEY_REUSED
  await api
    .post(`/api/workouts/${sess.body.id}/exercises/${targetExId}/replace`)
    .set(auth(m1.token))
    .send({
      requestId: replaceReqId,
      suggestionId: swap.body.suggestionId,
      replacementExerciseId: swap.body.options[1]?.exerciseId ?? "11111111-1111-4111-8111-111111111104",
      expectedSessionUpdatedAt: sess.body.updatedAt,
    })
    .expect(409);
});

test("Checklist UC12: legacy unmapped log preserved after backfill & broken media URL tolerated", async () => {
  const m1 = await createAccount("MEMBER");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

  // Unmapped free-text workout
  const created = await api
    .post("/api/workouts")
    .set(auth(m1.token))
    .send({
      title: "Legacy Free Text",
      performedOn: today,
      exercises: [{ exerciseName: "Unique Custom Move 999", sets: [{ setType: "R", reps: 10, weightKg: 10 }] }],
    })
    .expect(201);
  assert.equal(created.body.exercises[0].exerciseId, null);

  await seedUc12Catalog(db);
  const afterBackfill = await db.workoutExercise.findUniqueOrThrow({
    where: { id: created.body.exercises[0].id },
  });
  assert.equal(afterBackfill.exerciseId, null);

  // Broken media URL on an ACTIVE exercise still returns 200 detail
  const ex = await db.exercise.create({
    data: {
      code: `EX-BROKEN-MEDIA-${randomUUID().slice(0, 8)}`,
      name: `Broken Media ${randomUUID().slice(0, 6)}`,
      normalizedName: `broken media ${randomUUID().slice(0, 6)}`,
      status: "ACTIVE",
      primaryMuscle: "CORE",
      movementPattern: "CORE",
      equipmentCode: "BODYWEIGHT",
      media: {
        create: [{ type: "IMAGE", url: "javascript:alert(1)", thumbnailUrl: "not-a-valid-url", sortOrder: 0 }],
      },
    },
  });
  const detail = await api.get(`/api/exercises/${ex.id}`).set(auth(m1.token)).expect(200);
  assert.deepEqual(detail.body.media, []);
  await db.exercise.delete({ where: { id: ex.id } });
});

test("Checklist UC18 & UC19: expired draft/suggestion, conversation ownership, NO_SAFE_ALTERNATIVE, DB audit after replace", async () => {
  const m1 = await createAccount("MEMBER");
  const m2 = await createAccount("MEMBER");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

  // Expired draft cannot be applied -> 409 DRAFT_EXPIRED
  const draft = await api
    .post("/api/ai/training-plans/preview")
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      goal: "FITNESS",
      daysPerWeek: 2,
      availableDays: ["MON", "THU"],
      sessionMinutes: 45,
      equipmentCodes: ["BODYWEIGHT"],
      healthDisclosure: { status: "ANSWERED_NONE" },
    })
    .expect(201);
  await db.trainingPlanDraft.update({
    where: { id: draft.body.draftId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });
  await api
    .post(`/api/ai/training-plans/${draft.body.draftId}/apply`)
    .set(auth(m1.token))
    .send({ requestId: randomUUID(), expectedVersion: 1 })
    .expect(409);

  // Conversation ownership: m2 cannot continue m1's conversation
  const chat1 = await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(m1.token))
    .send({ requestId: randomUUID(), message: "Tư thế Plank?" })
    .expect(201);
  await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(m2.token))
    .send({ requestId: randomUUID(), conversationId: chat1.body.conversationId, message: "Tiếp tục" })
    .expect(403);

  // NO_SAFE_ALTERNATIVE for unmapped exercise & expired/other-member suggestion
  const sess = await api
    .post("/api/workouts")
    .set(auth(m1.token))
    .send({
      title: "UC19 Full Check",
      performedOn: today,
      status: "IN_PROGRESS",
      exercises: [
        {
          exerciseId: "11111111-1111-4111-8111-111111111101",
          exerciseName: "Bench Press",
          isCompleted: true,
          sets: [{ setType: "R", reps: 5, weightKg: 80 }],
        },
        {
          exerciseId: "11111111-1111-4111-8111-111111111102",
          exerciseName: "Dumbbell Chest Press",
          isCompleted: false,
          sets: [{ setType: "R", reps: 10, weightKg: 20 }],
        },
        {
          exerciseName: "Unmapped Custom Move",
          isCompleted: false,
          sets: [{ setType: "R", reps: 10, weightKg: 10 }],
        },
      ],
    })
    .expect(201);

  await api
    .post("/api/ai/exercise-assistant/swap-suggestions")
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      workoutSessionId: sess.body.id,
      workoutExerciseId: sess.body.exercises[2].id,
      reason: "PREFERENCE",
    })
    .expect(422);

  const swap = await api
    .post("/api/ai/exercise-assistant/swap-suggestions")
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      workoutSessionId: sess.body.id,
      workoutExerciseId: sess.body.exercises[1].id,
      reason: "EQUIPMENT_OCCUPIED",
    })
    .expect(201);

  // Expire suggestion -> 409 SUGGESTION_EXPIRED
  await db.exerciseSwapSuggestion.update({
    where: { id: swap.body.suggestionId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });
  await api
    .post(`/api/workouts/${sess.body.id}/exercises/${sess.body.exercises[1].id}/replace`)
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      suggestionId: swap.body.suggestionId,
      replacementExerciseId: swap.body.options[0].exerciseId,
      expectedSessionUpdatedAt: sess.body.updatedAt,
    })
    .expect(409);

  // Restore expiry and perform replace, then verify DB audit log + preserved sets/PR
  await db.exerciseSwapSuggestion.update({
    where: { id: swap.body.suggestionId },
    data: { expiresAt: new Date(Date.now() + 600_000) },
  });
  await api
    .post(`/api/workouts/${sess.body.id}/exercises/${sess.body.exercises[1].id}/replace`)
    .set(auth(m1.token))
    .send({
      requestId: randomUUID(),
      suggestionId: swap.body.suggestionId,
      replacementExerciseId: swap.body.options[0].exerciseId,
      expectedSessionUpdatedAt: sess.body.updatedAt,
    })
    .expect(201);

  const logs = await db.exerciseReplacementLog.findMany({
    where: { workoutSessionId: sess.body.id },
  });
  assert.equal(logs.length, 1);
  const completedSets = await db.workoutSet.findMany({
    where: { exerciseId: sess.body.exercises[0].id },
  });
  assert.equal(completedSets.length, 1);
});

test("UC19 integration: chat persists AiMessage, enforces requestId idempotency, and GET /conversations/my reloads history", async () => {
  const m1 = await createAccount("MEMBER");
  const m2 = await createAccount("MEMBER");
  const req1 = randomUUID();

  const first = await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(m1.token))
    .send({ requestId: req1, message: "Hướng dẫn tập ngực với tạ đơn" })
    .expect(201);
  assert.ok(first.body.conversationId);

  // Retry with same requestId & same message -> idempotent, no duplicate messages
  const retry = await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(m1.token))
    .send({ requestId: req1, message: "Hướng dẫn tập ngực với tạ đơn" })
    .expect(201);
  assert.equal(retry.body.conversationId, first.body.conversationId);
  assert.equal(retry.body.answer, first.body.answer);

  // Reusing requestId with different message -> 409 IDEMPOTENCY_KEY_REUSED
  const conflict = await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(m1.token))
    .send({ requestId: req1, message: "Câu hỏi khác" })
    .expect(409);
  assert.equal(conflict.body.code, "IDEMPOTENCY_KEY_REUSED");

  // Reload history via GET /conversations/my
  const history = await api
    .get("/api/ai/exercise-assistant/conversations/my")
    .set(auth(m1.token))
    .expect(200);
  assert.equal(history.body.conversation.conversationId, first.body.conversationId);
  assert.equal(history.body.conversation.messages.length, 2);
  assert.equal(history.body.conversation.messages[0].role, "USER");
  assert.equal(history.body.conversation.messages[1].role, "ASSISTANT");

  // Other member has empty conversation
  const otherHistory = await api
    .get("/api/ai/exercise-assistant/conversations/my")
    .set(auth(m2.token))
    .expect(200);
  assert.equal(otherHistory.body.conversation, null);
});

test("UC14 integration: PUT /api/progress/my/body-metrics updates dateOfBirth & gender and handles OTHER cleanly", async () => {
  const m = await createAccount("MEMBER");
  const resOther = await api
    .put("/api/progress/my/body-metrics")
    .set(auth(m.token))
    .send({
      requestId: randomUUID(),
      heightCm: 170,
      weightKg: 68,
      activityLevel: "MODERATE",
      dateOfBirth: "2000-03-19",
      gender: "OTHER",
    })
    .expect(200);

  assert.equal(resOther.body.dateOfBirth, "2000-03-19");
  assert.equal(resOther.body.gender, "OTHER");
  assert.equal(resOther.body.bmr, null);
  assert.equal(resOther.body.tdee, null);
  assert.deepEqual(resOther.body.missingInputs, []);
  assert.ok(resOther.body.bmrUnavailableReason?.includes("Mifflin-St Jeor"));

  const resMale = await api
    .put("/api/progress/my/body-metrics")
    .set(auth(m.token))
    .send({
      requestId: randomUUID(),
      heightCm: 170,
      weightKg: 68,
      activityLevel: "MODERATE",
      gender: "MALE",
    })
    .expect(200);

  assert.equal(resMale.body.dateOfBirth, "2000-03-19");
  assert.equal(resMale.body.gender, "MALE");
  assert.ok(typeof resMale.body.bmr === "number" && resMale.body.bmr > 0);
  assert.equal(resMale.body.bmrUnavailableReason, null);
});

test("UC18 integration: expired TrainingPlanDrafts are cleaned up to EXPIRED", async () => {
  const m = await createAccount("MEMBER");
  const draft = await api
    .post("/api/ai/training-plans/preview")
    .set(auth(m.token))
    .send({
      requestId: randomUUID(),
      goal: "MUSCLE_GAIN",
      daysPerWeek: 3,
      availableDays: ["MON", "WED", "FRI"],
      sessionMinutes: 45,
      equipmentCodes: ["DUMBBELL", "BODYWEIGHT"],
      healthDisclosure: { status: "ANSWERED_NONE" },
    })
    .expect(201);

  await db.trainingPlanDraft.update({
    where: { id: draft.body.draftId },
    data: { expiresAt: new Date(Date.now() - 60_000) },
  });

  // Trigger lazy cleanup on preview/getMyCurrent
  await api.get("/api/ai/training-plans/my/current").set(auth(m.token)).expect(200);
  // Wait briefly for fire-and-forget cleanup
  await new Promise((r) => setTimeout(r, 100));

  const updated = await db.trainingPlanDraft.findUniqueOrThrow({
    where: { id: draft.body.draftId },
  });
  assert.equal(updated.status, "EXPIRED");
});

test("UC12 integration: ADMIN CRUD (create, update, archive) and role guard", async () => {
  const admin = await createAccount("ADMIN");
  const member = await createAccount("MEMBER");
  const code = `EX-CRUD-${randomUUID().slice(0, 6).toUpperCase()}`;

  await api
    .post("/api/exercises")
    .set(auth(member.token))
    .send({
      code,
      name: `Forbidden ${code}`,
      primaryMuscle: "CHEST",
      movementPattern: "PUSH",
      equipmentCode: "DUMBBELL",
    })
    .expect(403);

  const created = await api
    .post("/api/exercises")
    .set(auth(admin.token))
    .send({
      code,
      name: `Admin Exercise ${code}`,
      primaryMuscle: "CHEST",
      movementPattern: "PUSH",
      equipmentCode: "DUMBBELL",
      equipmentCategory: "FREE_WEIGHT",
    })
    .expect(201);
  assert.equal(created.body.code, code);
  assert.equal(created.body.status, "ACTIVE");

  const updated = await api
    .patch(`/api/exercises/${created.body.id}`)
    .set(auth(admin.token))
    .send({ name: `Updated Exercise ${code}` })
    .expect(200);
  assert.equal(updated.body.name, `Updated Exercise ${code}`);

  const archived = await api
    .post(`/api/exercises/${created.body.id}/archive`)
    .set(auth(admin.token))
    .expect(200);
  assert.equal(archived.body.status, "ARCHIVED");
});

test("UC19 integration: concurrent chat with the same requestId persists exactly one USER/ASSISTANT pair", async () => {
  const m = await createAccount("MEMBER");
  const requestId = randomUUID();
  const send = () =>
    api
      .post("/api/ai/exercise-assistant/chat")
      .set(auth(m.token))
      .send({ requestId, message: "Hướng dẫn tập ngực với tạ đơn" });

  // The in-flight guard (429) or the idempotent replay (201) may answer the second
  // request, depending on timing. Either way only one pair may be stored.
  const [a, b] = await Promise.all([send(), send()]);
  const statuses = [a.status, b.status];
  assert.ok(statuses.every((s) => s === 201 || s === 429), `unexpected statuses ${statuses}`);
  assert.ok(statuses.includes(201), "one request must succeed");

  const rows = await db.aiMessage.findMany({
    where: { requestId, conversation: { memberId: m.memberId! } },
  });
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => r.role).sort(), ["ASSISTANT", "USER"]);

  // After both settle, a retry is a plain replay of the stored answer.
  const ok = a.status === 201 ? a : b;
  const replay = await send().expect(201);
  assert.equal(replay.body.conversationId, ok.body.conversationId);
  assert.equal(replay.body.answer, ok.body.answer);
  assert.equal(await db.aiMessage.count({ where: { requestId } }), 2);
});

test("UC19 integration: a requestId cannot be replayed by another member", async () => {
  const owner = await createAccount("MEMBER");
  const other = await createAccount("MEMBER");
  const requestId = randomUUID();
  await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(owner.token))
    .send({ requestId, message: "Hướng dẫn tập lưng với cáp" })
    .expect(201);
  const res = await api
    .post("/api/ai/exercise-assistant/chat")
    .set(auth(other.token))
    .send({ requestId, message: "Hướng dẫn tập lưng với cáp" });
  assert.equal(res.status, 201);
  // The other member gets their own conversation, never the owner's stored answer.
  const mine = await db.aiMessage.count({ where: { requestId, conversation: { memberId: other.memberId! } } });
  assert.equal(mine, 2);
  const ownerRows = await db.aiMessage.count({ where: { requestId, conversation: { memberId: owner.memberId! } } });
  assert.equal(ownerRows, 2);
});
