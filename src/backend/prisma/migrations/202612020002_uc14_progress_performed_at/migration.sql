-- UC14: Exact timestamp support on WorkoutSession for 48h/72h recovery calculation

ALTER TABLE "WorkoutSession" ADD COLUMN "performedAt" TIMESTAMPTZ(3);
CREATE INDEX "WorkoutSession_memberId_performedAt_idx" ON "WorkoutSession"("memberId", "performedAt");
