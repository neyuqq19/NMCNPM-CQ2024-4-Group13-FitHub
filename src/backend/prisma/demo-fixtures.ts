import { randomUUID, createHash } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";
import { eligibleMembership } from "../src/modules/check-ins/eligibility";
import { assertLocalFixtureDatabase, fixtureUuid } from "./demo-fixture-common";

const MINUTE = 60000, DAY = 86400000;
export type DemoFixtureOptions = { runId: string; demoAt: string };
const vnDate = (date: Date) => new Date(+date + 7 * 3600000).toISOString().slice(0, 10);

export function planDemoFixtures(options: DemoFixtureOptions) {
  if (!/^[a-z0-9][a-z0-9-]{0,23}$/.test(options.runId)) throw new Error("FIXTURE_RUN_ID_INVALID");
  const date = new Date(options.demoAt);
  if (!/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:00\+07:00$/.test(options.demoAt) ||
      !Number.isFinite(+date) || new Date(+date + 7 * 3600000).toISOString().slice(0, 19) !== options.demoAt.slice(0, 19))
    throw new Error("FIXTURE_DEMO_AT_REQUIRES_REAL_DATE_AND_PLUS_07_OFFSET");
  const minute = Number(options.demoAt.slice(11, 13)) * 60 + Number(options.demoAt.slice(14, 16));
  if (minute < 435 || minute > 1245) throw new Error("FIXTURE_DEMO_AT_MUST_BE_07_15_TO_20_45");
  const namespace = `fithub-scrum135:${options.runId}`;
  const id = (tag: string) => fixtureUuid(namespace, tag);
  const code = `D135-${options.runId}`;
  const number = (tag: string) => "9135" + BigInt("0x" + createHash("sha256").update(`${namespace}:${tag}`).digest("hex").slice(0,20)).toString();
  const start = new Date(`${vnDate(date).slice(0, 7)}-01T00:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() - 1);
  const end = new Date(+start); end.setUTCMonth(end.getUTCMonth() + 3);
  return {
    version: 1, ...options, namespace, code,
    codes: { invoice: `INV-${vnDate(date).replace(/-/g, "")}-${number("invoice")}` },
    ids: Object.fromEntries(["run", "admin", "member", "trainer", "package", "membership", "payment", "invoice", "completedSlot", "openSlot", "appointment", "equipmentReady", "equipmentBroken", "incident", "scannerSession", "scanner", "checkinTx", "checkin"].map(k => [k, id(k)])),
    accounts: Object.fromEntries(["admin", "member", "trainer"].map(k => [k, `demo135.${options.runId}.${k}@example.com`])),
    membership: { startsOn: start.toISOString().slice(0, 10), endsBefore: end.toISOString().slice(0, 10), durationMonths: 3, amountVnd: 200000, ptIncluded: 4, ptRemaining: 3 },
    completionSlot: { start: new Date(+date - 75 * MINUTE).toISOString(), end: new Date(+date - 15 * MINUTE).toISOString() },
    bookingSlot: { start: new Date(+date + 15 * MINUTE).toISOString(), end: new Date(+date + 75 * MINUTE).toISOString() },
    reportPeriod: { from: start.toISOString().slice(0, 10), to: vnDate(date) },
  };
}
export type DemoFixturePlan = ReturnType<typeof planDemoFixtures>;
type Db = Prisma.TransactionClient;

async function verifyConnectedDatabase(tx: Db, env: NodeJS.ProcessEnv) {
  const [row] = await tx.$queryRaw<{ name: string; address: string }[]>`SELECT current_database() AS name, host(inet_server_addr()) AS address`;
  if (row.name !== new URL(env.DATABASE_URL!).pathname.slice(1) || !["127.0.0.1", "::1"].includes(row.address))
    throw new Error("FIXTURE_CONNECTED_DATABASE_MISMATCH");
}

async function marker(tx: Db, p: DemoFixturePlan) {
  const row = await tx.auditLog.findUnique({ where: { id: p.ids.run } });
  if (row && (row.action !== "PREPARE_DEMO_FIXTURES" || row.reason !== JSON.stringify({ version: p.version, runId: p.runId, demoAt: p.demoAt })))
    throw new Error("FIXTURE_RUN_CONFIG_CONFLICT_USE_NEW_RUN_ID");
  return row;
}

async function snapshot(tx: Db, p: DemoFixturePlan, now: Date) {
  const [run, member, trainer, admin, membership, payment, appointment, openSlot, ready, broken, incident, invoice, checkin, commission] = await Promise.all([
    marker(tx, p),
    tx.user.findUnique({ where: { id: p.ids.member } }), tx.user.findUnique({ where: { id: p.ids.trainer } }), tx.user.findUnique({ where: { id: p.ids.admin } }),
    tx.membership.findUnique({ where: { id: p.ids.membership }, include: { payment: true, freezePeriods: true } }), tx.payment.findUnique({ where: { id: p.ids.payment } }),
    tx.appointment.findUnique({ where: { id: p.ids.appointment }, include: { slot: true } }), tx.workingSlot.findUnique({ where: { id: p.ids.openSlot } }),
    tx.equipment.findUnique({ where: { id: p.ids.equipmentReady } }), tx.equipment.findUnique({ where: { id: p.ids.equipmentBroken } }),
    tx.equipmentIncident.findUnique({ where: { id: p.ids.incident } }), tx.invoice.findUnique({ where: { id: p.ids.invoice } }),
    tx.checkInRecord.findUnique({ where: { id: p.ids.checkin } }), tx.commissionAccrual.findUnique({ where: { appointmentId: p.ids.appointment } }),
  ]);
  const checks: { name: string; pass: boolean }[] = [];
  const check = (name: string, pass: unknown) => checks.push({ name, pass: !!pass });
  const trainerProfile = await tx.trainerProfile.findUnique({ where: { userId: p.ids.trainer } });
  check("run exists", run);
  check("accounts active with correct roles", [[admin,"ADMIN"],[member,"MEMBER"],[trainer,"TRAINER"]].every(([u,r]) => typeof u === "object" && u?.status === "ACTIVE" && u.role === r));
  check("paid membership covers demo date", membership && eligibleMembership([membership], new Date(p.demoAt)).membership && payment?.benefitStatus === "GRANTED" && payment.amount.toString() === String(p.membership.amountVnd));
  check("gym access eligible now", membership && eligibleMembership([membership], now).membership);
  check("trainer working profile active", trainerProfile?.workStatus === "ACTIVE");
  check("remaining PT available", membership && membership.ptSessionsRemaining >= 2);
  check("future booking slot", openSlot?.status === "OPEN" && +openSlot.startTime > +now);
  check("completion appointment ready now", appointment?.status === "CONFIRMED" && appointment.ptSessionState === "HELD" && +appointment.slot.endTime <= +now && +appointment.slot.endTime - +appointment.slot.startTime >= 3600000);
  check("report invoice and checkin exist", invoice?.status === "ISSUED" && checkin);
  check("equipment ready for new incident", ready?.status === "OPERATIONAL");
  check("open incident and equipment consistent", incident?.status === "OPEN" && broken?.status === "OUT_OF_ORDER");
  return {
    runId: p.runId, demoAt: p.demoAt, checkedAt: now.toISOString(), timezone: "Asia/Ho_Chi_Minh",
    environment: "LOCAL_FIXTURE", fixtureData: true, accounts: p.accounts, ids: p.ids,
    profiles: { memberId: membership?.memberId ?? null, trainerId: trainerProfile?.id ?? null },
    codes: { ...p.codes, membership: `DK-${p.code}`, appointment: `LH-${p.code}`, equipmentReady: ready?.code ?? null, equipmentBroken: broken?.code ?? null },
    slots: { completion: appointment ? { start: appointment.slot.startTime.toISOString(), end: appointment.slot.endTime.toISOString(), status: appointment.slot.status } : null, booking: openSlot ? { start: openSlot.startTime.toISOString(), end: openSlot.endTime.toISOString(), status: openSlot.status } : null },
    readyNow: checks.every(c => c.pass), checks,
    state: { appointment: appointment?.status ?? null, ptRemaining: membership?.ptSessionsRemaining ?? null, incident: incident?.status ?? null, commissionVnd: commission?.amountVnd ?? null, collectedVnd: payment?.status === "CONFIRMED" ? payment.amount.toString() : "0" },
    reportPeriod: p.reportPeriod,
  };
}

export async function inspectDemoFixtures(db: PrismaClient, options: DemoFixtureOptions, env: NodeJS.ProcessEnv, now = new Date()) {
  assertLocalFixtureDatabase(env);
  const p = planDemoFixtures(options);
  return db.$transaction(async tx => { await verifyConnectedDatabase(tx, env); return snapshot(tx, p, now); }, { isolationLevel: "RepeatableRead", maxWait: 30000, timeout: 30000 });
}

export async function applyDemoFixtures(db: PrismaClient, options: DemoFixtureOptions, env: NodeJS.ProcessEnv, now = new Date()) {
  assertLocalFixtureDatabase(env);
  const p = planDemoFixtures(options);
  if (!env.SEED_PASSWORD || env.SEED_PASSWORD.length < 12) throw new Error("FIXTURE_SEED_PASSWORD_REQUIRED_12_CHARS");
  const passwordHash = await hashPassword(env.SEED_PASSWORD);
  return db.$transaction(async tx => {
    await verifyConnectedDatabase(tx, env);
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${p.namespace}, 0))`;
    if (await marker(tx, p)) return { created: false, ...await snapshot(tx, p, now) };
    if (+new Date(p.demoAt) <= +now || +new Date(p.demoAt) > +now + 21 * DAY) throw new Error("FIXTURE_NEW_RUN_REQUIRES_DEMO_WITHIN_NEXT_21_DAYS");
    const historicalAt = new Date(Math.min(+now - DAY, +new Date(p.completionSlot.start) - DAY));
    if (historicalAt < new Date(p.membership.startsOn)) throw new Error("FIXTURE_HISTORY_OUTSIDE_MEMBERSHIP");
    // These are dedicated per-run users, never upsert/reset somebody else's account.
    for (const role of ["ADMIN", "MEMBER", "TRAINER"] as const) {
      const key = role.toLowerCase();
      await tx.user.create({ data: { id: p.ids[key], email: p.accounts[key], displayName: `Demo ${p.runId} ${role}`, role, status: "ACTIVE", verifiedAt: historicalAt, createdAt: historicalAt, passwordHash } });
    }
    const member = await tx.memberProfile.create({ data: { userId: p.ids.member, memberCode: `HV-${p.code}`, createdAt: historicalAt } });
    // The existing database trigger creates a draft TrainerProfile with the user.
    const trainer = await tx.trainerProfile.update({ where: { userId: p.ids.trainer }, data: { trainerCode: `PT-${p.code}`, bio: "Huấn luyện viên riêng cho diễn tập demo Local.", specialties: ["Tăng cơ - Giảm mỡ"], experienceYears: 3, workStatus: "ACTIVE" } });
    const pkg = await tx.package.create({ data: { id: p.ids.package, code: `GOI-${p.code}`, name: `Gói Demo ${p.runId}`, durationMonths: p.membership.durationMonths, price: p.membership.amountVnd, ptSessionsIncluded: 4, grantsGymAccess: true, accessWindow: "REGULAR" } });
    await tx.membership.create({ data: { id: p.ids.membership, code: `DK-${p.code}`, requestId: randomUUID(), memberId: member.id, packageId: pkg.id, packageNameSnapshot: pkg.name, durationMonthsSnapshot: pkg.durationMonths, priceSnapshot: pkg.price, grantsGymAccessSnapshot: true, accessWindowSnapshot: "REGULAR", ptSessionsSnapshot: 4, ptSessionsRemaining: 3, status: "ACTIVE", startsOn: new Date(p.membership.startsOn), endsBefore: new Date(p.membership.endsBefore), createdAt: historicalAt } });
    await tx.payment.create({ data: { id: p.ids.payment, code: `GD-${p.code}`, membershipId: p.ids.membership, amount: pkg.price, method: "CASH", status: "CONFIRMED", confirmedById: p.ids.admin, confirmedAt: historicalAt, createdAt: historicalAt, idempotencyKey: randomUUID(), benefitStatus: "GRANTED", reconciliationStatus: "NONE" } });
    await tx.invoice.create({ data: { id: p.ids.invoice, code: p.codes.invoice, paymentId: p.ids.payment, status: "ISSUED", issuedAt: historicalAt, createdAt: historicalAt } });
    const workDate = new Date(vnDate(new Date(p.demoAt)));
    await tx.workingSlot.create({ data: { id: p.ids.completedSlot, trainerId: trainer.id, memberId: member.id, workDate, startTime: new Date(p.completionSlot.start), endTime: new Date(p.completionSlot.end), status: "BOOKED" } });
    await tx.workingSlot.create({ data: { id: p.ids.openSlot, trainerId: trainer.id, workDate, startTime: new Date(p.bookingSlot.start), endTime: new Date(p.bookingSlot.end), status: "OPEN" } });
    await tx.appointment.create({ data: { id: p.ids.appointment, code: `LH-${p.code}`, memberId: member.id, trainerId: trainer.id, membershipId: p.ids.membership, slotId: p.ids.completedSlot, status: "CONFIRMED", ptSessionState: "HELD", createdAt: historicalAt } });
    // Use the same category lock and bounded sequence convention as the CRUD API.
    // Hash-sized numeric codes would make its Number.parseInt/max+1 produce scientific notation.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(1004::bigint)`;
    const equipmentCodes = await tx.equipment.findMany({ where: { category: "FUNCTIONAL" }, select: { code: true } });
    let sequence = 0;
    for (const row of equipmentCodes) {
      if (!/^EQ-FUNCTIONAL-\d+$/.test(row.code)) continue;
      const value = Number(row.code.slice("EQ-FUNCTIONAL-".length));
      if (!Number.isSafeInteger(value) || value > 2147483645) throw new Error("FIXTURE_EQUIPMENT_SEQUENCE_UNSAFE");
      sequence = Math.max(sequence, value);
    }
    for (const [key, suffix, status] of [["equipmentReady","READY","OPERATIONAL"],["equipmentBroken","BROKEN","OUT_OF_ORDER"]] as const) {
      const equipmentCode = `EQ-FUNCTIONAL-${String(++sequence).padStart(3,"0")}`;
      await tx.equipment.create({ data: { id: p.ids[key], code: equipmentCode, name: `Máy demo ${p.runId} ${suffix}`, category: "FUNCTIONAL", zone: `Demo ${p.runId}`, status, qrCodePayload: `FITHUB:DEMO135:${p.runId}:${suffix}` } });
      await tx.equipmentHistory.create({ data: { equipmentId: p.ids[key], actorId: p.ids.admin, action: "DEMO_FIXTURE_CREATE", toStatus: status, note: "Local fixture only" } });
    }
    await tx.equipmentIncident.create({ data: { id: p.ids.incident, equipmentId: p.ids.equipmentBroken, reportedById: p.ids.member, incidentType: "NOISE", severity: "MEDIUM", description: `Máy demo ${p.runId} phát tiếng ồn bất thường.`, status: "OPEN", reportedAt: now } });
    // A historical fixture scanner is disabled and its random bearer is discarded.
    await tx.session.create({ data: { id: p.ids.scannerSession, userId: p.ids.admin, tokenHash: createHash("sha256").update(randomUUID()).digest("hex"), requestId: randomUUID(), deviceId: randomUUID(), platform: "WEB", createdAt: historicalAt, expiresAt: new Date(+historicalAt + 60000), revokedAt: now } });
    await tx.checkInScanner.create({ data: { id: p.ids.scanner, adminId: p.ids.admin, sessionId: p.ids.scannerSession, deviceId: randomUUID(), label: `Lịch sử demo ${p.runId}`, enabled: false, createdAt: historicalAt } });
    await tx.checkInTransaction.create({ data: { id: p.ids.checkinTx, scannerId: p.ids.scanner, payloadHash: createHash("sha256").update(p.namespace).digest("hex"), result: { status: "APPROVED", source: "LOCAL_DEMO_FIXTURE" }, createdAt: new Date(+historicalAt + 3600000) } });
    await tx.checkInRecord.create({ data: { id: p.ids.checkin, transactionId: p.ids.checkinTx, memberId: member.id, membershipId: p.ids.membership, checkedInAt: new Date(+historicalAt + 3600000) } });
    await tx.auditLog.create({ data: { id: p.ids.run, actorId: p.ids.admin, action: "PREPARE_DEMO_FIXTURES", entityType: "DemoFixtureRun", entityId: p.ids.run, changedFields: ["runId", "demoAt"], reason: JSON.stringify({ version: p.version, runId: p.runId, demoAt: p.demoAt }), createdAt: now } });
    return { created: true, ...await snapshot(tx, p, now) };
  }, { maxWait: 30000, timeout: 30000 });
}
