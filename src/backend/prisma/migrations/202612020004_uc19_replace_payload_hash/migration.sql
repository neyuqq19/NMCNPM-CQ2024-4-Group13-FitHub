-- UC19: Store payloadHash on ExerciseReplacementLog to enforce 409 IDEMPOTENCY_KEY_REUSED
ALTER TABLE "ExerciseReplacementLog" ADD COLUMN IF NOT EXISTS "payloadHash" TEXT NOT NULL DEFAULT '';
