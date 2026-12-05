import test from "node:test";
import assert from "node:assert/strict";
import { parseExerciseListQuery } from "../src/modules/exercises/exercises.validation";
import {
  buildExerciseProgressPoints,
  classifyRecoveryHours,
  computeBodyMetrics,
  computeRecoveryHeatmap,
} from "../src/modules/progress/progress.rules";
import {
  parsePreviewRequest,
  validateAndSanitizeAiPlan,
} from "../src/modules/ai/training-plans/training-plans.validation";
import {
  computeReplacePayloadHash,
  isAcuteSafetyQuery,
  parseAiChatRequest,
  parseReplaceExerciseRequest,
  parseSwapSuggestionsRequest,
  sanitizeAssistantAnswer,
} from "../src/modules/ai/exercise-assistant/assistant.validation";

// ===== UC12 Tests =====
test("UC12: parseExerciseListQuery defaults and bounds", () => {
  const def = parseExerciseListQuery({});
  assert.equal(def.page, 1);
  assert.equal(def.pageSize, 20);
  assert.equal(def.q, "");

  const filtered = parseExerciseListQuery({
    q: "  bench  press ",
    muscle: "CHEST",
    equipment: "BARBELL",
    movement: "PUSH",
    page: "2",
    pageSize: "100",
  });
  assert.equal(filtered.q, "bench press");
  assert.equal(filtered.page, 2);
  assert.equal(filtered.pageSize, 100);

  assert.throws(
    () => parseExerciseListQuery({ pageSize: "101" }),
    (err: any) => err.getResponse().code === "VALIDATION_ERROR",
  );
  assert.throws(
    () => parseExerciseListQuery({ muscle: "INVALID_MUSCLE" }),
    (err: any) => err.getResponse().code === "VALIDATION_ERROR",
  );
});

// ===== UC14 Tests =====
test("UC14: 1RM baseline vs PR progression and recovery 48h/72h boundaries", () => {
  const points = buildExerciseProgressPoints([
    {
      sessionId: "s1",
      performedOn: "2026-11-01",
      performedAt: new Date("2026-11-01T10:00:00Z"),
      sets: [
        { setType: "W", reps: 10, weightKg: 40 },
        { setType: "R", reps: 5, weightKg: 80 }, // 93.33
      ],
    },
    {
      sessionId: "s2",
      performedOn: "2026-11-05",
      performedAt: new Date("2026-11-05T10:00:00Z"),
      sets: [{ setType: "R", reps: 5, weightKg: 85 }], // 99.17
    },
  ]);

  assert.equal(points[0].isBaseline, true);
  assert.equal(points[0].isPR, false);
  assert.equal(points[0].best1RM, 93.33);
  assert.equal(points[1].isBaseline, false);
  assert.equal(points[1].isPR, true);
  assert.equal(points[1].best1RM, 99.17);

  assert.equal(classifyRecoveryHours(47.9), "RED");
  assert.equal(classifyRecoveryHours(48.0), "YELLOW");
  assert.equal(classifyRecoveryHours(71.9), "YELLOW");
  assert.equal(classifyRecoveryHours(72.0), "GREEN");
});

test("UC14: excludes warmups, flags unmapped workouts, and marks date-only sessions STALE", () => {
  const now = new Date("2026-11-10T10:00:00Z");
  const { heatmap, freshness, hasUnmapped } = computeRecoveryHeatmap(
    [
      {
        sessionId: "s-exact",
        performedOn: "2026-11-09",
        performedAt: new Date("2026-11-09T10:00:00Z"), // 24h ago -> RED
        exercises: [
          {
            exerciseId: "ex-1",
            exerciseName: "Bench Press",
            primaryMuscle: "CHEST",
            sets: [
              { setType: "W", reps: 10, weightKg: 40 },
              { setType: "R", reps: 8, weightKg: 60 },
            ],
          },
          {
            exerciseId: null, // unmapped legacy
            exerciseName: "Custom Move",
            primaryMuscle: null,
            sets: [{ setType: "R", reps: 10, weightKg: 20 }],
          },
        ],
      },
      {
        sessionId: "s-date-only",
        performedOn: "2026-11-09",
        performedAt: null,
        exercises: [
          {
            exerciseId: "ex-2",
            exerciseName: "Deadlift",
            primaryMuscle: "BACK",
            sets: [{ setType: "R", reps: 5, weightKg: 100 }],
          },
        ],
      },
    ],
    now,
  );

  assert.equal(hasUnmapped, true);
  assert.equal(freshness, "STALE");

  const chest = heatmap.find((h) => h.muscleGroup === "CHEST")!;
  assert.equal(chest.status, "RED");
  assert.equal(chest.hardSetsLast72h, 1); // W excluded
  assert.equal(chest.timestampSource, "EXACT_TIMESTAMP");

  const back = heatmap.find((h) => h.muscleGroup === "BACK")!;
  assert.equal(back.status, "NO_DATA");
  assert.equal(back.freshness, "STALE");
  assert.equal(back.timestampSource, "DATE_ONLY");
});

