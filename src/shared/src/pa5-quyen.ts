import type { WorkoutSessionDto } from "./index";

// ===== PA5 Proposed Contracts (Quyền: UC12, UC14, UC17, UC19) =====

export interface ExerciseCodeLabel {
  code: string;
  label: string;
}

// ----- UC12: Exercise Library -----

export interface ExerciseSummaryDto {
  id: string;
  code: string;
  name: string;
  thumbnailUrl: string | null;
  primaryMuscleGroup: ExerciseCodeLabel;
  equipment: ExerciseCodeLabel[];
  movementType: ExerciseCodeLabel;
  equipmentState: string;
}

export interface ExercisePageDto {
  items: ExerciseSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ExerciseFilterOptionsDto {
  muscleGroups: ExerciseCodeLabel[];
  equipment: ExerciseCodeLabel[];
  movementTypes: ExerciseCodeLabel[];
}

export type ExerciseMediaType = "IMAGE" | "GIF" | "VIDEO";

export interface ExerciseMediaDto {
  type: ExerciseMediaType;
  url: string;
  thumbnailUrl?: string | null;
}

export interface ExerciseEquipmentInstanceDto {
  id: string;
  code: string;
  name: string;
  zone: string;
  status: string;
}

export interface ExerciseEquipmentStatusDto {
  status: string;
  operationalCount: number;
  asOf: string;
  instances?: ExerciseEquipmentInstanceDto[];
}

export interface ExerciseMemberHistoryDto {
  lastPerformedAt: string;
  lastWeightKg: number;
  lastReps: number;
  estimated1RM: number | null;
  isPR: boolean;
}

export interface ExerciseDetailDto extends ExerciseSummaryDto {
  summary: string;
  secondaryMuscleGroups: ExerciseCodeLabel[];
  instructions: string[];
  safetyNotes: string[];
  commonMistakes: string[];
  media: ExerciseMediaDto[];
  equipmentStatus: ExerciseEquipmentStatusDto;
  memberHistory: ExerciseMemberHistoryDto | null;
}

// ----- UC14: Progress, Recovery & BMI/TDEE -----

export type ProgressFreshness = "CURRENT" | "STALE";
export type RecoveryState = "RED" | "YELLOW" | "GREEN" | "NO_DATA";
export type ActivityLevel =
  | "SEDENTARY"
  | "LIGHT"
  | "MODERATE"
  | "ACTIVE"
  | "VERY_ACTIVE";

export interface BodyMetricsDto {
  /** Height and weight for the latest server-side calculation. */
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: ActivityLevel | null;
  measuredAt: string | null;
  bmi: number | null;
  bmiCategory: string | null;
  bmr: number | null;
  tdee: number | null;
  missingInputs: string[];
}

export interface UpdateBodyMetricsRequest {
  /** Reuse this id with the same payload when retrying a timed-out request. */
  requestId: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
}

export interface ExerciseProgressPointDto {
  performedOn: string;
  estimated1RMKg: number;
  isPR: boolean;
  isBaseline?: boolean;
}

export interface ExerciseProgressDto {
  exerciseId: string;
  exerciseName: string;
  history: ExerciseProgressPointDto[];
  currentPRKg: number | null;
}

export interface MuscleRecoveryDto {
  muscleGroup: ExerciseCodeLabel;
  hardSetsLast72h: number;
  lastHardSetAt: string | null;
  recoveryState: RecoveryState;
}

export interface MemberProgressResponse {
  period: {
    from: string;
    to: string;
    timeZone: string;
  };
  asOf: string;
  sourceUpdatedAt: string | null;
  freshness: ProgressFreshness;
  exerciseProgress: ExerciseProgressDto[];
  muscleRecovery: MuscleRecoveryDto[];
  bodyMetrics?: BodyMetricsDto | null;
}

// ----- UC19: AI Exercise Assistant & Swap -----

export interface AiChatRequest {
  /** Unique per submitted message; keep stable for retries of that message. */
  requestId: string;
  /** Null for a new screen session; never persist this chat client-side. */
  conversationId: string | null;
  message: string;
}

export interface AiChatResponse {
  conversationId: string;
  answer: string;
  safetyNotice: string | null;
  generatedAt: string;
}

export type SwapReason =
  | "EQUIPMENT_OCCUPIED"
  | "EQUIPMENT_SUSPECTED_FAULT"
  | "EXERCISE_UNSUITABLE";

export interface SwapSuggestionsRequest {
  /** Unique per suggestion attempt; retry with the unchanged body. */
  requestId: string;
  workoutSessionId: string;
  workoutExerciseId: string;
  reason: SwapReason;
  occupiedEquipmentIds: string[];
  discomfortReported: boolean;
}

export interface SwapOptionDto {
  exerciseId: string;
  name: string;
  equipment: ExerciseCodeLabel[];
  reason: string;
  instructions: string[];
  suggestedSets: number | null;
  suggestedReps: number | null;
  safetyNotes?: string[];
  memberHistory: ExerciseMemberHistoryDto | null;
}

export interface SwapSuggestionsResponse {
  suggestionId: string;
  sessionUpdatedAt: string;
  options: SwapOptionDto[];
}

export interface ReplaceWorkoutExerciseRequest {
  /** Unique per replacement attempt; retry with the unchanged body. */
  requestId: string;
  suggestionId: string;
  replacementExerciseId: string;
  expectedSessionUpdatedAt: string;
}

export interface ReplaceWorkoutExerciseResponse {
  session: WorkoutSessionDto;
  replacedExerciseId: string;
  replacementExerciseId: string;
  replacedAt: string;
}

// ----- UC17: Operations Report -----

export type OperationsReportBucket = "DAY" | "MONTH" | "YEAR";
export type ReportSourceStatus =
  | "CURRENT"
  | "DELAYED"
  | "INSUFFICIENT_HISTORY";

export interface OperationsCollectionPointDto {
  periodStart: string;
  collected: number | null;
  refunded: number | null;
}

export interface OperationsCheckInPointDto {
  periodStart: string;
  count: number;
}

export interface OperationsReportDto {
  period: {
    from: string;
    to: string;
    bucket: OperationsReportBucket;
    timeZone: string;
  };
  asOf: string;
  dataStatus: {
    payments: ReportSourceStatus;
    appointments: ReportSourceStatus;
    memberships: ReportSourceStatus;
    checkIns: ReportSourceStatus;
  };
  collections: {
    collected: number | null;
    refunded: number | null;
    netCollected: number | null;
    series: OperationsCollectionPointDto[];
  };
  ptUtilization: {
    openedSlots: number | null;
    bookedSlots: number | null;
    /** Server percentage: bookedSlots / openedSlots * 100. */
    ratePercent: number | null;
    completedWithMemberConfirmation: number | null;
  };
  members: {
    newAccounts: number | null;
    firstTimePurchasers: number | null;
    churn: {
      numerator: number | null;
      denominator: number | null;
      ratePercent: number | null;
    };
    retentionRatePercent: number | null;
    provisional: boolean;
  };
  checkInsByTime: OperationsCheckInPointDto[];
}
