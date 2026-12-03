import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";

function deterministicUuid(tag: string): string {
  const hex = createHash("sha256").update(`fithub-pa5:${tag}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function vnDateDaysAgo(daysAgo: number): string {
  const vnToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const date = new Date(`${vnToday}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

function vnTimestamp(daysAgo: number, hour: number, minute: number): Date {
  const ymd = vnDateDaysAgo(daysAgo);
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${ymd}T${hh}:${mm}:00+07:00`);
}

async function seedOperationsReportDemo(
  tx: Prisma.TransactionClient,
  adminId: string,
  passwordHash: string,
) {
  const memberSpecs = [
    { idx: 1, name: "Lê Minh Quân", joinedDaysAgo: 25 },
    { idx: 2, name: "Trần Ngọc Mai", joinedDaysAgo: 21 },
    { idx: 3, name: "Phạm Gia Huy", joinedDaysAgo: 17 },
    { idx: 4, name: "Nguyễn Thảo Vy", joinedDaysAgo: 13 },
    { idx: 5, name: "Võ Tuấn Kiệt", joinedDaysAgo: 9 },
    { idx: 6, name: "Đặng Khánh Linh", joinedDaysAgo: 6 },
    { idx: 7, name: "Bùi Đức Thịnh", joinedDaysAgo: 3 },
    { idx: 8, name: "Hoàng Bảo Trâm", joinedDaysAgo: 1 },
  ];

  const packages = await tx.package.findMany({
    where: { code: { in: ["GYM01", "GYM03", "GYM06", "GYM12"] } },
  });
  const packageByCode = new Map(packages.map((p) => [p.code, p]));
  if (packageByCode.size < 4) {
    throw Error("Run base db:seed first to create GYM01/GYM03/GYM06/GYM12 packages.");
  }

  const demoMembers = new Map<number, { profileId: string; activeMembershipId?: string }>();
  for (const spec of memberSpecs) {
    const code = `HV-RPT-0${spec.idx}`;
    const email = `pa5.rpt.0${spec.idx}@example.com`;
    const createdAt = vnTimestamp(spec.joinedDaysAgo, 9, 15 + spec.idx);
    const user = await tx.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        role: "MEMBER",
        displayName: spec.name,
        passwordHash,
        status: "ACTIVE",
        verifiedAt: createdAt,
        createdAt,
      },
    });
    const profile = await tx.memberProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        memberCode: code,
        createdAt,
      },
    });
    demoMembers.set(spec.idx, { profileId: profile.id });
  }

  const paymentSpecs = [
    { key: "01", memberIdx: 1, pkgCode: "GYM03", daysAgo: 25, hour: 9, minute: 30, status: "ACTIVE" as const },
    { key: "02", memberIdx: 2, pkgCode: "GYM06", daysAgo: 21, hour: 10, minute: 15, status: "ACTIVE" as const },
    { key: "03", memberIdx: 3, pkgCode: "GYM01", daysAgo: 17, hour: 14, minute: 20, status: "ACTIVE" as const },
    { key: "04", memberIdx: 4, pkgCode: "GYM12", daysAgo: 13, hour: 16, minute: 40, status: "ACTIVE" as const },
    { key: "05", memberIdx: 1, pkgCode: "GYM01", daysAgo: 11, hour: 18, minute: 5, status: "SCHEDULED" as const },
    { key: "06", memberIdx: 5, pkgCode: "GYM06", daysAgo: 9, hour: 11, minute: 10, status: "ACTIVE" as const },
    { key: "07", memberIdx: 6, pkgCode: "GYM03", daysAgo: 6, hour: 17, minute: 50, status: "ACTIVE" as const },
    { key: "08", memberIdx: 2, pkgCode: "GYM03", daysAgo: 4, hour: 19, minute: 25, status: "SCHEDULED" as const },
    { key: "09", memberIdx: 7, pkgCode: "GYM06", daysAgo: 3, hour: 15, minute: 0, status: "ACTIVE" as const },
    { key: "10", memberIdx: 8, pkgCode: "GYM03", daysAgo: 1, hour: 10, minute: 45, status: "ACTIVE" as const },
  ];

  let reportPaymentsCreated = 0;
  for (const item of paymentSpecs) {
    const mCode = `DK-RPT-${item.key}`;
    const existing = await tx.membership.findUnique({ where: { code: mCode } });
    const targetMember = demoMembers.get(item.memberIdx)!;
    if (existing) {
      if (item.status === "ACTIVE" && !targetMember.activeMembershipId) {
        targetMember.activeMembershipId = existing.id;
      }
      continue;
    }
    const pkg = packageByCode.get(item.pkgCode)!;
    const startYmd = vnDateDaysAgo(item.status === "SCHEDULED" ? -5 : item.daysAgo);
    const startsOn = new Date(`${startYmd}T00:00:00Z`);
    const endsBefore = new Date(startsOn);
    endsBefore.setUTCMonth(endsBefore.getUTCMonth() + pkg.durationMonths);
    const confirmedAt = vnTimestamp(item.daysAgo, item.hour, item.minute);

    const membership = await tx.membership.create({
      data: {
        code: mCode,
        requestId: deterministicUuid(`membership:${mCode}`),
        memberId: targetMember.profileId,
        packageId: pkg.id,
        packageNameSnapshot: pkg.name,
        durationMonthsSnapshot: pkg.durationMonths,
        priceSnapshot: pkg.price,
        grantsGymAccessSnapshot: pkg.grantsGymAccess,
        ptSessionsSnapshot: pkg.ptSessionsIncluded,
        ptSessionsRemaining: pkg.ptSessionsIncluded,
        startsOn,
        endsBefore,
        status: item.status,
        createdAt: confirmedAt,
      },
    });
    if (item.status === "ACTIVE" && !targetMember.activeMembershipId) {
      targetMember.activeMembershipId = membership.id;
    }

    const isVnpay = Number(item.key) % 2 === 0;
    await tx.payment.create({
      data: {
        code: `GD-RPT-${item.key}`,
        membershipId: membership.id,
        amount: pkg.price,
        method: isVnpay ? "VNPAY" : "CASH",
        status: "CONFIRMED",
        idempotencyKey: deterministicUuid(`payment:${item.key}`),
        confirmedById: isVnpay ? null : adminId,
        confirmedAt,
        createdAt: confirmedAt,
        ...(isVnpay ? { vnpTxnRef: `VNP-RPT-${item.key}` } : {}),
      },
    });
    reportPaymentsCreated += 1;
  }

  const scannerSessionId = deterministicUuid("rpt-scanner-session");
  const scannerId = deterministicUuid("rpt-scanner");
  const scannerCreatedAt = vnTimestamp(26, 5, 30);
  const scannerExpiresAt = new Date(scannerCreatedAt.getTime() + 90 * 86400_000);

  await tx.session.upsert({
    where: { id: scannerSessionId },
    update: {},
    create: {
      id: scannerSessionId,
      userId: adminId,
      tokenHash: createHash("sha256").update("fithub-pa5-report-scanner-session").digest("hex"),
      requestId: deterministicUuid("rpt-scanner-session-req"),
      platform: "WEB",
      deviceId: deterministicUuid("rpt-scanner-device"),
      createdAt: scannerCreatedAt,
      expiresAt: scannerExpiresAt,
    },
  });

  await tx.checkInScanner.upsert({
    where: { id: scannerId },
    update: {},
    create: {
      id: scannerId,
      sessionId: scannerSessionId,
      adminId,
      deviceId: deterministicUuid("rpt-scanner-device"),
      label: "Quầy lễ tân PA5 Demo",
      enabled: true,
      createdAt: scannerCreatedAt,
    },
  });

  const checkInSpecs = [
    { key: "01", memberIdx: 1, daysAgo: 20, hour: 6, minute: 35 },
    { key: "02", memberIdx: 2, daysAgo: 19, hour: 7, minute: 10 },
    { key: "03", memberIdx: 3, daysAgo: 16, hour: 17, minute: 20 },
    { key: "04", memberIdx: 4, daysAgo: 12, hour: 18, minute: 5 },
    { key: "05", memberIdx: 1, daysAgo: 12, hour: 18, minute: 40 },
    { key: "06", memberIdx: 2, daysAgo: 10, hour: 7, minute: 45 },
    { key: "07", memberIdx: 5, daysAgo: 8, hour: 17, minute: 15 },
    { key: "08", memberIdx: 4, daysAgo: 8, hour: 19, minute: 10 },
    { key: "09", memberIdx: 6, daysAgo: 5, hour: 8, minute: 20 },
    { key: "10", memberIdx: 5, daysAgo: 5, hour: 17, minute: 55 },
    { key: "11", memberIdx: 3, daysAgo: 5, hour: 18, minute: 30 },
    { key: "12", memberIdx: 1, daysAgo: 4, hour: 6, minute: 50 },
    { key: "13", memberIdx: 7, daysAgo: 3, hour: 16, minute: 25 },
    { key: "14", memberIdx: 6, daysAgo: 3, hour: 18, minute: 15 },
    { key: "15", memberIdx: 2, daysAgo: 2, hour: 7, minute: 30 },
    { key: "16", memberIdx: 4, daysAgo: 2, hour: 11, minute: 40 },
    { key: "17", memberIdx: 5, daysAgo: 2, hour: 17, minute: 5 },
    { key: "18", memberIdx: 7, daysAgo: 2, hour: 19, minute: 35 },
    { key: "19", memberIdx: 8, daysAgo: 1, hour: 17, minute: 45 },
    { key: "20", memberIdx: 6, daysAgo: 1, hour: 18, minute: 20 },
    { key: "21", memberIdx: 3, daysAgo: 1, hour: 20, minute: 10 },
    { key: "22", memberIdx: 1, daysAgo: 0, hour: 7, minute: 5 },
    { key: "23", memberIdx: 5, daysAgo: 0, hour: 9, minute: 30 },
    { key: "24", memberIdx: 8, daysAgo: 0, hour: 10, minute: 45 },
  ];

  let reportCheckInsCreated = 0;
  for (const ci of checkInSpecs) {
    const recordId = deterministicUuid(`checkin-record:${ci.key}`);
    if (await tx.checkInRecord.findUnique({ where: { id: recordId } })) continue;
    const member = demoMembers.get(ci.memberIdx);
    if (!member?.activeMembershipId) continue;

    const txId = deterministicUuid(`checkin-tx:${ci.key}`);
    const checkedInAt = vnTimestamp(ci.daysAgo, ci.hour, ci.minute);
    await tx.checkInTransaction.upsert({
      where: { id: txId },
      update: {},
      create: {
        id: txId,
        scannerId,
        payloadHash: createHash("sha256").update(`pa5-rpt-checkin-${ci.key}`).digest("hex"),
        result: { status: "APPROVED", source: "PA5_DEMO_SEED" },
        createdAt: checkedInAt,
      },
    });
    await tx.checkInRecord.create({
      data: {
        id: recordId,
        transactionId: txId,
        memberId: member.profileId,
        membershipId: member.activeMembershipId,
        checkedInAt,
      },
    });
    reportCheckInsCreated += 1;
  }

  return { reportMembers: memberSpecs.length, reportPaymentsCreated, reportCheckInsCreated };
}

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
    const reportSummary = await seedOperationsReportDemo(tx, admin.id, passwordHash);
    return {
      memberEmail: member.email,
      trainerEmail: trainer.email,
      appointmentId: appointment.id,
      appointmentStatus: appointment.status,
      equipmentId: equipment.id,
      equipmentCode: equipment.code,
      ...reportSummary,
    };
  });
  console.log(JSON.stringify(fixture, null, 2));
  console.log(
    "Existing accounts/passwords and processed appointment/incident states were preserved. No QR or token is written to output.",
  );
}
main().finally(() => db.$disconnect());