test("UC14: computeBodyMetrics calculates BMI, BMR, TDEE and reports missingInputs explicitly", () => {
  const now = new Date("2026-12-03T02:00:00Z");

  const male = computeBodyMetrics(
    {
      heightCm: 170,
      weightKg: 68,
      activityLevel: "MODERATE",
      measuredAt: new Date("2026-12-01T02:00:00Z"),
      dateOfBirth: new Date("2000-03-19T00:00:00Z"), // age 26
      gender: "MALE",
    },
    now,
  );
  assert.equal(male.bmi, 23.5);
  assert.equal(male.bmiCategory, "Bình thường");
  assert.equal(male.bmr, 1618);
  assert.equal(male.tdee, 2507);
  assert.deepEqual(male.missingInputs, []);

  const missingProfile = computeBodyMetrics(
    {
      heightCm: 170,
      weightKg: 68,
      activityLevel: "MODERATE",
      measuredAt: now,
      dateOfBirth: null,
      gender: null,
    },
    now,
  );
  assert.equal(missingProfile.bmi, 23.5);
  assert.equal(missingProfile.bmr, null);
  assert.equal(missingProfile.tdee, null);
  assert.deepEqual(missingProfile.missingInputs, ["dateOfBirth", "gender"]);

  const otherGenderAndNoActivity = computeBodyMetrics(
    {
      heightCm: 170,
      weightKg: 68,
      activityLevel: null,
      measuredAt: now,
      dateOfBirth: new Date("2000-03-19T00:00:00Z"),
      gender: "OTHER",
    },
    now,
  );
  assert.equal(otherGenderAndNoActivity.bmi, 23.5);
  assert.equal(otherGenderAndNoActivity.bmr, null);
  assert.equal(otherGenderAndNoActivity.tdee, null);
  assert.deepEqual(otherGenderAndNoActivity.missingInputs, ["activityLevel"]);
  assert.ok(otherGenderAndNoActivity.bmrUnavailableReason?.includes("Mifflin-St Jeor"));

  const missingMeasures = computeBodyMetrics(
    {
      heightCm: null,
      weightKg: null,
      activityLevel: "ACTIVE",
      measuredAt: null,
      dateOfBirth: new Date("2000-03-19T00:00:00Z"),
      gender: "FEMALE",
    },
    now,
  );
  assert.equal(missingMeasures.bmi, null);
  assert.equal(missingMeasures.bmr, null);
  assert.equal(missingMeasures.tdee, null);
  assert.deepEqual(missingMeasures.missingInputs, ["heightCm", "weightKg"]);
});

