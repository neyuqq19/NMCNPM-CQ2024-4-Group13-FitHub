import type {
  ExerciseEquipmentCode,
  HealthDisclosureStatus,
  HealthLimitationCode,
  MovementPatternCode,
  MuscleGroupCode,
  SwapReason,
  TrainingGoal,
  WeekdayCode,
} from "@fithub/contracts";

export const AI_PROVIDER = Symbol("AI_PROVIDER");

export interface CatalogCandidateForAi {
  id: string;
  name: string;
  primaryMuscle: MuscleGroupCode;
  movementPattern: MovementPatternCode;
  equipmentCode: ExerciseEquipmentCode;
  contraindications: string[];
}

export interface GenerateTrainingPlanInput {
  requestId: string;
  goal: TrainingGoal;
  daysPerWeek: number;
  availableDays: WeekdayCode[];
  sessionMinutes: 45 | 60;
  equipmentCodes: ExerciseEquipmentCode[];
  healthDisclosureStatus: HealthDisclosureStatus;
  limitationCodes: HealthLimitationCode[];
  allowedExercises: CatalogCandidateForAi[];
}

export interface RawAiTrainingPlanDay {
  dayOfWeek: string;
  focus: string;
  estimatedMinutes: number;
  exercises: {
    exerciseId: string;
    sets: number;
    reps: string;
    restSeconds: number;
    notes?: string;
  }[];
}

export interface RawAiTrainingPlanOutput {
  days: RawAiTrainingPlanDay[];
  warnings?: string[];
}

export interface AnswerExerciseQuestionInput {
  requestId: string;
  message: string;
  catalogContext: {
    id: string;
    name: string;
    primaryMuscle: MuscleGroupCode;
    equipmentCode: ExerciseEquipmentCode;
    instructions: string[];
    safetyNotes: string[];
  }[];
}

export interface RawAiChatOutput {
  answer: string;
  referencedExerciseIds: string[];
  safetyNotice: string | null;
}

export interface RankSwapCandidatesInput {
  requestId: string;
  targetExerciseName: string;
  reason: SwapReason;
  candidates: CatalogCandidateForAi[];
}

export interface RawAiSwapOutput {
  options: {
    exerciseId: string;
    rationale: string;
  }[];
}

export interface AiProvider {
  generateTrainingPlan(input: GenerateTrainingPlanInput): Promise<RawAiTrainingPlanOutput>;
  answerExerciseQuestion(input: AnswerExerciseQuestionInput): Promise<RawAiChatOutput>;
  rankSwapCandidates(input: RankSwapCandidatesInput): Promise<RawAiSwapOutput>;
}
