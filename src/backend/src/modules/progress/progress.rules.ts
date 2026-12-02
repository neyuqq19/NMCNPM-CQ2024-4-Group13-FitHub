import {
  calculateEpley1RM,
  type MuscleGroupCode,
  type MuscleRecoveryDto,
  type MuscleRecoveryStatus,
  type ProgressExercisePointDto,
  type ProgressFreshness,
  type WorkoutSetType,
} from "@fithub/contracts";
import { MUSCLE_GROUP_CODES } from "../exercises/exercises.validation";

export interface ProgressSessionInput {
  sessionId: string;
  performedOn: string; // YYYY-MM-DD
  performedAt: Date | null;
  exercises: {
    exerciseId: string | null;
    exerciseName: string;
    primaryMuscle: MuscleGroupCode | null;
    isCompleted?: boolean;
    sets: {
      setType: WorkoutSetType;
      reps: number;
      weightKg: number;
    }[];
  }[];
}

const HARD_SET_TYPES: ReadonlySet<WorkoutSetType> = new Set(["R", "D", "F"]);

export function buildExerciseProgressPoints(
  sessions: {
    sessionId: string;
    performedOn: string;
    performedAt: Date | null;
    sets: { setType: WorkoutSetType; reps: number; weightKg: number }[];
  }[],
  priorBest1RM: number | null = null,
): ProgressExercisePointDto[] {
  const ordered = [...sessions].sort(
    (a, b) =>
      a.performedOn.localeCompare(b.performedOn) ||
      (a.performedAt?.getTime() ?? 0) - (b.performedAt?.getTime() ?? 0) ||
      a.sessionId.localeCompare(b.sessionId),
  );

  let bestSoFar: number | null = priorBest1RM;
  const points: ProgressExercisePointDto[] = [];

  for (const s of ordered) {
    let sessionBest1RM: number | null = null;
    let totalVolume = 0;

    for (const set of s.sets) {
      totalVolume += set.reps * set.weightKg;
      const epley = calculateEpley1RM(set.setType, set.weightKg, set.reps);
      if (epley !== null && (sessionBest1RM === null || epley > sessionBest1RM)) {
        sessionBest1RM = epley;
      }
    }

    let isBaseline = false;
    let isPR = false;
    if (sessionBest1RM !== null) {
      if (bestSoFar === null) {
        isBaseline = true;
        bestSoFar = sessionBest1RM;
      } else if (sessionBest1RM > bestSoFar) {
        isPR = true;
        bestSoFar = sessionBest1RM;
      }
    }

    points.push({
      sessionId: s.sessionId,
      performedOn: s.performedOn,
      performedAt: s.performedAt ? s.performedAt.toISOString() : null,
      best1RM: sessionBest1RM,
      totalVolume: Math.round(totalVolume * 100) / 100,
      isPR,
      isBaseline,
    });
  }

  return points;
}

export function classifyRecoveryHours(hoursElapsed: number): MuscleRecoveryStatus {
  if (hoursElapsed < 48) return "RED";
  if (hoursElapsed < 72) return "YELLOW";
  return "GREEN";
}

export function computeRecoveryHeatmap(
  sessions: ProgressSessionInput[],
  now: Date,
): { heatmap: MuscleRecoveryDto[]; freshness: ProgressFreshness; hasUnmapped: boolean } {
  const nowMs = now.getTime();
  const window72hMs = 72 * 3600 * 1000;

  let hasUnmapped = false;
  let hasDateOnlyRecent = false;
  let hasAnyMapped = false;

  const muscleMap = new Map<
    MuscleGroupCode,
    {
      hardSetsLast72h: number;
      latestExactAt: Date | null;
      hasDateOnly: boolean;
    }
  >();

  for (const m of MUSCLE_GROUP_CODES) {
    muscleMap.set(m, { hardSetsLast72h: 0, latestExactAt: null, hasDateOnly: false });
  }

  for (const s of sessions) {
    const isWithinLast4DaysByDate =
      nowMs - new Date(`${s.performedOn}T00:00:00Z`).getTime() <= 4 * 24 * 3600 * 1000;

    for (const ex of s.exercises) {
      if (ex.isCompleted === false) continue;
      if (!ex.exerciseId || !ex.primaryMuscle) {
        hasUnmapped = true;
        continue;
      }
      hasAnyMapped = true;

      const hardSets = ex.sets.filter((set) => HARD_SET_TYPES.has(set.setType)).length;
      if (hardSets === 0) continue;

      const bucket = muscleMap.get(ex.primaryMuscle)!;
      if (!s.performedAt) {
        bucket.hasDateOnly = true;
        if (isWithinLast4DaysByDate) hasDateOnlyRecent = true;
        continue;
      }

      const diffMs = nowMs - s.performedAt.getTime();
      if (diffMs < 0) continue;

      if (!bucket.latestExactAt || s.performedAt > bucket.latestExactAt) {
        bucket.latestExactAt = s.performedAt;
      }
      if (diffMs <= window72hMs) {
        bucket.hardSetsLast72h += hardSets;
      }
    }
  }

  const heatmap: MuscleRecoveryDto[] = MUSCLE_GROUP_CODES.map((muscleGroup) => {
    const bucket = muscleMap.get(muscleGroup)!;
    if (bucket.latestExactAt) {
      const hoursElapsed =
        Math.round(((nowMs - bucket.latestExactAt.getTime()) / 3600_000) * 100) / 100;
      const status = classifyRecoveryHours(hoursElapsed);
      return {
        muscleGroup,
        status,
        hardSetsLast72h: bucket.hardSetsLast72h,
        hoursSinceLastHardSet: hoursElapsed,
        lastTrainedAt: bucket.latestExactAt.toISOString(),
        freshness: bucket.hasDateOnly ? "STALE" : "CURRENT",
        timestampSource: "EXACT_TIMESTAMP",
      };
    }

    if (bucket.hasDateOnly) {
      // Legacy date-only sessions cannot confirm exact 48h/72h boundaries.
      return {
        muscleGroup,
        status: "NO_DATA",
        hardSetsLast72h: 0,
        hoursSinceLastHardSet: null,
        lastTrainedAt: null,
        freshness: "STALE",
        timestampSource: "DATE_ONLY",
      };
    }

    return {
      muscleGroup,
      status: "NO_DATA",
      hardSetsLast72h: 0,
      hoursSinceLastHardSet: null,
      lastTrainedAt: null,
      freshness: "NO_DATA",
      timestampSource: "NONE",
    };
  });

  const overallFreshness: ProgressFreshness = !hasAnyMapped
    ? "NO_DATA"
    : hasDateOnlyRecent || hasUnmapped
      ? "STALE"
      : "CURRENT";

  return { heatmap, freshness: overallFreshness, hasUnmapped };
}
