-- UC17 range aggregation indexes; additive and safe for PA4 records.
CREATE INDEX "MemberProfile_createdAt_idx" ON "MemberProfile" ("createdAt");
CREATE INDEX "CheckInRecord_checkedInAt_idx" ON "CheckInRecord" ("checkedInAt");