// ===== UC18 Tests =====
test("UC18: survey validation and AI output allowlist sanitization", () => {
  const reqId = "11111111-1111-4111-8111-111111111111";
  assert.throws(
    () =>
      parsePreviewRequest({
        requestId: reqId,
        goal: "MUSCLE_GAIN",
        daysPerWeek: 3,
        availableDays: ["MON", "MON", "WED"],
        sessionMinutes: 45,
        equipmentCodes: ["BARBELL"],
        healthDisclosure: { status: "ANSWERED_NONE" },
      }),
    (err: any) => err.getResponse().code === "VALIDATION_ERROR",
  );

  const parsed = parsePreviewRequest({
    requestId: reqId,
    goal: "FITNESS",
    daysPerWeek: 2,
    availableDays: ["MON", "THU"],
    sessionMinutes: 45,
    equipmentCodes: ["BODYWEIGHT"],
    healthDisclosure: { status: "NOT_ANSWERED" },
  });

  const catalog = new Map([
    [
      "ex-bw-1",
      {
        id: "ex-bw-1",
        name: "Push-up",
        primaryMuscle: "CHEST" as const,
        movementPattern: "PUSH" as const,
        equipmentCode: "BODYWEIGHT" as const,
        contraindications: ["WRIST_PAIN"],
      },
    ],
  ]);

  // Rejects unknown exerciseId
  assert.throws(
    () =>
      validateAndSanitizeAiPlan(
        {
          days: [
            {
              dayOfWeek: "MON",
              focus: "Full Body",
              estimatedMinutes: 40,
              exercises: [{ exerciseId: "unknown-id", sets: 3, reps: "10-12", restSeconds: 60 }],
            },
            {
              dayOfWeek: "THU",
              focus: "Upper",
              estimatedMinutes: 40,
              exercises: [{ exerciseId: "ex-bw-1", sets: 3, reps: "10-12", restSeconds: 60 }],
            },
          ],
        },
        parsed,
        catalog,
      ),
    (err: any) => err.getResponse().code === "AI_OUTPUT_REJECTED",
  );

  // Accepts valid plan and adds conservative warning for NOT_ANSWERED
  const ok = validateAndSanitizeAiPlan(
    {
      days: [
        {
          dayOfWeek: "MON",
          focus: "Upper A",
          estimatedMinutes: 40,
          exercises: [{ exerciseId: "ex-bw-1", sets: 3, reps: "10-12", restSeconds: 60 }],
        },
        {
          dayOfWeek: "THU",
          focus: "Upper B",
          estimatedMinutes: 40,
          exercises: [{ exerciseId: "ex-bw-1", sets: 3, reps: "10-12", restSeconds: 60 }],
        },
      ],
    },
    parsed,
    catalog,
  );
  assert.equal(ok.days.length, 2);
  assert.equal(ok.warnings.length, 1);
});

// ===== UC19 Tests =====
test("UC19: chat safety guard, control char stripping, and swap/replace validation", () => {
  const reqId = "22222222-2222-4222-8222-222222222222";
  const chat = parseAiChatRequest({
    requestId: reqId,
    message: "  Kỹ thuật\u0000 Bench Press  ",
  });
  assert.equal(chat.message, "Kỹ thuật Bench Press");
  assert.equal(isAcuteSafetyQuery("Tôi bị đau nhói vai khi đẩy tạ"), true);
  assert.equal(isAcuteSafetyQuery("Tư thế đặt chân khi Bench Press?"), false);

  assert.throws(
    () =>
      sanitizeAssistantAnswer(
        "<script>alert(1)</script> Tập nhẹ thôi",
        new Set(["ex-1"]),
        [],
        null,
      ),
    (err: any) => err.getResponse().code === "AI_OUTPUT_REJECTED",
  );

  const swap = parseSwapSuggestionsRequest({
    requestId: reqId,
    workoutSessionId: "33333333-3333-4333-8333-333333333333",
    workoutExerciseId: "44444444-4444-4444-8444-444444444444",
    reason: "EQUIPMENT_OCCUPIED",
  });
  assert.equal(swap.discomfortReported, false);

  const rep = parseReplaceExerciseRequest({
    requestId: reqId,
    suggestionId: "55555555-5555-4555-8555-555555555555",
    replacementExerciseId: "66666666-6666-4666-8666-666666666666",
    expectedSessionUpdatedAt: "2026-12-01T10:00:00.000Z",
  });
  assert.equal(rep.expectedSessionUpdatedAt.toISOString(), "2026-12-01T10:00:00.000Z");
});

// ===== Regression Tests for 6 Review Findings =====
test("Regression #2: UC12 list combines q and muscle with AND instead of overwriting OR", async () => {
  const { ExercisesService } = await import("../src/modules/exercises/exercises.service");
  let capturedWhere: any = null;
  const fakeDb: any = {
    $transaction: async (ops: any[]) => [0, []],
    exercise: {
      count: (args: any) => { capturedWhere = args.where; return Promise.resolve(0); },
      findMany: () => Promise.resolve([]),
    },
  };
  const fakeAuth: any = {
    validateSession: async () => ({ id: "u1", role: "MEMBER" }),
  };
  const svc = new ExercisesService(fakeDb, fakeAuth);
  await svc.list("Bearer x", { q: "bench", muscle: "CHEST" });
  assert.ok(Array.isArray(capturedWhere.AND), "Expected AND clause");
  assert.equal(capturedWhere.AND.length, 2);
});

