-- UC12: Normalized Exercise Library + nullable exerciseId on WorkoutExercise & PersonalRecord

CREATE TYPE "ExerciseStatus" AS ENUM ('ACTIVE', 'ARCHIVED');
CREATE TYPE "MuscleGroupCode" AS ENUM ('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES', 'CORE', 'FULL_BODY');
CREATE TYPE "MovementPatternCode" AS ENUM ('PUSH', 'PULL', 'HINGE', 'SQUAT', 'LUNGE', 'CARRY', 'CORE', 'CARDIO');
CREATE TYPE "ExerciseEquipmentCode" AS ENUM ('BODYWEIGHT', 'BARBELL', 'DUMBBELL', 'KETTLEBELL', 'CABLE', 'MACHINE', 'BENCH', 'CARDIO_MACHINE', 'OTHER');
CREATE TYPE "ExerciseMediaType" AS ENUM ('VIDEO', 'GIF', 'IMAGE');

CREATE TABLE "Exercise" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "status" "ExerciseStatus" NOT NULL DEFAULT 'ACTIVE',
    "primaryMuscle" "MuscleGroupCode" NOT NULL,
    "secondaryMuscles" "MuscleGroupCode"[] DEFAULT ARRAY[]::"MuscleGroupCode"[],
    "movementPattern" "MovementPatternCode" NOT NULL,
    "equipmentCode" "ExerciseEquipmentCode" NOT NULL,
    "equipmentCategory" "EquipmentCategory",
    "instructions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "safetyNotes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "commonMistakes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contraindications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Exercise_code_key" ON "Exercise"("code");
CREATE UNIQUE INDEX "Exercise_normalizedName_key" ON "Exercise"("normalizedName");
CREATE INDEX "Exercise_status_primaryMuscle_idx" ON "Exercise"("status", "primaryMuscle");
CREATE INDEX "Exercise_status_equipmentCode_idx" ON "Exercise"("status", "equipmentCode");
CREATE INDEX "Exercise_status_movementPattern_idx" ON "Exercise"("status", "movementPattern");

CREATE TABLE "ExerciseMedia" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exerciseId" UUID NOT NULL,
    "type" "ExerciseMediaType" NOT NULL,
    "url" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseMedia_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ExerciseMedia_exerciseId_sortOrder_idx" ON "ExerciseMedia"("exerciseId", "sortOrder");

ALTER TABLE "ExerciseMedia"
    ADD CONSTRAINT "ExerciseMedia_exerciseId_fkey"
    FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Non-breaking nullable link on WorkoutExercise and PersonalRecord
ALTER TABLE "WorkoutExercise" ADD COLUMN "exerciseId" UUID;
CREATE INDEX "WorkoutExercise_exerciseId_idx" ON "WorkoutExercise"("exerciseId");
ALTER TABLE "WorkoutExercise"
    ADD CONSTRAINT "WorkoutExercise_exerciseId_fkey"
    FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PersonalRecord" ADD COLUMN "exerciseId" UUID;
CREATE INDEX "PersonalRecord_memberId_exerciseId_idx" ON "PersonalRecord"("memberId", "exerciseId");
ALTER TABLE "PersonalRecord"
    ADD CONSTRAINT "PersonalRecord_exerciseId_fkey"
    FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;
