import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { checkInFixture } from "./check-in-fixture";
import { hashPassword } from "../src/modules/auth/password";

/** Own ended appointment per UI run; never reset the shared PA5 appointment. */
export async function ptCompletionFixture() {
  const member = await checkInFixture(false);
  const db = new PrismaClient();
  try {
    const passwordHash = await hashPassword(member.password);
    // Paid membership and payment must satisfy the deferred constraint at commit.
    return await db.$transaction(async (tx) => {
      const trainer = await tx.user.create({ data: {
        email: `pt-ui-${randomUUID()}@example.com`, displayName: "PT kiểm thử QR",
        role: "TRAINER", status: "ACTIVE", verifiedAt: new Date(),
        passwordHash,
      } });
      const profile = await tx.trainerProfile.findUniqueOrThrow({ where: { userId: trainer.id } });
      const admin = await tx.user.findUniqueOrThrow({ where: { email: "admin@fithub.vn" } });
      const workDate = new Date(Date.now() + 7 * 3600000 - 86400000).toISOString().slice(0, 10);
      const startsOn = new Date(`${workDate.slice(0, 7)}-01T00:00:00Z`);
      const endsBefore = new Date(startsOn);
      endsBefore.setUTCMonth(endsBefore.getUTCMonth() + 3);
      const pack = await tx.package.create({ data: {
        code: `PT-UI-${randomUUID()}`, name: "Gói PT kiểm thử QR", price: 100000,
        durationMonths: 3, grantsGymAccess: true, ptSessionsIncluded: 2,
      } });
      const membership = await tx.membership.create({ data: {
        code: `PT-UI-${randomUUID()}`, requestId: randomUUID(), memberId: member.memberId,
        packageId: pack.id, packageNameSnapshot: pack.name, priceSnapshot: pack.price,
        durationMonthsSnapshot: 3, grantsGymAccessSnapshot: true,
        ptSessionsSnapshot: 2, ptSessionsRemaining: 1, status: "ACTIVE", startsOn, endsBefore,
      } });
      await tx.payment.create({ data: {
        idempotencyKey: randomUUID(),
        code: `PT-UI-${randomUUID()}`, membershipId: membership.id, amount: pack.price,
        method: "CASH", status: "CONFIRMED", confirmedById: admin.id,
        confirmedAt: new Date(`${workDate}T09:00:00+07:00`), benefitStatus: "GRANTED",
      } });
      const slot = await tx.workingSlot.create({ data: {
        trainerId: profile.id, memberId: member.memberId, workDate: new Date(workDate),
        startTime: new Date(`${workDate}T10:00:00+07:00`),
        endTime: new Date(`${workDate}T11:00:00+07:00`), status: "BOOKED",
      } });
      const appointment = await tx.appointment.create({ data: {
        code: `PT-UI-${randomUUID()}`, trainerId: profile.id, memberId: member.memberId,
        membershipId: membership.id, slotId: slot.id,
      } });
      const memberProfile = await tx.memberProfile.findUniqueOrThrow({ where: { id: member.memberId } });
      return {
        ...member, trainerEmail: trainer.email!, trainerUserId: trainer.id, memberUserId: memberProfile.userId,
        appointmentId: appointment.id, appointmentCode: appointment.code,
      };
    }, { timeout: 15000 });
  } finally {
    await db.$disconnect();
  }
}
