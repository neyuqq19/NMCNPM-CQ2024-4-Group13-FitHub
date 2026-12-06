-- UC14: Server-side BMI/BMR/TDEE persistence on MemberProfile
CREATE TYPE "ActivityLevel" AS ENUM ('SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE', 'VERY_ACTIVE');

ALTER TABLE "MemberProfile"
  ADD COLUMN "activityLevel" "ActivityLevel",
  ADD COLUMN "bodyMetricsMeasuredAt" TIMESTAMPTZ(3);
