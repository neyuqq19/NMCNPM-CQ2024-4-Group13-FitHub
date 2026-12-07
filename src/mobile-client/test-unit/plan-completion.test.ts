import assert from "node:assert/strict";
import test from "node:test";
import type { TrainingPlanDayDto } from "@fithub/contracts";
import { planDayToWorkout, repsHint } from "../src/workoutFromPlan";
import { completionEligibility } from "../src/completionEligibility";

test("reps suggestions reject timed, invalid and out-of-range prescriptions", () => {
  for (const [input, expected] of [
    ["8-12", "8"],
    ["12–15", "12"],
    [" 10 ", "10"],
    ["500", "500"],
    ["30s", ""],
    ["30 giây", ""],
    ["AMRAP", ""],
    ["0", ""],
    ["12-8", ""],
    ["501", ""],
    ["2 x 10", ""],
  ]) {
    assert.equal(repsHint(input), expected, input);
  }
});

test("plan transfer preserves prescriptions, deduplicates exercises and bounds sets", () => {
  const base = {
    exerciseId: "one",
    exerciseName: "Squat",
    sets: 3,
    reps: "8–12",
    restSeconds: 60,
  };
  const day = {
    dayOfWeek: "MON",
    focus: "Chân",
    exercises: [
      base,
      base,
      {
        ...base,
        exerciseId: "two",
        exerciseName: "Plank",
        sets: 999,
        reps: "30s",
      },
      { ...base, exerciseId: "three", exerciseName: " squat " },
    ],
  } as TrainingPlanDayDto;
  const result = planDayToWorkout(day, 42);
  assert.equal(result.nonce, 42);
  assert.equal(result.title, "Thứ 2 · Chân");
  assert.equal(result.exercises.length, 2);
  assert.equal(result.exercises[0].sets, 3);
  assert.equal(result.exercises[0].reps, "8");
  assert.equal(result.exercises[1].reps, "");
  assert.equal(result.exercises[1].sets, 10);
  assert.match(result.exercises[1].prescription, /30s/);
  assert.equal(base.sets, 3);
});

test("QR availability matches held, confirmed, 60-minute and end-time boundaries", () => {
  const appointment = {
    status: "CONFIRMED",
    ptSessionState: "HELD",
    startTime: "2026-12-06T01:00:00Z",
    endTime: "2026-12-06T02:00:00Z",
  } as const;
  const end = Date.parse(appointment.endTime);
  assert.equal(completionEligibility(appointment, end - 1).eligible, false);
  assert.match(completionEligibility(appointment, end - 1).message, /từ.*2026/);
  assert.equal(completionEligibility(appointment, end).eligible, true);
  assert.equal(
    completionEligibility(
      { ...appointment, startTime: "2026-12-06T01:00:01Z" },
      end,
    ).eligible,
    false,
  );
  assert.equal(
    completionEligibility({ ...appointment, status: "COMPLETED" }, end)
      .eligible,
    false,
  );
  assert.equal(
    completionEligibility({ ...appointment, ptSessionState: "REFUNDED" }, end)
      .eligible,
    false,
  );
  assert.equal(
    completionEligibility({ ...appointment, endTime: "invalid" }, end).eligible,
    false,
  );
});
