import { Inject, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { CommissionPageDto, CurrentUser } from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { invalid, pageQuery, requireRole, uuid } from "./pa5.common";

function day(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value ||
      value < "2000-01-01" || value > "2100-12-31") throw invalid("Invalid calendar date (2000–2100).");
  return value;
}

@Injectable()
export class CommissionsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async list(user: CurrentUser, q: Record<string, unknown>, mine: boolean): Promise<CommissionPageDto> {
    requireRole(user, mine ? ["TRAINER"] : ["ADMIN"]);
    const { page, pageSize } = pageQuery(q);
    let trainerId: string | undefined;
    if (mine) {
      if (q.trainerId !== undefined) throw invalid("Trainer identity comes from the session.");
      const trainer = await this.db.trainerProfile.findUnique({ where: { userId: user.id } });
      if (!trainer) throw invalid("Trainer profile is missing.");
      trainerId = trainer.id;
    } else if (q.trainerId !== undefined) trainerId = uuid(q.trainerId);

    let from: string, to: string;
    if (q.month !== undefined) {
      if (q.from !== undefined || q.to !== undefined || typeof q.month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(q.month))
        throw invalid("Use month=YYYY-MM or from/to, not both.");
      from = day(`${q.month}-01`);
      const date = new Date(`${from}T00:00:00Z`);
      to = day(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).toISOString().slice(0, 10));
    } else if (q.from !== undefined || q.to !== undefined) {
      from = day(q.from); to = day(q.to);
    } else {
      from = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7) + "-01";
      const date = new Date(from);
      to = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    }
    if (from > to || Date.parse(to) - Date.parse(from) >= 366 * 86400000) throw invalid("Range must contain at most 366 days.");
    // Filter accrual creation time using inclusive Vietnam dates and a half-open UTC range.
    const start = new Date(`${from}T00:00:00+07:00`);
    const end = new Date(+new Date(`${to}T00:00:00+07:00`) + 86400000);
    const where: Prisma.CommissionAccrualWhereInput = { trainerId, createdAt: { gte: start, lt: end } };
    return this.db.$transaction(async tx => {
      const [rows, total, sums] = await Promise.all([
        tx.commissionAccrual.findMany({ where, skip: (page - 1) * pageSize, take: pageSize,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          include: { trainer: { select: { trainerCode: true, user: { select: { displayName: true } } } },
            appointment: { select: { completedAt: true, slot: { select: { startTime: true, endTime: true } } } } } }),
        tx.commissionAccrual.count({ where }),
        tx.$queryRaw<{ amount: string }[]>`SELECT COALESCE(SUM("amountVnd"), 0)::text AS amount FROM "CommissionAccrual"
          WHERE "createdAt" >= ${start} AND "createdAt" < ${end}
          ${trainerId ? Prisma.sql`AND "trainerId" = ${trainerId}::uuid` : Prisma.empty}`,
      ]);
      return { page, pageSize, total, totalVnd: sums[0].amount, period: { from, to, timeZone: "Asia/Ho_Chi_Minh" },
        items: rows.map(r => ({ id: r.id, appointmentId: r.appointmentId, trainerId: r.trainerId,
          trainerCode: r.trainer.trainerCode, trainerName: r.trainer.user.displayName, amountVnd: r.amountVnd,
          status: r.status, createdAt: r.createdAt.toISOString(), completedAt: r.appointment.completedAt?.toISOString() ?? null,
          startsAt: r.appointment.slot.startTime.toISOString(), endsAt: r.appointment.slot.endTime.toISOString() })) };
    }, { isolationLevel: "RepeatableRead" });
  }
}
