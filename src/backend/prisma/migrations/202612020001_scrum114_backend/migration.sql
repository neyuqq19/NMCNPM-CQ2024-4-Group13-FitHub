-- CreateEnum
-- Additive only: nullable legacy fields, no inferred backfill or destructive changes.
CREATE TYPE "IncidentType" AS ENUM ('DAMAGE', 'ELECTRICAL', 'NOISE', 'OTHER');

-- AlterTable
ALTER TABLE "EquipmentIncident" ADD COLUMN     "incidentType" "IncidentType";

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "completedAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "ApiMutation" (
    "id" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "requestId" UUID NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiMutation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompletionChallenge" (
    "id" UUID NOT NULL,
    "appointmentId" UUID NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "issuedAt" TIMESTAMPTZ(3) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "CompletionChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionAccrual" (
    "id" UUID NOT NULL,
    "appointmentId" UUID NOT NULL,
    "trainerId" UUID NOT NULL,
    "amountVnd" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACCRUED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionAccrual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentImage" (
    "id" UUID NOT NULL,
    "uploadedById" UUID NOT NULL,
    "incidentId" UUID,
    "content" BYTEA NOT NULL,
    "contentHash" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentSupplement" (
    "id" UUID NOT NULL,
    "incidentId" UUID NOT NULL,
    "reporterId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentSupplement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncidentNotice" (
    "id" UUID NOT NULL,
    "incidentId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "leaseUntil" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncidentNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApiMutation_actorId_action_createdAt_idx" ON "ApiMutation"("actorId", "action", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ApiMutation_actorId_action_requestId_key" ON "ApiMutation"("actorId", "action", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "CompletionChallenge_payloadHash_key" ON "CompletionChallenge"("payloadHash");

-- CreateIndex
CREATE INDEX "CompletionChallenge_appointmentId_expiresAt_idx" ON "CompletionChallenge"("appointmentId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionAccrual_appointmentId_key" ON "CommissionAccrual"("appointmentId");

-- CreateIndex
CREATE INDEX "CommissionAccrual_trainerId_createdAt_idx" ON "CommissionAccrual"("trainerId", "createdAt");

-- CreateIndex
CREATE INDEX "IncidentImage_uploadedById_createdAt_idx" ON "IncidentImage"("uploadedById", "createdAt");

-- CreateIndex
CREATE INDEX "IncidentImage_incidentId_idx" ON "IncidentImage"("incidentId");

-- CreateIndex
CREATE INDEX "IncidentSupplement_incidentId_createdAt_idx" ON "IncidentSupplement"("incidentId", "createdAt");

-- CreateIndex
CREATE INDEX "IncidentNotice_status_createdAt_idx" ON "IncidentNotice"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "ApiMutation" ADD CONSTRAINT "ApiMutation_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompletionChallenge" ADD CONSTRAINT "CompletionChallenge_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionAccrual" ADD CONSTRAINT "CommissionAccrual_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionAccrual" ADD CONSTRAINT "CommissionAccrual_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "TrainerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentImage" ADD CONSTRAINT "IncidentImage_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentImage" ADD CONSTRAINT "IncidentImage_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "EquipmentIncident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentSupplement" ADD CONSTRAINT "IncidentSupplement_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "EquipmentIncident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentSupplement" ADD CONSTRAINT "IncidentSupplement_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncidentNotice" ADD CONSTRAINT "IncidentNotice_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "EquipmentIncident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CommissionAccrual" ADD CONSTRAINT "commission_amount_nonnegative" CHECK ("amountVnd" >= 0 AND status = 'ACCRUED');
ALTER TABLE "CompletionChallenge" ADD CONSTRAINT "completion_challenge_period" CHECK ("expiresAt" > "issuedAt" AND "payloadHash" ~ '^[0-9a-f]{64}$');
ALTER TABLE "IncidentImage" ADD CONSTRAINT "incident_image_size" CHECK ("sizeBytes" BETWEEN 1 AND 5242880 AND octet_length(content) = "sizeBytes" AND "mimeType" IN ('image/png', 'image/jpeg', 'image/webp'));
ALTER TABLE "IncidentNotice" ADD CONSTRAINT "incident_notice_state" CHECK (status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED') AND attempts >= 0);

