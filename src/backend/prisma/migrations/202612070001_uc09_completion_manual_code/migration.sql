ALTER TABLE "CompletionChallenge" ADD COLUMN "manualCodeHash" TEXT;
CREATE INDEX "CompletionChallenge_appointmentId_manualCodeHash_idx"
  ON "CompletionChallenge"("appointmentId", "manualCodeHash");
