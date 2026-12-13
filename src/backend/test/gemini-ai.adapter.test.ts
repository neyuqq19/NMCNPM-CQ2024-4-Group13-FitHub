import "reflect-metadata";
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { GeminiAiAdapter } from "../src/modules/ai/gemini-ai.adapter";
import type { GenerateTrainingPlanInput, RawAiTrainingPlanOutput } from "../src/modules/ai/ai-provider.interface";
import { parsePreviewRequest, validateAndSanitizeAiPlan } from "../src/modules/ai/training-plans/training-plans.validation";

const input = parsePreviewRequest({
  requestId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", goal: "FITNESS",
  daysPerWeek: 2, availableDays: ["MON", "WED"], sessionMinutes: 45,
  equipmentCodes: ["BODYWEIGHT"], healthDisclosure: { status: "ANSWERED_NONE", limitationCodes: [] },
});
const exercise = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Plank", primaryMuscle: "CORE" as const, movementPattern: "CORE" as const, equipmentCode: "BODYWEIGHT" as const, contraindications: [] as string[] };
const providerInput: GenerateTrainingPlanInput = { ...input, allowedExercises: [exercise] };
const catalog = new Map([[exercise.id, exercise]]);
function plan(reps = "30 seconds"): RawAiTrainingPlanOutput {
  return { days: ["MON", "WED"].map(dayOfWeek => ({ dayOfWeek, focus: "Core", estimatedMinutes: 30, exercises: [{ exerciseId: exercise.id, sets: 3, reps, restSeconds: 60, notes: "Keep a neutral spine." }] })) };
}
function mockProvider(t: TestContext, raw: unknown, inspect?: (body: any) => void) {
  const oldKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "unit-test-placeholder-key";
  t.after(() => { if (oldKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = oldKey; });
  t.mock.method(globalThis, "fetch", async (_url: unknown, options?: RequestInit) => {
    inspect?.(JSON.parse(options?.body as string));
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(raw) }] } }] });
  });
  return new GeminiAiAdapter();
}
const rejected = (err: any) => err.getResponse?.().code === "AI_OUTPUT_REJECTED";

test("UC18 Gemini: fixes the seconds regression through the real adapter and validator", async t => {
  const raw = plan();
  const original = structuredClone(raw);
  assert.throws(() => validateAndSanitizeAiPlan(raw, input, catalog), rejected);
  let calls = 0;
  const adapter = mockProvider(t, raw, body => {
    calls++;
    const schema = body.generationConfig.responseJsonSchema;
    assert.deepEqual(schema.properties.days.items.properties.dayOfWeek.enum, ["MON", "WED"]);
    assert.deepEqual(schema.properties.days.items.properties.exercises.items.properties.exerciseId.enum, [exercise.id]);
    assert.equal(schema.properties.days.minItems, 2);
    assert.equal(schema.properties.days.maxItems, 2);
    assert.equal(schema.properties.days.items.properties.exercises.items.properties.reps.type, "string");
    assert.match(body.systemInstruction.parts[0].text, /30s/);
  });
  const output = await adapter.generateTrainingPlan(providerInput);
  const result = validateAndSanitizeAiPlan(output, input, catalog);
  assert.equal(calls, 1);
  assert.equal(result.days.length, 2);
  assert.equal(result.days[0].exercises[0].reps, "30s");
  assert.deepEqual(raw, original);
  const expected = plan("30s");
  assert.deepEqual(output, expected); // No sets, IDs, durations or instructions changed.
});

for (const [value, expected] of [["30 second", "30s"], ["30-45 seconds", "30-45s"], [" 30 SEC ", "30s"], ["2 minutes", "2m"], ["1-2 mins", "1-2m"], ["8-12", "8-12"], ["30 giây", "30 giây"]]) {
  test(`UC18 Gemini: preserves quantity and unit meaning for ${value}`, async t => {
    const output = await mockProvider(t, plan(value)).generateTrainingPlan(providerInput);
    assert.equal(validateAndSanitizeAiPlan(output, input, catalog).days[0].exercises[0].reps, expected);
  });
}

test("UC18 Gemini: malformed reps remain rejected instead of being guessed or stripped", async t => {
  let raw: unknown;
  const adapter = mockProvider(t, null);
  t.mock.method(globalThis, "fetch", async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(raw) }] } }] }));
  for (const value of ["100 seconds", "30 seconds per side", "30 seconds<script>", "3 hours", "1.5 minutes", "-30 seconds", "30 seconds https://example.com", 30, null]) {
    raw = plan();
    (raw as any).days[0].exercises[0].reps = value;
    const output = await adapter.generateTrainingPlan(providerInput);
    assert.throws(() => validateAndSanitizeAiPlan(output, input, catalog), rejected, String(value));
  }
});

test("UC18 Gemini: unit normalization cannot bypass catalog, dose, day or health checks", async t => {
  let raw = plan();
  const adapter = mockProvider(t, null);
  t.mock.method(globalThis, "fetch", async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(raw) }] } }] }));
  const mutations = [
    (p: RawAiTrainingPlanOutput) => { p.days[0].exercises[0].exerciseId = "not-in-catalog"; },
    (p: RawAiTrainingPlanOutput) => { p.days[0].exercises[0].sets = 9; },
    (p: RawAiTrainingPlanOutput) => { p.days[0].exercises[0].restSeconds = 301; },
    (p: RawAiTrainingPlanOutput) => { p.days[0].estimatedMinutes = 46; },
    (p: RawAiTrainingPlanOutput) => { p.days[0].dayOfWeek = "FRI"; },
    (p: RawAiTrainingPlanOutput) => { p.days[1].dayOfWeek = "MON"; },
    (p: RawAiTrainingPlanOutput) => { p.days[0].exercises.push({ ...p.days[0].exercises[0] }); },
  ];
  for (const change of mutations) {
    raw = plan(); change(raw);
    const output = await adapter.generateTrainingPlan(providerInput);
    assert.throws(() => validateAndSanitizeAiPlan(output, input, catalog), rejected);
  }
  raw = plan();
  const output = await adapter.generateTrainingPlan(providerInput);
  const limitedInput = { ...input, limitationCodes: ["BACK_PAIN" as const] };
  const limitedCatalog = new Map([[exercise.id, { ...exercise, contraindications: ["BACK_PAIN"] }]]);
  assert.throws(() => validateAndSanitizeAiPlan(output, limitedInput, limitedCatalog), rejected);
});

test("UC18 Gemini: malformed plan structure still reaches the validator as invalid", async t => {
  const raw = { days: [{ exercises: null }] };
  const output = await mockProvider(t, raw).generateTrainingPlan(providerInput);
  assert.deepEqual(output, raw);
  assert.throws(() => validateAndSanitizeAiPlan(output, input, catalog), rejected);
});

test("UC19 Gemini: training-plan schema and normalization do not alter chat output", async t => {
  const raw = { answer: "Rest for 30 seconds.", referencedExerciseIds: [], safetyNotice: null };
  const adapter = mockProvider(t, raw, body => {
    assert.equal(body.generationConfig.responseJsonSchema, undefined);
  });
  assert.deepEqual(await adapter.answerExerciseQuestion({ requestId: input.requestId, message: "Rest time?", catalogContext: [] }), raw);
});
