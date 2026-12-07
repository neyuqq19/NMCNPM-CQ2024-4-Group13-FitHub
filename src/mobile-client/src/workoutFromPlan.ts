// UC13 ← UC18: chuyển một ngày trong kế hoạch tập đang áp dụng thành buổi tập.
import type { TrainingPlanDayDto } from "@fithub/contracts";
import { weekdays } from "./trainingPlanLabels";

export type PlanStartExercise = {
  exerciseId: string;
  name: string;
  sets: number;
  reps: string;
  prescription: string;
};
export type PlanStart = {
  nonce: number;
  title: string;
  exercises: PlanStartExercise[];
};

// A range is a suggestion, never a claim that repetitions were completed.
export function repsHint(reps: string): string {
  const m = /^\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*$/.exec(reps);
  if (!m) return "";
  const low = Number(m[1]);
  const high = Number(m[2] ?? m[1]);
  return low >= 1 && high >= low && high <= 500 ? String(low) : "";
}

export function planDayToWorkout(
  day: TrainingPlanDayDto,
  nonce = Date.now(),
): PlanStart {
  const seen = new Set<string>();
  const exercises: PlanStartExercise[] = [];
  for (const ex of day.exercises) {
    const name = ex.exerciseName.trim().replace(/\s+/g, " ");
    if (!name || seen.has(ex.exerciseId) || seen.has(name.toLowerCase()))
      continue;
    seen.add(ex.exerciseId);
    seen.add(name.toLowerCase());
    exercises.push({
      exerciseId: ex.exerciseId,
      name,
      sets: Number.isFinite(ex.sets)
        ? Math.min(10, Math.max(1, Math.trunc(ex.sets)))
        : 1,
      reps: repsHint(ex.reps),
      prescription: `${ex.sets} hiệp × ${ex.reps} · Nghỉ ${ex.restSeconds} giây${ex.notes ? ` · ${ex.notes}` : ""}`,
    });
  }
  const weekday = weekdays[day.dayOfWeek] ?? String(day.dayOfWeek);
  return {
    nonce,
    title: `${weekday} · ${day.focus}`.slice(0, 120),
    exercises,
  };
}
