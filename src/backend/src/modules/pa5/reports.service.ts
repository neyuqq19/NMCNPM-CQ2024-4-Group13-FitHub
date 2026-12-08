import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type {
  CurrentUser,
  OperationsReportDto,
  ReportMetric,
} from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { invalid, requireRole } from "./pa5.common";

const DAY = 86400_000;
function dateOnly(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value ||
    value < "2000-01-01" ||
    value > "2100-12-31"
  )
    throw invalid("Ngày phải có thật, dạng YYYY-MM-DD, trong 2000–2100.");
  return value;
}
const current = <T>(value: T): ReportMetric<T> => ({
  value,
  dataStatus: "CURRENT",
  reason: null,
});
const unavailable = <T>(reason: string): ReportMetric<T> => ({
  value: null,
  dataStatus: "INSUFFICIENT_HISTORY",
  reason,
});
type CountRow = { bucket: string; count: bigint };
type MoneyRow = { bucket: string; amount: Prisma.Decimal };

@Injectable()
export class ReportsService {
  now = () => new Date();
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async operations(
    user: CurrentUser,
    q: Record<string, unknown>,
  ): Promise<OperationsReportDto> {
    requireRole(user, ["ADMIN"], "REPORT_FORBIDDEN");
    if (!user.capabilities?.includes("REPORTS_VIEW"))
      throw new ForbiddenException({ code: "REPORT_FORBIDDEN", message: "Missing REPORTS_VIEW capability." });
    const from = dateOnly(q.from),
      to = dateOnly(q.to);
    const bucket = q.bucket === undefined ? "DAY" : q.bucket;
    if (
      !["DAY", "MONTH", "YEAR"].includes(String(bucket)) ||
      typeof bucket !== "string" ||
      from > to ||
      (Date.parse(to) - Date.parse(from)) / DAY >= 366
    )
      throw invalid(
        "Khoảng tối đa 366 ngày, from <= to; bucket DAY/MONTH/YEAR.",
      );
    const start = new Date(`${from}T00:00:00+07:00`),
      end = new Date(+new Date(`${to}T00:00:00+07:00`) + DAY);
    const format =
      bucket === "DAY" ? "YYYY-MM-DD" : bucket === "MONTH" ? "YYYY-MM" : "YYYY";
    return this.db.$transaction(
      async (tx) => {
        const [collected, members, firstPurchases, checkIns, hours] =
          await Promise.all([
            tx.$queryRaw<
              MoneyRow[]
            >`SELECT to_char("confirmedAt" AT TIME ZONE 'Asia/Ho_Chi_Minh', ${format}) AS bucket, SUM(amount) AS amount FROM "Payment" WHERE status = 'CONFIRMED' AND code NOT LIKE 'GD-TESTQR-%' AND "confirmedAt" >= ${start} AND "confirmedAt" < ${end} GROUP BY bucket`,
            // Defined as new MemberProfile creation, irrespective of current verification/account status.
            tx.$queryRaw<
              CountRow[]
            >`SELECT to_char("createdAt" AT TIME ZONE 'Asia/Ho_Chi_Minh', ${format}) AS bucket, count(*) AS count FROM "MemberProfile" WHERE "createdAt" >= ${start} AND "createdAt" < ${end} GROUP BY bucket`,
            tx.$queryRaw<
              CountRow[]
            >`WITH candidate_members AS (
                SELECT DISTINCT m."memberId"
                FROM "Payment" p
                JOIN "Membership" m ON m.id = p."membershipId"
                WHERE p.status = 'CONFIRMED'
                  AND p.code NOT LIKE 'GD-TESTQR-%'
                  AND p."confirmedAt" >= ${start}
                  AND p."confirmedAt" < ${end}
              ),
              firsts AS (
                SELECT m."memberId", MIN(p."confirmedAt") AS first_at
                FROM candidate_members cm
                JOIN "Membership" m ON m."memberId" = cm."memberId"
                JOIN "Payment" p ON p."membershipId" = m.id
                WHERE p.status = 'CONFIRMED'
                  AND p.code NOT LIKE 'GD-TESTQR-%'
                GROUP BY m."memberId"
              )
              SELECT to_char(first_at AT TIME ZONE 'Asia/Ho_Chi_Minh', ${format}) AS bucket, count(*) AS count
              FROM firsts
              WHERE first_at >= ${start} AND first_at < ${end}
              GROUP BY bucket`,
            tx.$queryRaw<
              CountRow[]
            >`SELECT to_char("checkedInAt" AT TIME ZONE 'Asia/Ho_Chi_Minh', ${format}) AS bucket, count(*) AS count FROM "CheckInRecord" WHERE "checkedInAt" >= ${start} AND "checkedInAt" < ${end} GROUP BY bucket`,
            tx.$queryRaw<
              { hour: number; count: bigint }[]
            >`SELECT EXTRACT(HOUR FROM "checkedInAt" AT TIME ZONE 'Asia/Ho_Chi_Minh')::integer AS hour, count(*) AS count FROM "CheckInRecord" WHERE "checkedInAt" >= ${start} AND "checkedInAt" < ${end} GROUP BY hour`,
          ]);
        const money = new Map(
          collected.map((r) => [r.bucket, new Prisma.Decimal(r.amount)]),
        );
        const counts = (rows: CountRow[], b: string) =>
          Number(rows.find((r) => r.bucket === b)?.count ?? 0n);
        const buckets = new Set<string>();
        for (let d = Date.parse(from); d <= Date.parse(to); d += DAY)
          buckets.add(
            new Date(d)
              .toISOString()
              .slice(0, bucket === "DAY" ? 10 : bucket === "MONTH" ? 7 : 4),
          );
        const asOf = this.now();
        return {
          period: {
            from,
            to,
            bucket: bucket as "DAY" | "MONTH" | "YEAR",
            timeZone: "Asia/Ho_Chi_Minh",
          },
          asOf: asOf.toISOString(),
          provisional: +end > +asOf,
          metrics: {
            collectedVnd: current(
              collected
                .reduce((sum, r) => sum.plus(r.amount), new Prisma.Decimal(0))
                .toFixed(0),
            ),
            refundedVnd: unavailable("NO_REFUND_LEDGER"),
            netCollectedVnd: unavailable("NO_REFUND_LEDGER"),
            newMembers: current(
              members.reduce((s, r) => s + Number(r.count), 0),
            ),
            firstTimePurchasers: current(
              firstPurchases.reduce((s, r) => s + Number(r.count), 0),
            ),
            checkIns: current(
              checkIns.reduce((s, r) => s + Number(r.count), 0),
            ),
            ptUtilization: unavailable("NO_SLOT_STATUS_HISTORY"),
            churn: unavailable("NO_MEMBERSHIP_STATUS_HISTORY"),
            retention: unavailable("NO_MEMBERSHIP_STATUS_HISTORY"),
          },
          series: [...buckets].map((b) => ({
            bucket: b,
            collectedVnd: (money.get(b) ?? new Prisma.Decimal(0)).toFixed(0),
            newMembers: counts(members, b),
            firstTimePurchasers: counts(firstPurchases, b),
            checkIns: counts(checkIns, b),
          })),
          checkInsByHour: Array.from({ length: 24 }, (_, hour) => ({
            hour,
            count: Number(hours.find((r) => r.hour === hour)?.count ?? 0n),
          })),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
