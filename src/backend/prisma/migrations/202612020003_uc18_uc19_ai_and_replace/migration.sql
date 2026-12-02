-- UC18 & UC19: AI Training Plans, Assistant Chat, Swap Suggestions, and Safe Workout Replacement

CREATE TYPE "WorkoutSessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');
ALTER TABLE "WorkoutSession" ADD COLUMN "status" "WorkoutSessionStatus" NOT NULL DEFAULT 'COMPLETED';
ALTER TABLE "WorkoutExercise" ADD COLUMN "isCompleted" BOOLEAN NOT NULL DEFAULT true;

CREATE TYPE "TrainingGoal" AS ENUM ('MUSCLE_GAIN', 'FAT_LOSS', 'FITNESS');
CREATE TYPE "TrainingPlanDraftStatus" AS ENUM ('READY', 'APPLIED', 'EXPIRED');

CREATE TABLE "TrainingPlanDraft" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "memberId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "TrainingPlanDraftStatus" NOT NULL DEFAULT 'READY',
    "goal" "TrainingGoal" NOT NULL,
    "daysPerWeek" INTEGER NOT NULL,
    "availableDays" TEXT[],
    "sessionMinutes" INTEGER NOT NULL,
    "equipmentCodes" TEXT[],
    "healthDisclosureStatus" TEXT NOT NULL,
    "limitationCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sanitizedDays" JSONB NOT NULL,
    "validationWarnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "applyRequestId" UUID,
    "generatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "appliedAt" TIMESTAMPTZ(3),

    CONSTRAINT "TrainingPlanDraft_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TrainingPlanDraft_memberId_requestId_key" ON "TrainingPlanDraft"("memberId", "requestId");
CREATE INDEX "TrainingPlanDraft_memberId_status_expiresAt_idx" ON "TrainingPlanDraft"("memberId", "status", "expiresAt");
ALTER TABLE "TrainingPlanDraft"
    ADD CONSTRAINT "TrainingPlanDraft_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TrainingPlan" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "memberId" UUID NOT NULL,
    "draftId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "goal" "TrainingGoal" NOT NULL,
    "daysPerWeek" INTEGER NOT NULL,
    "availableDays" TEXT[],
    "sessionMinutes" INTEGER NOT NULL,
    "days" JSONB NOT NULL,
    "validationWarnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "appliedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrainingPlan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TrainingPlan_draftId_key" ON "TrainingPlan"("draftId");
CREATE INDEX "TrainingPlan_memberId_isCurrent_idx" ON "TrainingPlan"("memberId", "isCurrent");
ALTER TABLE "TrainingPlan"
    ADD CONSTRAINT "TrainingPlan_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainingPlan"
    ADD CONSTRAINT "TrainingPlan_draftId_fkey"
    FOREIGN KEY ("draftId") REFERENCES "TrainingPlanDraft"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AiConversation" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "memberId" UUID NOT NULL,
    "lastRequestId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AiConversation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiConversation_memberId_expiresAt_idx" ON "AiConversation"("memberId", "expiresAt");
ALTER TABLE "AiConversation"
    ADD CONSTRAINT "AiConversation_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ExerciseSwapSuggestion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "memberId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "workoutSessionId" UUID NOT NULL,
    "workoutExerciseId" UUID NOT NULL,
    "sourceSessionUpdatedAt" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "optionExerciseIds" TEXT[],
    "optionsJson" JSONB NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseSwapSuggestion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ExerciseSwapSuggestion_memberId_requestId_key" ON "ExerciseSwapSuggestion"("memberId", "requestId");
CREATE INDEX "ExerciseSwapSuggestion_memberId_workoutSessionId_expiresAt_idx" ON "ExerciseSwapSuggestion"("memberId", "workoutSessionId", "expiresAt");
ALTER TABLE "ExerciseSwapSuggestion"
    ADD CONSTRAINT "ExerciseSwapSuggestion_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ExerciseReplacementLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "memberId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "suggestionId" UUID NOT NULL,
    "workoutSessionId" UUID NOT NULL,
    "workoutExerciseId" UUID NOT NULL,
    "previousExerciseId" UUID,
    "previousExerciseName" TEXT NOT NULL,
    "newExerciseId" UUID NOT NULL,
    "newExerciseName" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseReplacementLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ExerciseReplacementLog_memberId_requestId_key" ON "ExerciseReplacementLog"("memberId", "requestId");
CREATE INDEX "ExerciseReplacementLog_workoutSessionId_workoutExerciseId_idx" ON "ExerciseReplacementLog"("workoutSessionId", "workoutExerciseId");
ALTER TABLE "ExerciseReplacementLog"
    ADD CONSTRAINT "ExerciseReplacementLog_memberId_fkey"
    FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
