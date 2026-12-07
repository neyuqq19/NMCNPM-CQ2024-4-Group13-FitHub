import {
  calculateEpley1RM,
  type ActivityLevel,
  type BodyMetricsDto,
  type MuscleGroupCode,
  type MuscleRecoveryDto,
  type MuscleRecoveryStatus,
  type ProgressExercisePointDto,
  type ProgressFreshness,
  type WorkoutSetType,
} from "@fithub/contracts";
import { MUSCLE_GROUP_CODES } from "../exercises/exercises.validation";
import { todayInGym } from "../workouts/workouts.validation";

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

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};

export interface BodyMetricsInput {
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: ActivityLevel | null;
  measuredAt: Date | null;
  dateOfBirth: Date | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
}

function classifyBmi(bmi: number): string {
  if (bmi < 18.5) return "Thiếu cân";
  if (bmi < 25) return "Bình thường";
  if (bmi < 30) return "Thừa cân";
  return "Béo phì";
}

function ageOnDate(dateOfBirth: Date, now: Date): number | null {
  const [currentYear, currentMonth, currentDay] = todayInGym(now)
    .split("-")
    .map(Number);
  const birthYear = dateOfBirth.getUTCFullYear();
  const birthMonth = dateOfBirth.getUTCMonth() + 1;
  const birthDay = dateOfBirth.getUTCDate();
  let age = currentYear - birthYear;
  if (
    currentMonth < birthMonth ||
    (currentMonth === birthMonth && currentDay < birthDay)
  ) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

export function computeBodyMetrics(
  input: BodyMetricsInput,
  now: Date,
): BodyMetricsDto {
  const heightCm =
    input.heightCm !== null && Number.isFinite(input.heightCm) && input.heightCm > 0
      ? Math.round(input.heightCm * 100) / 100
      : null;
  const weightKg =
    input.weightKg !== null && Number.isFinite(input.weightKg) && input.weightKg > 0
      ? Math.round(input.weightKg * 100) / 100
      : null;

  const age = input.dateOfBirth ? ageOnDate(input.dateOfBirth, now) : null;
  const missingInputs: string[] = [];
  if (heightCm === null) missingInputs.push("heightCm");
  if (weightKg === null) missingInputs.push("weightKg");
  if (!input.activityLevel) missingInputs.push("activityLevel");
  if (age === null) missingInputs.push("dateOfBirth");
  let bmrUnavailableReason: string | null = null;
  if (input.gender === "OTHER") {
    bmrUnavailableReason =
      "Công thức Mifflin-St Jeor hiện chỉ hỗ trợ tính BMR/TDEE cho giới tính Nam (MALE) và Nữ (FEMALE).";
  } else if (input.gender !== "MALE" && input.gender !== "FEMALE") {
    missingInputs.push("gender");
  }

  let bmi: number | null = null;
  let bmiCategory: string | null = null;
  if (heightCm !== null && weightKg !== null) {
    const heightM = heightCm / 100;
    bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
    bmiCategory = classifyBmi(bmi);
  }

  let bmr: number | null = null;
  let tdee: number | null = null;
  if (
    heightCm !== null &&
    weightKg !== null &&
    input.activityLevel &&
    age !== null &&
    (input.gender === "MALE" || input.gender === "FEMALE")
  ) {
    const baseBmr =
      10 * weightKg +
      6.25 * heightCm -
      5 * age +
      (input.gender === "MALE" ? 5 : -161);
    bmr = Math.round(baseBmr);
    tdee = Math.round(baseBmr * ACTIVITY_MULTIPLIERS[input.activityLevel]);
  }

  return {
    heightCm,
    weightKg,
    activityLevel: input.activityLevel,
    measuredAt: input.measuredAt ? input.measuredAt.toISOString() : null,
    dateOfBirth: input.dateOfBirth ? input.dateOfBirth.toISOString().slice(0, 10) : null,
    gender: input.gender,
    bmi,
    bmiCategory,
    bmr,
    tdee,
    bmrUnavailableReason,
    missingInputs,
  };
}