test("Regression #3: UC14 excludes isCompleted=false exercises from recovery heatmap", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const { heatmap } = computeRecoveryHeatmap(
    [
      {
        sessionId: "s-inprog",
        performedOn: "2026-12-02",
        performedAt: new Date("2026-12-02T09:00:00Z"),
        exercises: [
          {
            exerciseId: "ex-1",
            exerciseName: "Bench Press",
            primaryMuscle: "CHEST",
            isCompleted: false,
            sets: [{ setType: "R", reps: 8, weightKg: 80 }],
          },
        ],
      },
    ],
    now,
  );
  const chest = heatmap.find((h) => h.muscleGroup === "CHEST")!;
  assert.equal(chest.status, "NO_DATA");
  assert.equal(chest.hardSetsLast72h, 0);
});

test("Regression #1: UC19 swap rejects unmapped target exercise with NO_SAFE_ALTERNATIVE", async () => {
  const { AssistantService } = await import("../src/modules/ai/exercise-assistant/assistant.service");
  const fakeDb: any = {
    memberProfile: { findUnique: async () => ({ id: "m1" }) },
    exerciseSwapSuggestion: { findUnique: async () => null },
    equipment: { groupBy: async () => [] },
    workoutSession: {
      findUnique: async () => ({
        id: "33333333-3333-4333-8333-333333333333",
        memberId: "m1",
        status: "IN_PROGRESS",
        exercises: [
          {
            id: "44444444-4444-4444-8444-444444444444",
            exerciseId: null,
            exerciseName: "Lat Pulldown",
            isCompleted: false,
            exercise: null,
          },
        ],
      }),
    },
  };
  const fakeAuth: any = { validateSession: async () => ({ id: "u1", role: "MEMBER" }) };
  const fakeAi: any = {};
  const fakeLimiter: any = { acquire: () => () => {} };
  const svc = new AssistantService(fakeDb, fakeAuth, fakeAi, fakeLimiter);

  await assert.rejects(
    () =>
      svc.swapSuggestions("Bearer x", {
        requestId: "11111111-1111-4111-8111-111111111111",
        workoutSessionId: "33333333-3333-4333-8333-333333333333",
        workoutExerciseId: "44444444-4444-4444-8444-444444444444",
        reason: "EQUIPMENT_OCCUPIED",
      }),
    (err: any) => err.getResponse().code === "NO_SAFE_ALTERNATIVE",
  );
});

test("Regression #4: UC18 apply rejects stale draft when a newer draft version exists", async () => {
  const { TrainingPlansService } = await import("../src/modules/ai/training-plans/training-plans.service");
  const fakeTx: any = {
    $queryRaw: async () => [],
    trainingPlanDraft: {
      findUnique: async () => ({
        id: "55555555-5555-4555-8555-555555555555",
        memberId: "m1",
        version: 1,
        status: "READY",
        expiresAt: new Date(Date.now() + 3600_000),
        trainingPlan: null,
      }),
      findFirst: async () => ({ version: 2 }), // newer draft exists
    },
  };
  const fakeDb: any = {
    memberProfile: { findUnique: async () => ({ id: "m1" }) },
    $transaction: async (fn: any) => fn(fakeTx),
  };
  const fakeAuth: any = { validateSession: async () => ({ id: "u1", role: "MEMBER" }) };
  const svc = new TrainingPlansService(fakeDb, fakeAuth, {} as any, {} as any);

  await assert.rejects(
    () =>
      svc.apply("Bearer x", "55555555-5555-4555-8555-555555555555", {
        requestId: "11111111-1111-4111-8111-111111111111",
        expectedVersion: 1,
      }),
    (err: any) => err.getResponse().code === "DRAFT_VERSION_CONFLICT",
  );
});

test("Regression #5: UC19 replace payloadHash detects different payload on same requestId", () => {
  const t0 = new Date("2026-12-02T10:00:00.000Z");
  const h1 = computeReplacePayloadHash("s1", "we1", "sug1", "exA", t0);
  const h2 = computeReplacePayloadHash("s1", "we1", "sug1", "exB", t0);
  assert.notEqual(h1, h2);
});

