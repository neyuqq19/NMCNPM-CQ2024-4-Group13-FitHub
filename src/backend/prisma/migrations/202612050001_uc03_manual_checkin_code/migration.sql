-- UC03: Support 8-character manual check-in code valid for 60 seconds alongside 20s QR.
ALTER TABLE "CheckInQr"
ADD COLUMN "manualCode" TEXT,
ADD COLUMN "manualExpiresAt" TIMESTAMPTZ(3);

CREATE INDEX "CheckInQr_manualCode_manualExpiresAt_idx"
ON "CheckInQr"("manualCode", "manualExpiresAt");
