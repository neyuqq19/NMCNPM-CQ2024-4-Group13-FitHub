/**
 * PA5 demo data refresh for the Mobile + AI branch (UC03, UC09, UC12, UC14, UC18, UC19).
 *
 *   npm run db:seed:demo -w @fithub/api -- --yes
 *
 * Safe to run again and again. It only touches the demo member (HV001, minhanh@example.com)
 * and appointments whose code starts with "LHDEMO". Dates are re-based on "now", so run it
 * shortly before every rehearsal and before the live demo (the recovery heatmap depends on
 * how many hours ago the last hard set was).
 *
 * Options
 *   --yes                 required: confirms the target database printed at the start
 *   --keep-workouts       do not wipe HV001's workout history (demo workouts are then skipped)
 *   --keep-media          do not remove exercise media that points to the unreachable cdn.fithub.local
 *   --with-swap-session   also create an IN_PROGRESS session for the UC19 "đổi bài" demo
 *   --trainer=PT002       PT that owns the demo appointments (default PT001, trainer@fithub.vn)
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { Prisma, PrismaClient, WorkoutSetType } from "@prisma/client";
import { calculateEpley1RM } from "@fithub/contracts";

const db = new PrismaClient();
const args = new Set(process.argv.slice(2));
const option = (name: string) =>
  process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

const MEMBER_CODE = "HV001";
const TRAINER_CODE = option("trainer") ?? "PT001";
const MEMBERSHIP_CODE = "DK-DEMO-HV001";
const PAYMENT_CODE = "GD-DEMO-HV001";
const INVOICE_CODE = "INV-DEMO-HV001";
const APPT_PREFIX = "LHDEMO";
const HOUR = 3_600_000;
const MIN = 60_000;

const uuidFor = (tag: string) => {
  const h = createHash("sha256").update(`fithub-demo-pa5:${tag}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const gymDate = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
const asDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const gymTime = (d: Date) =>
  new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(d);
const hhmm = (d: Date) =>
  new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
const floorTo15 = (d: Date) => new Date(Math.floor(d.getTime() / (15 * MIN)) * 15 * MIN);

function describeTarget() {
  try {
    const u = new URL(process.env.DATABASE_URL ?? "");
    return `${u.hostname}:${u.port || "5432"}${u.pathname}`;
  } catch {
    return "(DATABASE_URL không hợp lệ hoặc chưa đặt)";
  }
}

// ---------------------------------------------------------------- workouts
type SetDef = [type: WorkoutSetType, reps: number, kg: number];
interface DemoSession {
  hoursAgo: number;
  title: string;
  durationMinutes: number;
  exercises: { code: string; sets: SetDef[] }[];
}

// Chest (RED <48h) / back + hamstrings (YELLOW 48-72h) / legs (GREEN >=72h) at demo time.
// Bench Press: baseline then three PRs. Back Squat and Deadlift also climb.
const DEMO_SESSIONS: DemoSession[] = [
  { hoursAgo: 312, title: "Push Day - Ngực & Tay sau", durationMinutes: 60,
    exercises: [{ code: "EX-BENCH-BARBELL", sets: [["W", 10, 40], ["R", 5, 70], ["R", 5, 70]] },
                { code: "EX-DUMBBELL-PRESS", sets: [["R", 10, 20], ["R", 10, 20]] }] },
  { hoursAgo: 258, title: "Leg Day - Đùi & Mông", durationMinutes: 65,
    exercises: [{ code: "EX-SQUAT-BARBELL", sets: [["W", 8, 50], ["R", 5, 90], ["R", 5, 90]] }] },
  { hoursAgo: 230, title: "Pull Day - Lưng & Đùi sau", durationMinutes: 55,
    exercises: [{ code: "EX-DEADLIFT-BARBELL", sets: [["W", 8, 60], ["R", 5, 110], ["R", 5, 110]] },
                { code: "EX-LAT-PULLDOWN", sets: [["R", 10, 40], ["R", 10, 40]] }] },
  { hoursAgo: 192, title: "Push Day - Ngực & Vai", durationMinutes: 60,
    exercises: [{ code: "EX-BENCH-BARBELL", sets: [["W", 10, 40], ["R", 5, 75], ["R", 5, 75]] },
                { code: "EX-OHP-BARBELL", sets: [["R", 8, 35], ["R", 8, 35]] }] },
  { hoursAgo: 150, title: "Leg Day - Đùi & Mông", durationMinutes: 65,
    exercises: [{ code: "EX-SQUAT-BARBELL", sets: [["W", 8, 50], ["R", 5, 97.5], ["R", 5, 97.5]] }] },
  { hoursAgo: 110, title: "Push Day - Ngực & Tay sau", durationMinutes: 60,
    exercises: [{ code: "EX-BENCH-BARBELL", sets: [["W", 10, 40], ["R", 5, 80], ["R", 4, 80]] },
                { code: "EX-DUMBBELL-PRESS", sets: [["R", 10, 22], ["R", 10, 22]] }] },
  { hoursAgo: 82, title: "Leg Day - Đùi & Mông", durationMinutes: 70,
    exercises: [{ code: "EX-SQUAT-BARBELL", sets: [["W", 8, 60], ["R", 5, 102.5], ["R", 5, 102.5]] }] },
  { hoursAgo: 60, title: "Pull Day - Lưng & Đùi sau", durationMinutes: 55,
    exercises: [{ code: "EX-DEADLIFT-BARBELL", sets: [["W", 8, 70], ["R", 5, 120], ["R", 5, 120]] },
                { code: "EX-LAT-PULLDOWN", sets: [["R", 10, 45], ["R", 10, 45]] }] },
  { hoursAgo: 20, title: "Push Day - Ngực & Tay sau", durationMinutes: 60,
    exercises: [{ code: "EX-BENCH-BARBELL", sets: [["W", 10, 40], ["R", 5, 82.5], ["R", 5, 82.5]] },
                { code: "EX-DUMBBELL-PRESS", sets: [["R", 10, 24], ["R", 10, 24]] }] },
];

async function wipeMemberWorkouts(tx: Prisma.TransactionClient, memberId: string) {
  // AI suggestions/logs hold plain session ids (no FK) and become meaningless without them.
  await tx.exerciseReplacementLog.deleteMany({ where: { memberId } });
  await tx.exerciseSwapSuggestion.deleteMany({ where: { memberId } });
  await tx.personalRecord.deleteMany({ where: { memberId } });
  const gone = await tx.workoutSession.deleteMany({ where: { memberId } }); // sets/exercises cascade
  return gone.count;
}

async function seedWorkouts(tx: Prisma.TransactionClient, memberId: string, now: Date) {
  const codes = [...new Set(DEMO_SESSIONS.flatMap((s) => s.exercises.map((e) => e.code)))];
  const catalog = await tx.exercise.findMany({ where: { code: { in: codes }, status: "ACTIVE" } });
  const byCode = new Map(catalog.map((e) => [e.code, e]));
  const missing = codes.filter((c) => !byCode.has(c));
  if (missing.length)
    throw new Error(`Thiếu bài tập trong thư viện UC12: ${missing.join(", ")}. Chạy "npm run db:seed" trước.`);

  // PR logic mirrors the app: first valid 1RM is the baseline, only a strictly higher value is a PR.
  const best = new Map<string, { value: number; setId: string; reps: number; kg: number; on: string; beaten: boolean }>();
  const ordered = [...DEMO_SESSIONS].sort((a, b) => b.hoursAgo - a.hoursAgo);
  for (const def of ordered) {
    const performedAt = new Date(now.getTime() - def.hoursAgo * HOUR);
    const session = await tx.workoutSession.create({
      data: {
        memberId,
        title: def.title,
        performedOn: asDate(gymDate(performedAt)),
        performedAt,
        status: "COMPLETED",
        durationMinutes: def.durationMinutes,
        notes: "[DEMO-PA5]",
        totalVolume: def.exercises
          .flatMap((e) => e.sets)
          .reduce((n, [, reps, kg]) => n + reps * kg, 0),
      },
    });
    for (const [orderIndex, ex] of def.exercises.entries()) {
      const cat = byCode.get(ex.code)!;
      const created = await tx.workoutExercise.create({
        data: {
          sessionId: session.id,
          exerciseId: cat.id,
          exerciseName: cat.name,
          exerciseKey: cat.name.trim().replace(/\s+/g, " ").toLowerCase(),
          orderIndex,
          isCompleted: true,
        },
      });
      const sets = [];
      for (const [i, [setType, reps, weightKg]] of ex.sets.entries())
        sets.push(
          await tx.workoutSet.create({
            data: {
              exerciseId: created.id,
              setNumber: i + 1,
              setType,
              reps,
              weightKg,
              estimated1RM: calculateEpley1RM(setType, weightKg, reps),
            },
          }),
        );
      const top = sets
        .filter((s) => s.estimated1RM !== null)
        .sort((a, b) => Number(b.estimated1RM) - Number(a.estimated1RM))[0];
      if (!top) continue;
      const value = Number(top.estimated1RM);
      const prev = best.get(cat.id);
      if (!prev) {
        best.set(cat.id, { value, setId: top.id, reps: top.reps, kg: Number(top.weightKg), on: gymDate(performedAt), beaten: false });
      } else if (value > prev.value) {
        await tx.workoutSet.update({ where: { id: top.id }, data: { isPR: true } });
        best.set(cat.id, { value, setId: top.id, reps: top.reps, kg: Number(top.weightKg), on: gymDate(performedAt), beaten: true });
      }
    }
  }
  for (const [exerciseId, rec] of best) {
    const cat = catalog.find((c) => c.id === exerciseId)!;
    await tx.personalRecord.create({
      data: {
        memberId,
        exerciseId,
        exerciseName: cat.name,
        exerciseKey: cat.name.trim().replace(/\s+/g, " ").toLowerCase(),
        oneRepMax: rec.value,
        weightKg: rec.kg,
        reps: rec.reps,
        achievedOn: asDate(rec.on),
        setId: rec.setId,
        // Still the baseline only if it has never been beaten.
        isBaseline: !rec.beaten,
      },
    });
  }
  return { sessions: DEMO_SESSIONS.length, records: best.size };
}

async function seedSwapSession(tx: Prisma.TransactionClient, memberId: string, now: Date) {
  const codes = ["EX-BENCH-BARBELL", "EX-DUMBBELL-PRESS"];
  const cat = await tx.exercise.findMany({ where: { code: { in: codes } } });
  const bench = cat.find((c) => c.code === codes[0]);
  const press = cat.find((c) => c.code === codes[1]);
  if (!bench || !press) return false;
  const key = (n: string) => n.trim().replace(/\s+/g, " ").toLowerCase();
  await tx.workoutSession.create({
    data: {
      memberId,
      title: "[Demo] Buổi tập đang diễn ra",
      performedOn: asDate(gymDate(now)),
      performedAt: null,
      status: "IN_PROGRESS",
      notes: "[DEMO-PA5]",
      totalVolume: 60 * 8 + 20 * 10,
      exercises: {
        create: [
          { exerciseId: bench.id, exerciseName: bench.name, exerciseKey: key(bench.name), orderIndex: 0, isCompleted: true,
            sets: { create: [{ setNumber: 1, setType: "R", reps: 8, weightKg: 60, estimated1RM: calculateEpley1RM("R", 60, 8) }] } },
          { exerciseId: press.id, exerciseName: press.name, exerciseKey: key(press.name), orderIndex: 1, isCompleted: false,
            sets: { create: [{ setNumber: 1, setType: "R", reps: 10, weightKg: 20, estimated1RM: calculateEpley1RM("R", 20, 10) }] } },
        ],
      },
    },
  });
  return true;
}

// ---------------------------------------------------------------- PT appointments
async function freeSlotStart(
  tx: Prisma.TransactionClient,
  trainerId: string,
  wanted: Date,
  direction: 1 | -1,
) {
  // WorkingSlot has a 60-minute length and an exclusion constraint with a 15-minute buffer.
  let start = wanted;
  for (let i = 0; i < 24; i++) {
    const end = new Date(start.getTime() + 60 * MIN);
    const clash = await tx.workingSlot.findFirst({
      where: {
        trainerId,
        startTime: { lt: new Date(end.getTime() + 15 * MIN) },
        endTime: { gt: new Date(start.getTime() - 15 * MIN) },
      },
      select: { id: true },
    });
    if (!clash) return start;
    start = new Date(start.getTime() + direction * 75 * MIN);
  }
  throw new Error("Không tìm được ca trống cho PT demo; kiểm tra lịch của PT.");
}

async function resetDemoAppointments(tx: Prisma.TransactionClient) {
  const old = await tx.appointment.findMany({
    where: { code: { startsWith: APPT_PREFIX } },
    select: { id: true, slotId: true },
  });
  if (!old.length) return 0;
  const ids = old.map((a) => a.id);
  await tx.completionChallenge.deleteMany({ where: { appointmentId: { in: ids } } });
  await tx.commissionAccrual.deleteMany({ where: { appointmentId: { in: ids } } });
  // Reminders keep their notifications; just stop them from firing.
  await tx.reminder.updateMany({
    where: { sourceType: "APPOINTMENT", sourceId: { in: ids }, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  await tx.appointment.deleteMany({ where: { id: { in: ids } } });
  await tx.workingSlot.deleteMany({ where: { id: { in: old.map((a) => a.slotId) }, appointments: { none: {} } } });
  return old.length;
}

async function seedAppointments(
  tx: Prisma.TransactionClient,
  memberId: string,
  membershipId: string,
  now: Date,
) {
  const trainer = await tx.trainerProfile.findUnique({ where: { trainerCode: TRAINER_CODE } });
  if (!trainer) throw new Error(`Không thấy PT ${TRAINER_CODE}. Chạy "npm run db:seed" trước.`);

  // UC09: the PT can only issue a completion code AFTER the 60-minute slot has ended.
  // End the slot 20-35 minutes ago so it is eligible right now and for the next hours.
  const endedStart = await freeSlotStart(tx, trainer.id, floorTo15(new Date(now.getTime() - 80 * MIN)), -1);
  const tomorrow = new Date(now.getTime() + 24 * HOUR);
  const futureStart = await freeSlotStart(
    tx,
    trainer.id,
    new Date(`${gymDate(tomorrow)}T18:00:00+07:00`),
    1,
  );
  const plans = [
    { code: `${APPT_PREFIX}01`, start: endedStart },
    { code: `${APPT_PREFIX}02`, start: futureStart },
  ];
  const created: { code: string; start: Date; end: Date }[] = [];
  for (const p of plans) {
    const end = new Date(p.start.getTime() + 60 * MIN);
    const slot = await tx.workingSlot.create({
      data: {
        trainerId: trainer.id,
        workDate: asDate(gymDate(p.start)),
        startTime: p.start,
        endTime: end,
        status: "BOOKED",
        memberId,
      },
    });
    await tx.appointment.create({
      data: { code: p.code, memberId, trainerId: trainer.id, slotId: slot.id, membershipId },
    });
    created.push({ code: p.code, start: p.start, end });
  }
  return created;
}

// ---------------------------------------------------------------- main
async function main() {
  if (!args.has("--yes")) {
    console.error(
      `\nDRY GUARD: script sẽ làm mới dữ liệu demo của ${MEMBER_CODE} trên:\n  ${describeTarget()}\n` +
        `Chạy lại với --yes để xác nhận.\n`,
    );
    process.exit(2);
  }
  console.log(`\nDatabase: ${describeTarget()}`);
  const now = new Date();

  const admin = await db.user.findUnique({ where: { email: "admin@fithub.vn" } });
  const member = await db.memberProfile.findUnique({
    where: { memberCode: MEMBER_CODE },
    include: { user: true },
  });
  if (!admin || !member) throw new Error(`Chưa có ${MEMBER_CODE} hoặc admin. Chạy "npm run db:seed" trước.`);
  if (member.user.status !== "ACTIVE") throw new Error(`${MEMBER_CODE} không ở trạng thái ACTIVE.`);

  const result = await db.$transaction(
    async (tx) => {
      // 1) Body metrics: BMI/BMR/TDEE need height, weight, activity, gender and date of birth.
      await tx.memberProfile.update({
        where: { id: member.id },
        data: {
          gender: "FEMALE",
          heightCm: 165,
          weightKg: 58,
          activityLevel: "MODERATE",
          bodyMetricsMeasuredAt: now,
          dateOfBirth: member.dateOfBirth ?? asDate("2000-03-19"),
          version: { increment: 1 },
        },
      });

      // 2) Active, paid membership with PT sessions: Home, QR check-in (UC03) and PT booking.
      let membership = await tx.membership.findUnique({ where: { code: MEMBERSHIP_CODE } });
      if (!membership) {
        const pack = await tx.package.findUniqueOrThrow({ where: { code: "GYM12" } });
        const startsOn = asDate(gymDate(new Date(now.getTime() - 20 * 24 * HOUR)));
        const endsBefore = new Date(startsOn);
        endsBefore.setUTCMonth(endsBefore.getUTCMonth() + pack.durationMonths);
        membership = await tx.membership.create({
          data: {
            code: MEMBERSHIP_CODE,
            requestId: uuidFor("membership"),
            memberId: member.id,
            packageId: pack.id,
            packageNameSnapshot: pack.name,
            durationMonthsSnapshot: pack.durationMonths,
            priceSnapshot: pack.price,
            grantsGymAccessSnapshot: pack.grantsGymAccess,
            ptSessionsSnapshot: pack.ptSessionsIncluded,
            ptSessionsRemaining: pack.ptSessionsIncluded,
            startsOn,
            endsBefore,
            status: "ACTIVE",
          },
        });
        const confirmedAt = new Date(startsOn.getTime() + 2 * HOUR);
        const payment = await tx.payment.create({
          data: {
            code: PAYMENT_CODE,
            membershipId: membership.id,
            amount: pack.price,
            idempotencyKey: uuidFor("payment"),
            status: "CONFIRMED",
            confirmedById: admin.id,
            confirmedAt,
          },
        });
        await tx.invoice.create({
          data: {
            code: INVOICE_CODE,
            paymentId: payment.id,
            status: "ISSUED",
            issuedAt: confirmedAt,
          },
        });
      } else if (membership.status !== "ACTIVE") {
        throw new Error(`${MEMBERSHIP_CODE} đang ở trạng thái ${membership.status}; xử lý thủ công trước khi demo.`);
      } else {
        const payment = await tx.payment.findUnique({
          where: { membershipId: membership.id },
          include: { invoice: true },
        });
        if (payment && !payment.invoice) {
          await tx.invoice.create({
            data: {
              code: INVOICE_CODE,
              paymentId: payment.id,
              status: "ISSUED",
              issuedAt: payment.confirmedAt ?? now,
            },
          });
        }
      }

      // 3) UC09 + PT list: one ended appointment (eligible for completion) and one upcoming.
      const removed = await resetDemoAppointments(tx);
      const appointments = await seedAppointments(tx, member.id, membership.id, now);
      const held = await tx.appointment.count({
        where: { membershipId: membership.id, ptSessionState: { in: ["HELD", "CONSUMED"] } },
      });
      await tx.membership.update({
        where: { id: membership.id },
        data: { ptSessionsRemaining: Math.max(0, membership.ptSessionsSnapshot - held) },
      });

      // 4) UC12/UC14 workouts and PR history.
      let workouts: { sessions: number; records: number; wiped: number } | null = null;
      if (!args.has("--keep-workouts")) {
        const wiped = await wipeMemberWorkouts(tx, member.id);
        const seeded = await seedWorkouts(tx, member.id, now);
        workouts = { ...seeded, wiped };
        if (args.has("--with-swap-session")) await seedSwapSession(tx, member.id, now);
      }

      // 5) UC18/UC19: start from "no plan, no chat history".
      await tx.trainingPlan.deleteMany({ where: { memberId: member.id } });
      await tx.trainingPlanDraft.deleteMany({ where: { memberId: member.id } });
      await tx.aiConversation.deleteMany({ where: { memberId: member.id } });
      await tx.exerciseSwapSuggestion.deleteMany({ where: { memberId: member.id } });

      return { removed, appointments, workouts, membership };
    },
    { timeout: 60_000, maxWait: 20_000 },
  );

  // 6) Catalog hygiene: cdn.fithub.local does not resolve, so its images/videos would be broken.
  let media = "giữ nguyên (--keep-media)";
  if (!args.has("--keep-media")) {
    const gone = await db.exerciseMedia.deleteMany({ where: { url: { contains: "cdn.fithub.local" } } });
    media = `đã gỡ ${gone.count} liên kết media không truy cập được`;
  }

  const remaining = await db.membership.findUniqueOrThrow({ where: { code: MEMBERSHIP_CODE } });
  console.log(`
=== DỮ LIỆU DEMO ĐÃ SẴN SÀNG (${gymTime(now)} giờ Việt Nam) ===
Tài khoản hội viên : minhanh@example.com (${MEMBER_CODE})
Gói tập            : ${MEMBERSHIP_CODE} (${remaining.packageNameSnapshot}), còn ${remaining.ptSessionsRemaining}/${remaining.ptSessionsSnapshot} buổi PT
Thể trạng          : 165 cm, 58 kg, MODERATE, nữ, sinh 19/03/2000 -> có BMI/BMR/TDEE
Lịch PT demo       : ${result.appointments
    .map((a) => `${a.code} ${gymTime(a.start)}-${hhmm(a.end)}`)
    .join(" | ")}
  -> ${APPT_PREFIX}01 đã kết thúc: PT ${TRAINER_CODE} (Web) tạo QR, hội viên (Mobile) nhập mã 5 ký tự / quét QR
${result.workouts ? `Nhật ký tập        : ${result.workouts.sessions} buổi (đã xóa ${result.workouts.wiped} buổi cũ), ${result.workouts.records} bản ghi PR
Heatmap dự kiến    : ngực RED (tập 20 giờ trước), lưng YELLOW (60 giờ), chân GREEN (82 giờ); smoke test sẽ xác nhận
                     -> giữ đúng nếu trình chiếu trong khoảng 10 giờ sau lần chạy này` : "Nhật ký tập        : giữ nguyên (--keep-workouts)"}
AI                 : đã xóa kế hoạch/bản nháp/hội thoại cũ của ${MEMBER_CODE}
Media thư viện     : ${media}
Lịch demo cũ đã dọn: ${result.removed}

Việc còn lại BẮT BUỘC: KHỞI ĐỘNG LẠI backend để xóa bộ đếm giới hạn tần suất AI trong bộ nhớ.
Kiểm tra nhanh      : npm run demo:smoke:mobile
`);
}

main()
  .catch((error) => {
    console.error("\nLỖI:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