test("Regression #6: GeminiAiAdapter rejects malformed JSON with 422 AI_OUTPUT_REJECTED without retrying", async () => {
  const { GeminiAiAdapter } = await import("../src/modules/ai/gemini-ai.adapter");
  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = globalThis.fetch;
  let fetchCalls = 0;

  process.env.GEMINI_API_KEY = "test-key-for-unit-test";
  globalThis.fetch = (async () => {
    fetchCalls++;
    return new Response(
      JSON.stringify({
        candidates: [{ finishReason: "STOP", content: { parts: [{ text: "{bad json" }] } }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;

  try {
    const adapter = new GeminiAiAdapter();
    await assert.rejects(
      () =>
        adapter.answerExerciseQuestion({
          requestId: "req-1",
          message: "Test",
          catalogContext: [],
        }),
      (err: any) => err.getResponse().code === "AI_OUTPUT_REJECTED",
    );
    assert.equal(fetchCalls, 1, "Malformed JSON must NOT trigger retries");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test("Checklist UC14: R/D/F count as hard sets while W is excluded", () => {
  const now = new Date("2026-12-02T10:00:00Z");
  const { heatmap } = computeRecoveryHeatmap(
    [
      {
        sessionId: "s-rdf",
        performedOn: "2026-12-02",
        performedAt: new Date("2026-12-02T08:00:00Z"),
        exercises: [
          {
            exerciseId: "ex-1",
            exerciseName: "Bench Press",
            primaryMuscle: "CHEST",
            isCompleted: true,
            sets: [
              { setType: "W", reps: 10, weightKg: 40 },
              { setType: "R", reps: 8, weightKg: 60 },
              { setType: "D", reps: 10, weightKg: 50 },
              { setType: "F", reps: 12, weightKg: 40 },
            ],
          },
        ],
      },
    ],
    now,
  );
  const chest = heatmap.find((h) => h.muscleGroup === "CHEST")!;
  assert.equal(chest.hardSetsLast72h, 3);
  assert.equal(chest.status, "RED");
});

test("Checklist UC18: invalid survey does not call AI provider (provider counter = 0) and valid call leaks no PII", async () => {
  const { TrainingPlansService } = await import("../src/modules/ai/training-plans/training-plans.service");
  let aiCalls = 0;
  let capturedInput: any = null;
  const fakeAi: any = {
    generateTrainingPlan: async (input: any) => {
      aiCalls++;
      capturedInput = input;
      return {
        days: [
          {
            dayOfWeek: "MON",
            focus: "Upper",
            estimatedMinutes: 40,
            exercises: [{ exerciseId: "ex-1", sets: 3, reps: "10", restSeconds: 60 }],
          },
          {
            dayOfWeek: "THU",
            focus: "Lower",
            estimatedMinutes: 40,
            exercises: [{ exerciseId: "ex-1", sets: 3, reps: "10", restSeconds: 60 }],
          },
        ],
      };
    },
  };
  const fakeDb: any = {
    memberProfile: { findUnique: async () => ({ id: "m1" }) },
    trainingPlanDraft: {
      findUnique: async () => null,
      findFirst: async () => null,
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }: any) => ({ id: "d1", ...data }),
    },
    exercise: {
      findMany: async () => [
        {
          id: "ex-1",
          name: "Push-up",
          primaryMuscle: "CHEST",
          movementPattern: "PUSH",
          equipmentCode: "BODYWEIGHT",
          contraindications: [],
        },
      ],
    },
    $transaction: async (fn: any) => fn(fakeDb),
  };
  const fakeAuth: any = {
    validateSession: async () => ({
      id: "u1",
      role: "MEMBER",
      email: "secret-pii@example.com",
      phone: "0909999999",
      displayName: "Nguyen Van PII",
    }),
  };
  const svc = new TrainingPlansService(fakeDb, fakeAuth, fakeAi, { acquire: () => () => {} } as any);

  await assert.rejects(
    () =>
      svc.preview("Bearer x", {
        requestId: "11111111-1111-4111-8111-111111111111",
        goal: "FITNESS",
        daysPerWeek: 7,
        availableDays: ["MON"],
        sessionMinutes: 45,
        equipmentCodes: ["BODYWEIGHT"],
        healthDisclosure: { status: "ANSWERED_NONE" },
      }),
    (err: any) => err.getResponse().code === "VALIDATION_ERROR",
  );
  assert.equal(aiCalls, 0, "Invalid survey must not call AI provider");

  const res = await svc.preview("Bearer x", {
    requestId: "11111111-1111-4111-8111-111111111112",
    goal: "FITNESS",
    daysPerWeek: 2,
    availableDays: ["MON", "THU"],
    sessionMinutes: 45,
    equipmentCodes: ["BODYWEIGHT"],
    healthDisclosure: { status: "ANSWERED_NONE" },
  });
  assert.equal(aiCalls, 1);
  const serializedInput = JSON.stringify(capturedInput);
  assert.equal(serializedInput.includes("secret-pii@example.com"), false);
  assert.equal(serializedInput.includes("0909999999"), false);
  assert.equal(serializedInput.includes("Nguyen Van PII"), false);
  assert.equal(JSON.stringify(res).includes("GEMINI_API_KEY"), false);
});
