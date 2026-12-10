import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
} from "@nestjs/common";
import type {
  ActivityLevel,
  BodyMetricsDto,
  MuscleGroupCode,
  ProgressExerciseSeriesDto,
  ProgressSummaryResponseDto,
  WorkoutSetType,
} from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { AuthService } from "../auth/auth.service";
import { mutation } from "../pa5/pa5.common";
import { todayInGym } from "../workouts/workouts.validation";
import {
  buildExerciseProgressPoints,
  computeBodyMetrics,
  computeRecoveryHeatmap,
  type ProgressSessionInput,
} from "./progress.rules";
import { parseBodyMetricsInput } from "./progress.validation";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class ProgressService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  now() {
    return new Date();
  }

  private async requireMemberProfile(header?: string) {
    const user = await this.auth.validateSession(header);
    if (user.role !== "MEMBER") {
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên mới có thể xem tiến độ và phục hồi cá nhân.",
      });
    }
    const profile = await this.db.memberProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        dateOfBirth: true,
        gender: true,
        heightCm: true,
        weightKg: true,
        activityLevel: true,
        bodyMetricsMeasuredAt: true,
      },
    });
    if (!profile) {
      throw new ForbiddenException({
        code: "MEMBER_PROFILE_NOT_FOUND",
        message: "Tài khoản chưa có hồ sơ hội viên.",
      });
    }
    return { user, profile };
  }

  private buildMemberBodyMetrics(
    profile: {
      dateOfBirth: Date | null;
      gender: "MALE" | "FEMALE" | "OTHER" | null;
      heightCm: { toString(): string } | number | null;
      weightKg: { toString(): string } | number | null;
      activityLevel: string | null;
      bodyMetricsMeasuredAt: Date | null;
    },
    asOf: Date,
  ): BodyMetricsDto {
    return computeBodyMetrics(
      {
        heightCm: profile.heightCm === null ? null : Number(profile.heightCm),
        weightKg: profile.weightKg === null ? null : Number(profile.weightKg),
        activityLevel: (profile.activityLevel as ActivityLevel | null) ?? null,
        measuredAt: profile.bodyMetricsMeasuredAt,
        dateOfBirth: profile.dateOfBirth,
        gender: profile.gender,
      },
      asOf,
    );
  }

  async getMyProgress(
    header: string | undefined,
    query: Record<string, string | undefined> = {},
  ): Promise<ProgressSummaryResponseDto> {
    const { profile } = await this.requireMemberProfile(header);
    const memberId = profile.id;
    const currentNow = this.now();
    const today = todayInGym(currentNow);

    const to = query.to ?? today;
    const from = query.from ?? addDays(to, -29);

    const errors: Record<string, string> = {};
    if (!isValidIsoDate(from)) errors.from = "Ngày bắt đầu không hợp lệ (YYYY-MM-DD).";
    if (!isValidIsoDate(to)) errors.to = "Ngày kết thúc không hợp lệ (YYYY-MM-DD).";
    if (!errors.from && !errors.to && from > to) {
      errors.from = "Ngày bắt đầu không được lớn hơn ngày kết thúc.";
    }
    if (Object.keys(errors).length) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: "Khoảng thời gian thống kê không hợp lệ.",
        fieldErrors: errors,
      });
    }

    const fromDate = new Date(`${from}T00:00:00Z`);
    const toDate = new Date(`${to}T00:00:00Z`);
    const recoveryStartDate = new Date(`${addDays(today, -30)}T00:00:00Z`);
    const sessionWhere =
      toDate >= recoveryStartDate
        ? {
            memberId,
            status: "COMPLETED" as const,
            performedOn: {
              gte: fromDate < recoveryStartDate ? fromDate : recoveryStartDate,
            },
          }
        : {
            memberId,
            status: "COMPLETED" as const,
            OR: [
              { performedOn: { gte: fromDate, lte: toDate } },
              { performedOn: { gte: recoveryStartDate } },
            ],
          };

    const [fetchedSessions, records] = await Promise.all([
      this.db.workoutSession.findMany({
        where: sessionWhere,
        include: {
          exercises: {
            where: { isCompleted: true },
            include: {
              exercise: { select: { id: true, name: true, primaryMuscle: true } },
              sets: { orderBy: { setNumber: "asc" } },
            },
          },
        },
        orderBy: [{ performedOn: "asc" }, { createdAt: "asc" }],
      }),
      this.db.personalRecord.findMany({
        where: { memberId, exerciseId: { not: null } },
      }),
    ]);

    const rangeSessions = fetchedSessions.filter(
      (s) => s.performedOn >= fromDate && s.performedOn <= toDate,
    );
    const recoveryWindowSessions = fetchedSessions.filter(
      (s) => s.performedOn >= recoveryStartDate,
    );

    const recordByExerciseId = new Map(
      records.filter((r) => r.exerciseId).map((r) => [r.exerciseId!, r]),
    );

    const groupedByExercise = new Map<
      string,
      {
        exerciseName: string;
        primaryMuscle: MuscleGroupCode;
        sessions: {
          sessionId: string;
          performedOn: string;
          performedAt: Date | null;
          sets: { setType: WorkoutSetType; reps: number; weightKg: number }[];
        }[];
      }
    >();

    let hasUnmappedInRange = false;

    for (const s of rangeSessions) {
      const performedOn = s.performedOn.toISOString().slice(0, 10);
      for (const ex of s.exercises) {
        if (!ex.exerciseId || !ex.exercise) {
          hasUnmappedInRange = true;
          continue;
        }
        let entry = groupedByExercise.get(ex.exerciseId);
        if (!entry) {
          entry = {
            exerciseName: ex.exercise.name,
            primaryMuscle: ex.exercise.primaryMuscle as MuscleGroupCode,
            sessions: [],
          };
          groupedByExercise.set(ex.exerciseId, entry);
        }
        entry.sessions.push({
          sessionId: s.id,
          performedOn,
          performedAt: s.performedAt,
          sets: ex.sets.map((st) => ({
            setType: st.setType as WorkoutSetType,
            reps: st.reps,
            weightKg: Number(st.weightKg),
          })),
        });
      }
    }

    const exerciseIdsInRange = [...groupedByExercise.keys()];
    const priorBestMap = new Map<string, number>();
    if (exerciseIdsInRange.length > 0) {
      const priorRows = await this.db.$queryRaw<
        { exerciseId: string; max1rm: string }[]
      >`
        SELECT we."exerciseId"::text AS "exerciseId", MAX(ws."estimated1RM")::text AS "max1rm"
        FROM "WorkoutExercise" we
        JOIN "WorkoutSession" wsess ON wsess."id" = we."sessionId"
        JOIN "WorkoutSet" ws ON ws."exerciseId" = we."id"
        WHERE wsess."memberId" = ${memberId}::uuid
          AND wsess."status" = 'COMPLETED'
          AND wsess."performedOn" < ${from}::date
          AND we."isCompleted" = true
          AND we."exerciseId" = ANY(${exerciseIdsInRange}::uuid[])
          AND ws."estimated1RM" IS NOT NULL
        GROUP BY we."exerciseId"
      `;
      for (const row of priorRows) {
        priorBestMap.set(row.exerciseId, Number(row.max1rm));
      }
    }

    const exerciseSeries: ProgressExerciseSeriesDto[] = [];
    for (const [exerciseId, data] of groupedByExercise.entries()) {
      const rec = recordByExerciseId.get(exerciseId);
      exerciseSeries.push({
        exerciseId,
        exerciseName: data.exerciseName,
        primaryMuscle: data.primaryMuscle,
        currentRecord: rec
          ? {
              oneRepMax: Number(rec.oneRepMax),
              weightKg: Number(rec.weightKg),
              reps: rec.reps,
              achievedOn: rec.achievedOn.toISOString().slice(0, 10),
              isBaseline: rec.isBaseline,
              isPR: !rec.isBaseline,
            }
          : null,
        points: buildExerciseProgressPoints(
          data.sessions,
          priorBestMap.get(exerciseId) ?? null,
        ),
      });
    }

    const recoveryInputs: ProgressSessionInput[] = recoveryWindowSessions.map((s) => ({
      sessionId: s.id,
      performedOn: s.performedOn.toISOString().slice(0, 10),
      performedAt: s.performedAt,
      exercises: s.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        primaryMuscle: (ex.exercise?.primaryMuscle as MuscleGroupCode) ?? null,
        isCompleted: ex.isCompleted,
        sets: ex.sets.map((st) => ({
          setType: st.setType as WorkoutSetType,
          reps: st.reps,
          weightKg: Number(st.weightKg),
        })),
      })),
    }));

    const recovery = computeRecoveryHeatmap(recoveryInputs, currentNow);
    const bodyMetrics = this.buildMemberBodyMetrics(profile, currentNow);

    return {
      from,
      to,
      asOf: currentNow.toISOString(),
      freshness:
        rangeSessions.length === 0 && recovery.freshness === "NO_DATA"
          ? "NO_DATA"
          : recovery.freshness,
      hasUnmappedWorkouts: hasUnmappedInRange || recovery.hasUnmapped,
      exerciseSeries,
      recoveryHeatmap: recovery.heatmap,
      bodyMetrics,
    };
  }

  async updateMyBodyMetrics(
    header: string | undefined,
    body: unknown,
  ): Promise<BodyMetricsDto> {
    const { user, profile } = await this.requireMemberProfile(header);
    const currentNow = this.now();
    const input = parseBodyMetricsInput(body, currentNow);

    return this.db.$transaction((tx) =>
      mutation(
        tx,
        user,
        "UPDATE_BODY_METRICS",
        input.requestId,
        {
          heightCm: input.heightCm,
          weightKg: input.weightKg,
          activityLevel: input.activityLevel,
          dateOfBirth: input.dateOfBirth ?? null,
          gender: input.gender ?? null,
        },
        async () => {
          await tx.$queryRaw`SELECT "id" FROM "MemberProfile" WHERE "id" = ${profile.id}::uuid FOR UPDATE`;
          const updated = await tx.memberProfile.update({
            where: { id: profile.id },
            data: {
              heightCm: input.heightCm,
              weightKg: input.weightKg,
              activityLevel: input.activityLevel,
              ...(input.dateOfBirth !== undefined
                ? { dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00Z`) }
                : {}),
              ...(input.gender !== undefined ? { gender: input.gender } : {}),
              bodyMetricsMeasuredAt: currentNow,
              version: { increment: 1 },
            },
            select: {
              dateOfBirth: true,
              gender: true,
              heightCm: true,
              weightKg: true,
              activityLevel: true,
              bodyMetricsMeasuredAt: true,
            },
          });

          return this.buildMemberBodyMetrics(updated, currentNow);
        },
      ),
    );
  }
}
