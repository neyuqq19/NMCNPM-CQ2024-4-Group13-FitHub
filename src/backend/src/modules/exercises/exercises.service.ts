import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type {
  ExerciseDetailDto,
  ExerciseEquipmentCode,
  ExerciseEquipmentStatusDto,
  ExerciseFilterOptionsDto,
  ExerciseHistorySessionDto,
  ExerciseMediaDto,
  ExercisePageDto,
  ExerciseStatus,
  ExerciseSummaryDto,
  MovementPatternCode,
  MuscleGroupCode,
  WorkoutSetType,
} from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { AuthService } from "../auth/auth.service";
import {
  EXERCISE_EQUIPMENT_CODES,
  EXERCISE_EQUIPMENT_LABELS,
  MOVEMENT_PATTERN_CODES,
  MOVEMENT_PATTERN_LABELS,
  MUSCLE_GROUP_CODES,
  MUSCLE_GROUP_LABELS,
  parseExerciseListQuery,
} from "./exercises.validation";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

@Injectable()
export class ExercisesService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  now() {
    return new Date();
  }

  private async requireViewer(header?: string) {
    const user = await this.auth.validateSession(header);
    if (user.role !== "MEMBER" && user.role !== "TRAINER") {
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên hoặc huấn luyện viên mới có thể xem thư viện bài tập.",
      });
    }
    return user;
  }

  private async requireMemberProfile(header?: string) {
    const user = await this.auth.validateSession(header);
    if (user.role !== "MEMBER") {
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên mới có thể xem lịch sử tập luyện cá nhân.",
      });
    }
    const profile = await this.db.memberProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!profile) {
      throw new ForbiddenException({
        code: "MEMBER_PROFILE_NOT_FOUND",
        message: "Tài khoản chưa có hồ sơ hội viên.",
      });
    }
    return profile.id;
  }

  private assertUuid(id: string) {
    if (!UUID_RE.test(id)) {
      throw new NotFoundException({
        code: "EXERCISE_NOT_FOUND",
        message: "Không tìm thấy bài tập.",
      });
    }
  }

  async getFilterOptions(header?: string): Promise<ExerciseFilterOptionsDto> {
    await this.requireViewer(header);
    return {
      muscleGroups: MUSCLE_GROUP_CODES.map((code) => ({
        code,
        label: MUSCLE_GROUP_LABELS[code],
      })),
      movementPatterns: MOVEMENT_PATTERN_CODES.map((code) => ({
        code,
        label: MOVEMENT_PATTERN_LABELS[code],
      })),
      equipmentCodes: EXERCISE_EQUIPMENT_CODES.map((code) => ({
        code,
        label: EXERCISE_EQUIPMENT_LABELS[code],
      })),
    };
  }

  async list(
    header: string | undefined,
    query: Record<string, string | undefined> = {},
  ): Promise<ExercisePageDto> {
    await this.requireViewer(header);
    const parsed = parseExerciseListQuery(query);

    const andClauses: Prisma.ExerciseWhereInput[] = [];
    if (parsed.q) {
      andClauses.push({
        OR: [
          { name: { contains: parsed.q, mode: "insensitive" } },
          { normalizedName: { contains: parsed.q.toLowerCase() } },
          { code: { contains: parsed.q, mode: "insensitive" } },
        ],
      });
    }
    if (parsed.muscle) {
      andClauses.push({
        OR: [
          { primaryMuscle: parsed.muscle },
          { secondaryMuscles: { has: parsed.muscle } },
        ],
      });
    }

    const where: Prisma.ExerciseWhereInput = {
      status: "ACTIVE",
      ...(andClauses.length ? { AND: andClauses } : {}),
      ...(parsed.equipment ? { equipmentCode: parsed.equipment } : {}),
      ...(parsed.movement ? { movementPattern: parsed.movement } : {}),
    };

    const [total, rows] = await this.db.$transaction([
      this.db.exercise.count({ where }),
      this.db.exercise.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
        include: {
          media: {
            orderBy: { sortOrder: "asc" },
            take: 1,
          },
        },
      }),
    ]);

    const items: ExerciseSummaryDto[] = rows.map((row) => {
      const firstMedia = row.media[0];
      const thumb = firstMedia
        ? safeMediaUrl(firstMedia.thumbnailUrl || firstMedia.url)
        : null;
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        status: row.status as ExerciseStatus,
        primaryMuscle: row.primaryMuscle as MuscleGroupCode,
        secondaryMuscles: row.secondaryMuscles as MuscleGroupCode[],
        movementPattern: row.movementPattern as MovementPatternCode,
        equipmentCode: row.equipmentCode as ExerciseEquipmentCode,
        thumbnailUrl: thumb,
      };
    });

    return {
      items,
      total,
      page: parsed.page,
      pageSize: parsed.pageSize,
    };
  }

  private async resolveEquipmentStatus(
    equipmentCode: ExerciseEquipmentCode,
    equipmentCategory: string | null,
  ): Promise<ExerciseEquipmentStatusDto> {
    const asOf = this.now().toISOString();
    if (equipmentCode === "BODYWEIGHT") {
      return {
        equipmentCode,
        equipmentState: "AVAILABLE",
        operationalCount: null,
        asOf,
        note: "Bài tập dùng trọng lượng cơ thể, không phụ thuộc thiết bị.",
      };
    }

    if (!equipmentCategory) {
      return {
        equipmentCode,
        equipmentState: "UNKNOWN",
        operationalCount: null,
        asOf,
        note: "Chưa có ánh xạ cụ thể tới danh mục thiết bị phòng tập.",
      };
    }

    const operationalCount = await this.db.equipment.count({
      where: {
        category: equipmentCategory as Prisma.EnumEquipmentCategoryFilter,
        status: "OPERATIONAL",
      },
    });

    return {
      equipmentCode,
      equipmentState: operationalCount > 0 ? "AVAILABLE" : "UNAVAILABLE",
      operationalCount,
      asOf,
      note:
        operationalCount > 0
          ? `Có ${operationalCount} thiết bị thuộc nhóm này đang ở trạng thái hoạt động (không phản ánh trạng thái rảnh theo thời gian thực).`
          : "Hiện không có thiết bị hoạt động thuộc nhóm này.",
    };
  }

  async getDetail(header: string | undefined, id: string): Promise<ExerciseDetailDto> {
    await this.requireViewer(header);
    this.assertUuid(id);

    const row = await this.db.exercise.findFirst({
      where: { id, status: "ACTIVE" },
      include: {
        media: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!row) {
      throw new NotFoundException({
        code: "EXERCISE_NOT_FOUND",
        message: "Không tìm thấy bài tập.",
      });
    }

    const media: ExerciseMediaDto[] = [];
    for (const m of row.media) {
      const validUrl = safeMediaUrl(m.url);
      if (!validUrl) continue;
      media.push({
        id: m.id,
        type: m.type,
        url: validUrl,
        thumbnailUrl: safeMediaUrl(m.thumbnailUrl),
      });
    }

    const equipmentStatus = await this.resolveEquipmentStatus(
      row.equipmentCode as ExerciseEquipmentCode,
      row.equipmentCategory,
    );

    return {
      id: row.id,
      code: row.code,
      name: row.name,
      status: row.status as ExerciseStatus,
      primaryMuscle: row.primaryMuscle as MuscleGroupCode,
      secondaryMuscles: row.secondaryMuscles as MuscleGroupCode[],
      movementPattern: row.movementPattern as MovementPatternCode,
      equipmentCode: row.equipmentCode as ExerciseEquipmentCode,
      thumbnailUrl: media[0]?.thumbnailUrl ?? media[0]?.url ?? null,
      instructions: row.instructions,
      safetyNotes: row.safetyNotes,
      commonMistakes: row.commonMistakes,
      media,
      equipmentStatus,
    };
  }

  async getMyHistory(
    header: string | undefined,
    id: string,
  ): Promise<ExerciseHistorySessionDto[]> {
    const memberId = await this.requireMemberProfile(header);
    this.assertUuid(id);

    const exercise = await this.db.exercise.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exercise) {
      throw new NotFoundException({
        code: "EXERCISE_NOT_FOUND",
        message: "Không tìm thấy bài tập.",
      });
    }

    const rows = await this.db.workoutExercise.findMany({
      where: {
        exerciseId: id,
        session: { memberId },
      },
      include: {
        session: {
          select: {
            id: true,
            title: true,
            performedOn: true,
            performedAt: true,
          },
        },
        sets: {
          orderBy: { setNumber: "asc" },
        },
      },
      orderBy: [{ session: { performedOn: "desc" } }, { session: { createdAt: "desc" } }],
      take: 30,
    });

    return rows.map((row) => ({
      sessionId: row.session.id,
      sessionTitle: row.session.title,
      performedOn: row.session.performedOn.toISOString().slice(0, 10),
      performedAt: row.session.performedAt ? row.session.performedAt.toISOString() : null,
      exerciseName: row.exerciseName,
      sets: row.sets.map((s) => {
        const weightKg = Number(s.weightKg);
        return {
          id: s.id,
          setNumber: s.setNumber,
          setType: s.setType as WorkoutSetType,
          reps: s.reps,
          weightKg,
          volume: Math.round(s.reps * weightKg * 100) / 100,
          estimated1RM: s.estimated1RM === null ? null : Number(s.estimated1RM),
          isPR: s.isPR,
        };
      }),
    }));
  }
}
