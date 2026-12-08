-- Supabase Postgres Best Practices:
-- 1. Drop strictly redundant index (prefix already covered by Reminder_sourceType_sourceId_reminderType_recipientId_key)
DROP INDEX IF EXISTS "Reminder_sourceType_sourceId_idx";

-- 2. Missing foreign key covering indexes (fixes all 18 Supabase 0001_unindexed_foreign_keys lints)
CREATE INDEX IF NOT EXISTS "Membership_packageId_idx" ON "Membership" ("packageId");
CREATE INDEX IF NOT EXISTS "Payment_confirmedById_idx" ON "Payment" ("confirmedById");
CREATE INDEX IF NOT EXISTS "AuditLog_actorId_idx" ON "AuditLog" ("actorId");
CREATE INDEX IF NOT EXISTS "CheckInScanner_adminId_idx" ON "CheckInScanner" ("adminId");
CREATE INDEX IF NOT EXISTS "CheckInTransaction_qrId_createdAt_idx" ON "CheckInTransaction" ("qrId", "createdAt");
CREATE INDEX IF NOT EXISTS "CheckInTransaction_scannerId_idx" ON "CheckInTransaction" ("scannerId");
CREATE INDEX IF NOT EXISTS "CheckInRecord_membershipId_idx" ON "CheckInRecord" ("membershipId");
CREATE INDEX IF NOT EXISTS "PersonalRecord_exerciseId_idx" ON "PersonalRecord" ("exerciseId");
CREATE INDEX IF NOT EXISTS "FreezePeriod_createdById_idx" ON "FreezePeriod" ("createdById");
CREATE INDEX IF NOT EXISTS "WorkingSlot_memberId_idx" ON "WorkingSlot" ("memberId");
CREATE INDEX IF NOT EXISTS "EquipmentIncident_reportedById_reportedAt_idx" ON "EquipmentIncident" ("reportedById", "reportedAt");
CREATE INDEX IF NOT EXISTS "EquipmentIncident_resolvedById_idx" ON "EquipmentIncident" ("resolvedById");
CREATE INDEX IF NOT EXISTS "EquipmentHistory_actorId_idx" ON "EquipmentHistory" ("actorId");
CREATE INDEX IF NOT EXISTS "Reminder_recipientId_idx" ON "Reminder" ("recipientId");
CREATE INDEX IF NOT EXISTS "Appointment_membershipId_idx" ON "Appointment" ("membershipId");
CREATE INDEX IF NOT EXISTS "Appointment_verifiedById_idx" ON "Appointment" ("verifiedById");
CREATE INDEX IF NOT EXISTS "IncidentSupplement_reporterId_idx" ON "IncidentSupplement" ("reporterId");
CREATE INDEX IF NOT EXISTS "IncidentNotice_incidentId_idx" ON "IncidentNotice" ("incidentId");

-- 3. Composite indexes for hot multi-column filters and sorts
CREATE INDEX IF NOT EXISTS "User_role_status_idx" ON "User" ("role", "status");
CREATE INDEX IF NOT EXISTS "Payment_status_createdAt_id_idx" ON "Payment" ("status", "createdAt", "id");
CREATE INDEX IF NOT EXISTS "WorkoutExercise_sessionId_exerciseId_idx" ON "WorkoutExercise" ("sessionId", "exerciseId");
CREATE INDEX IF NOT EXISTS "WorkingSlot_workDate_startTime_idx" ON "WorkingSlot" ("workDate", "startTime");
CREATE INDEX IF NOT EXISTS "EquipmentIncident_status_reportedAt_idx" ON "EquipmentIncident" ("status", "reportedAt");
CREATE INDEX IF NOT EXISTS "CommissionAccrual_createdAt_id_idx" ON "CommissionAccrual" ("createdAt", "id");
CREATE INDEX IF NOT EXISTS "IncidentNotice_createdAt_id_idx" ON "IncidentNotice" ("createdAt", "id");
CREATE INDEX IF NOT EXISTS "TrainingPlanDraft_memberId_version_idx" ON "TrainingPlanDraft" ("memberId", "version");

-- 4. Targeted partial & GIN indexes for high-selectivity queues, lookups, and array filters
CREATE INDEX IF NOT EXISTS "AiMessage_requestId_idx"
  ON "AiMessage" ("requestId")
  WHERE "requestId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "Membership_active_endsBefore_idx"
  ON "Membership" ("endsBefore")
  WHERE "status" IN ('ACTIVE', 'SCHEDULED', 'FROZEN');

CREATE INDEX IF NOT EXISTS "Appointment_confirmed_slotId_idx"
  ON "Appointment" ("slotId")
  WHERE "status" = 'CONFIRMED';

CREATE INDEX IF NOT EXISTS "WorkingSlot_booked_endTime_idx"
  ON "WorkingSlot" ("endTime")
  WHERE "status" = 'BOOKED';

CREATE INDEX IF NOT EXISTS "WorkingSlot_open_trainer_start_idx"
  ON "WorkingSlot" ("trainerId", "startTime")
  WHERE "status" = 'OPEN';

CREATE INDEX IF NOT EXISTS "IncidentNotice_dispatchable_idx"
  ON "IncidentNotice" ("createdAt")
  WHERE "status" IN ('PENDING', 'FAILED', 'PROCESSING') AND "attempts" < 5;

CREATE INDEX IF NOT EXISTS "TrainingPlanDraft_ready_expiresAt_idx"
  ON "TrainingPlanDraft" ("expiresAt")
  WHERE "status" = 'READY';

CREATE INDEX IF NOT EXISTS "Payment_vnpay_pending_expiresAt_idx"
  ON "Payment" ("vnpExpiresAt")
  WHERE "status" = 'PENDING' AND "method" = 'VNPAY';

CREATE INDEX IF NOT EXISTS "Payment_mismatched_idx"
  ON "Payment" ("createdAt" DESC, "id" DESC)
  WHERE "reconciliationStatus" = 'MISMATCHED';

CREATE INDEX IF NOT EXISTS "CheckInQr_session_manualExpiresAt_idx"
  ON "CheckInQr" ("sessionId", "manualExpiresAt")
  WHERE "manualExpiresAt" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "Exercise_secondaryMuscles_gin_idx"
  ON "Exercise" USING GIN ("secondaryMuscles");
