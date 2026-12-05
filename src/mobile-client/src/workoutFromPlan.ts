// UC13 ← UC18: chuyển một ngày trong kế hoạch tập đang áp dụng thành buổi tập IN_PROGRESS.
import type { TrainingPlanDayDto } from "@fithub/contracts";
import { weekdays } from "./trainingPlanLabels";

export type PlanStartExercise = { exerciseId: string; name: string; sets: number; reps: string };
export type PlanStart = { nonce: number; title: string; exercises: PlanStartExercise[] };

/** Số lần lặp gợi ý cho ô reps: "8-12" → "8", "10" → "10", "AMRAP"/"30s" → "" (để hội viên tự nhập). */
export function repsHint(reps: string): string {
  const m = /^\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?\s*$/.exec(reps);
  return m ? String(Number(m[1])) : "";
}

export function planDayToWorkout(day: TrainingPlanDayDto, nonce = Date.now()): PlanStart {
  const seen = new Set<string>();
  const exercises: PlanStartExercise[] = [];
  for (const ex of day.exercises) {
    if (seen.has(ex.exerciseId)) continue; // log không cho trùng bài trong một buổi
    seen.add(ex.exerciseId);
    exercises.push({
      exerciseId: ex.exerciseId,
      name: ex.exerciseName,
      sets: Math.min(10, Math.max(1, Math.trunc(ex.sets) || 1)),
      reps: repsHint(ex.reps),
    });
  }
  const weekday = weekdays[day.dayOfWeek] ?? String(day.dayOfWeek);
  return { nonce, title: `${weekday} · ${day.focus}`.slice(0, 120), exercises };
}
