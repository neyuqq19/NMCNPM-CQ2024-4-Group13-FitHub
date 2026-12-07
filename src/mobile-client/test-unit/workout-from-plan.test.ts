import assert from "node:assert/strict";
import test from "node:test";
import type { TrainingPlanDayDto } from "@fithub/contracts";
import { planDayToWorkout, repsHint } from "../src/workoutFromPlan";

const day = {
  dayOfWeek: "MON",
  focus: "Ngực + tay sau",
  estimatedMinutes: 60,
  exercises: [
    { exerciseId: "e1", exerciseName: "Bench Press", primaryMuscle: "CHEST", equipmentCode: "BARBELL", sets: 4, reps: "8-12", restSeconds: 90 },
    { exerciseId: "e2", exerciseName: "Plank", primaryMuscle: "CORE", equipmentCode: "BODYWEIGHT", sets: 3, reps: "30s", restSeconds: 45 },
    { exerciseId: "e1", exerciseName: "Bench Press", primaryMuscle: "CHEST", equipmentCode: "BARBELL", sets: 2, reps: "10", restSeconds: 90 },
  ],
} as unknown as TrainingPlanDayDto;

test("repsHint lấy cận dưới của khoảng, bỏ trống nếu không phải số lần", () => {
  assert.equal(repsHint("8-12"), "8");
  assert.equal(repsHint(" 10 "), "10");
  assert.equal(repsHint("12–15"), "12");
  assert.equal(repsHint("30s"), "");
  assert.equal(repsHint("AMRAP"), "");
});

test("ngày trong kế hoạch → buổi tập: tiêu đề, bài không trùng, số hiệp", () => {
  assert.deepEqual(planDayToWorkout(day, 1), {
    nonce: 1,
    title: "Thứ 2 · Ngực + tay sau",
    exercises: [
      {
        exerciseId: "e1",
        name: "Bench Press",
        sets: 4,
        reps: "8",
        prescription: "4 hiệp × 8-12 · Nghỉ 90 giây",
      },
      {
        exerciseId: "e2",
        name: "Plank",
        sets: 3,
        reps: "",
        prescription: "3 hiệp × 30s · Nghỉ 45 giây",
      },
    ],
  });
});
