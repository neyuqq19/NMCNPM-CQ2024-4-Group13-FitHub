import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";

// Explicit opt-in demo fixture only. Never write fixture accounts into shared Supabase.
for (const value of [process.env.DATABASE_URL, process.env.DIRECT_URL]) {
  const url = new URL(value || "postgresql://invalid/invalid");
  if (
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !["/fithub", "/fithub_test"].includes(url.pathname)
  )
    throw Error("PA5 demo seed requires local fithub or fithub_test.");
}
const password = process.env.SEED_PASSWORD;
if (!password || password.length < 12)
  throw Error(
    "Set SEED_PASSWORD (12+ characters) before seeding PA5 demo accounts.",
  );
const db = new PrismaClient();
async function main() {
  const passwordHash = await hashPassword(password!);
  const fixture = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended('pa5-demo-seed', 0))`;
    const admin = await tx.user.findFirst({
      where: { role: "ADMIN", status: "ACTIVE" },
    });
    if (!admin)
      throw Error("Run the base db:seed first to create a demo Admin.");
    const user = async (email: string, role: "MEMBER" | "TRAINER") => {
      const account = await tx.user.upsert({
        where: { email },
        update: {},
        create: {
          email,
          role,
          displayName: `PA5 demo ${role}`,
          passwordHash,
          status: "ACTIVE",
          verifiedAt: new Date(),
        },
      });
      if (account.role !== role)
        throw Error(`Existing demo email has unexpected role: ${email}`);
      return account;
    };
    const member = await user("pa5.member@example.com", "MEMBER");
    const trainer = await user("pa5.trainer@example.com", "TRAINER");
    const memberProfile = await tx.memberProfile.upsert({
      where: { userId: member.id },
      update: {},
      create: { userId: member.id, memberCode: "HV-PA5-DEMO" },
    });
    const trainerProfile = await tx.trainerProfile.upsert({
      where: { userId: trainer.id },
      update: {},
      create: { userId: trainer.id, trainerCode: "PT-PA5-DEMO" },
    });
    const pkg = await tx.package.upsert({
      where: { code: "PA5-DEMO" },
      update: {},
      create: {
        code: "PA5-DEMO",
        name: "Gói demo backend PA5",
        durationMonths: 1,
        price: 100000,
        ptSessionsIncluded: 4,
      },
    });
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const workDate = new Date(Date.parse(today) - 86400000);
    const membership = await tx.membership.upsert({
      where: { code: "DK-PA5-DEMO" },
      update: {},
      create: {
        code: "DK-PA5-DEMO",
        requestId: randomUUID(),
        memberId: memberProfile.id,
        packageId: pkg.id,
        packageNameSnapshot: pkg.name,
        durationMonthsSnapshot: 1,
        priceSnapshot: 100000,
        grantsGymAccessSnapshot: true,
        ptSessionsSnapshot: 4,
        ptSessionsRemaining: 3,
        status: "ACTIVE",
        startsOn: workDate,
        endsBefore: new Date(+workDate + 31 * 86400000),
      },
    });
    await tx.payment.upsert({
      where: { membershipId: membership.id },
      update: {},
      create: {
        code: "GD-PA5-DEMO",
        membershipId: membership.id,
        amount: 100000,
        status: "CONFIRMED",
        method: "CASH",
        confirmedAt: new Date(),
        confirmedById: admin.id,
        idempotencyKey: randomUUID(),
      },
    });
    let appointment = await tx.appointment.findUnique({
      where: { code: "LH-PA5-DEMO" },
    });
    if (!appointment) {
      const startTime = new Date(
        `${workDate.toISOString().slice(0, 10)}T09:00:00+07:00`,
      );
      const slot = await tx.workingSlot.create({
        data: {
          trainerId: trainerProfile.id,
          memberId: memberProfile.id,
          workDate,
          startTime,
          endTime: new Date(+startTime + 3600000),
          status: "BOOKED",
        },
      });
      appointment = await tx.appointment.create({
        data: {
          code: "LH-PA5-DEMO",
          memberId: memberProfile.id,
          trainerId: trainerProfile.id,
          membershipId: membership.id,
          slotId: slot.id,
        },
      });
    }
    const equipment = await tx.equipment.upsert({
      where: { qrCodePayload: "FITHUB:PA5:DEMO:EQUIPMENT" },
      update: {},
      create: {
        code: "EQ-FUNCTIONAL-999999999",
        name: "Máy demo backend UC11",
        category: "FUNCTIONAL",
        zone: "PA5 demo",
        qrCodePayload: "FITHUB:PA5:DEMO:EQUIPMENT",
      },
    });
    return {
      memberEmail: member.email,
      trainerEmail: trainer.email,
      appointmentId: appointment.id,
      appointmentStatus: appointment.status,
      equipmentId: equipment.id,
      equipmentCode: equipment.code,
    };
  });
  console.log(JSON.stringify(fixture, null, 2));
  console.log(
    "Existing accounts/passwords and processed appointment/incident states were preserved. No QR or token is written to output.",
  );
}
main().finally(() => db.$disconnect());
