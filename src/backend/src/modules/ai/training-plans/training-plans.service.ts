import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type {
  CurrentTrainingPlanResponse,
  ExerciseEquipmentCode,
  HealthDisclosureStatus,
  HealthLimitationCode,
  MovementPatternCode,
  MuscleGroupCode,
  TrainingGoal,
  TrainingPlanDayDto,
  TrainingPlanDraftDto,
  TrainingPlanDraftStatus,
  TrainingPlanDto,
  WeekdayCode,
} from "@fithub/contracts";
import { PrismaService } from "../../../database/prisma.service";
import { AuthService } from "../../auth/auth.service";
import {
  AI_PROVIDER,
  type AiProvider,
  type CatalogCandidateForAi,
} from "../ai-provider.interface";
import { AiRateLimiter } from "../ai-rate-limiter";
import {
  parseApplyRequest,
  parsePreviewRequest,
  validateAndSanitizeAiPlan,
} from "./training-plans.validation";

const DRAFT_TTL_MS = 24 * 3600 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class TrainingPlansService {
  private readonly logger = new Logger(TrainingPlansService.name);
  private lastCleanupAtMs = 0;

  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AI_PROVIDER) private readonly ai: AiProvider,
    @Inject(AiRateLimiter) private readonly rateLimiter: AiRateLimiter,
  ) {}

  now() {
    return new Date();
  }

  private async requireMemberProfile(header?: string) {
    const user = await this.auth.validateSession(header);
    if (user.role !== "MEMBER") {
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên mới có thể sử dụng tính năng kế hoạch tập luyện AI.",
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

  private toDraftDto(row: {
    id: string;
    version: number;
    status: string;
    goal: string;
    daysPerWeek: number;
    availableDays: string[];
    sessionMinutes: number;
    equipmentCodes: string[];
    healthDisclosureStatus: string;
    limitationCodes: string[];
    sanitizedDays: unknown;
    validationWarnings: string[];
    generatedAt: Date;
    expiresAt: Date;
  }): TrainingPlanDraftDto {
    return {
      draftId: row.id,
      version: row.version,
      status: row.status as TrainingPlanDraftStatus,
      goal: row.goal as TrainingGoal,
      daysPerWeek: row.daysPerWeek,
      availableDays: row.availableDays as WeekdayCode[],
      sessionMinutes: row.sessionMinutes as 45 | 60,
      equipmentCodes: row.equipmentCodes as ExerciseEquipmentCode[],
      healthDisclosure: {
        status: row.healthDisclosureStatus as HealthDisclosureStatus,
        limitationCodes: row.limitationCodes as HealthLimitationCode[],
      },
      days: row.sanitizedDays as TrainingPlanDayDto[],
      validationWarnings: row.validationWarnings,
      generatedAt: row.generatedAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  private toPlanDto(row: {
    id: string;
    draftId: string;
    version: number;
    goal: string;
    daysPerWeek: number;
    availableDays: string[];
    sessionMinutes: number;
    days: unknown;
    validationWarnings: string[];
    appliedAt: Date;
    draft?: {
      healthDisclosureStatus: string;
      limitationCodes: string[];
    } | null;
  }): TrainingPlanDto {
    return {
      id: row.id,
      draftId: row.draftId,
      version: row.version,
      goal: row.goal as TrainingGoal,
      daysPerWeek: row.daysPerWeek,
      availableDays: row.availableDays as WeekdayCode[],
      sessionMinutes: row.sessionMinutes as 45 | 60,
      ...(row.draft
        ? {
            healthDisclosure: {
              status: row.draft.healthDisclosureStatus as HealthDisclosureStatus,
              limitationCodes: row.draft.limitationCodes as HealthLimitationCode[],
            },
          }
        : {}),
      days: row.days as TrainingPlanDayDto[],
      validationWarnings: row.validationWarnings,
      appliedAt: row.appliedAt.toISOString(),
    };
  }

  private async maybeCleanupExpiredDrafts(currentNow: Date) {
    const nowMs = currentNow.getTime();
    if (nowMs - this.lastCleanupAtMs < CLEANUP_INTERVAL_MS) return;
    this.lastCleanupAtMs = nowMs;
    try {
      await this.cleanupExpiredDrafts(currentNow);
    } catch (error) {
      this.logger.warn(
        `Dọn TrainingPlanDraft hết hạn lỗi: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async preview(
    header: string | undefined,
    body: unknown,
  ): Promise<TrainingPlanDraftDto> {
    const memberId = await this.requireMemberProfile(header);
    void this.maybeCleanupExpiredDrafts(this.now());
    const input = parsePreviewRequest(body);

    // Idempotency check before calling AI provider
    const existing = await this.db.trainingPlanDraft.findUnique({
      where: {
        memberId_requestId: { memberId, requestId: input.requestId },
      },
    });
    if (existing) {
      if (existing.payloadHash !== input.payloadHash) {
        throw new ConflictException({
          code: "IDEMPOTENCY_KEY_REUSED",
          message: "requestId đã được sử dụng cho một nội dung khảo sát khác.",
        });
      }
      return this.toDraftDto(existing);
    }

    // Safety gate before provider
    if (input.limitationCodes.includes("POST_SURGERY")) {
      throw new UnprocessableEntityException({
        code: "SAFETY_REVIEW_REQUIRED",
        message:
          "Tình trạng hậu phẫu cần được bác sĩ hoặc chuyên gia đánh giá trước khi tạo kế hoạch tập luyện.",
      });
    }

    // Query active UC12 catalog compatible with equipment & limitations
    const allowedEquipment = new Set<ExerciseEquipmentCode>([
      ...input.equipmentCodes,
      "BODYWEIGHT",
    ]);
    const catalogRows = await this.db.exercise.findMany({
      where: {
        status: "ACTIVE",
        equipmentCode: { in: [...allowedEquipment] },
      },
      select: {
        id: true,
        name: true,
        primaryMuscle: true,
        movementPattern: true,
        equipmentCode: true,
        contraindications: true,
      },
    });

    const filteredCandidates: CatalogCandidateForAi[] = catalogRows
      .filter(
        (ex) =>
          !ex.contraindications.some((c) =>
            input.limitationCodes.includes(c as HealthLimitationCode),
          ),
      )
      .map((ex) => ({
        id: ex.id,
        name: ex.name,
        primaryMuscle: ex.primaryMuscle as MuscleGroupCode,
        movementPattern: ex.movementPattern as MovementPatternCode,
        equipmentCode: ex.equipmentCode as ExerciseEquipmentCode,
        contraindications: ex.contraindications,
      }));

    if (filteredCandidates.length === 0) {
      throw new UnprocessableEntityException({
        code: "SAFETY_REVIEW_REQUIRED",
        message:
          "Không tìm thấy bài tập an toàn phù hợp với thiết bị và hạn chế sức khỏe hiện tại.",
      });
    }

    const catalogMap = new Map(filteredCandidates.map((c) => [c.id, c]));

    // Call AI provider outside DB transaction with per-member rate limiting
    const release = this.rateLimiter.acquire(memberId, "uc18.preview");
    let rawOutput;
    try {
      rawOutput = await this.ai.generateTrainingPlan({
        requestId: input.requestId,
        goal: input.goal,
        daysPerWeek: input.daysPerWeek,
        availableDays: input.availableDays,
        sessionMinutes: input.sessionMinutes,
        equipmentCodes: input.equipmentCodes,
        healthDisclosureStatus: input.healthDisclosureStatus,
        limitationCodes: input.limitationCodes,
        allowedExercises: filteredCandidates,
      });
    } finally {
      release();
    }

    const sanitized = validateAndSanitizeAiPlan(rawOutput, input, catalogMap);

    const currentNow = this.now();
    const expiresAt = new Date(currentNow.getTime() + DRAFT_TTL_MS);

    const created = await this.db.$transaction(async (tx) => {
      await tx.trainingPlanDraft.updateMany({
        where: { memberId, status: "READY", expiresAt: { lte: currentNow } },
        data: { status: "EXPIRED" },
      });
      const latestDraft = await tx.trainingPlanDraft.findFirst({
        where: { memberId },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      const nextVersion = (latestDraft?.version ?? 0) + 1;

      return tx.trainingPlanDraft.create({
        data: {
          memberId,
          requestId: input.requestId,
          payloadHash: input.payloadHash,
          version: nextVersion,
          status: "READY",
          goal: input.goal,
          daysPerWeek: input.daysPerWeek,
          availableDays: input.availableDays,
          sessionMinutes: input.sessionMinutes,
          equipmentCodes: input.equipmentCodes,
          healthDisclosureStatus: input.healthDisclosureStatus,
          limitationCodes: input.limitationCodes,
          sanitizedDays: sanitized.days as unknown as object,
          validationWarnings: sanitized.warnings,
          generatedAt: currentNow,
          expiresAt,
        },
      });
    });

    return this.toDraftDto(created);
  }

  async apply(
    header: string | undefined,
    draftId: string,
    body: unknown,
  ): Promise<TrainingPlanDto> {
    const memberId = await this.requireMemberProfile(header);
    if (!UUID_RE.test(draftId)) {
      throw new NotFoundException({
        code: "DRAFT_NOT_FOUND",
        message: "Không tìm thấy bản nháp kế hoạch tập luyện.",
      });
    }
    const input = parseApplyRequest(body);
    const currentNow = this.now();

    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "TrainingPlanDraft" WHERE "id" = ${draftId}::uuid FOR UPDATE`;

      const draft = await tx.trainingPlanDraft.findUnique({
        where: { id: draftId },
        include: { trainingPlan: true },
      });
      if (!draft) {
        throw new NotFoundException({
          code: "DRAFT_NOT_FOUND",
          message: "Không tìm thấy bản nháp kế hoạch tập luyện.",
        });
      }
      if (draft.memberId !== memberId) {
        throw new ForbiddenException({
          code: "FORBIDDEN",
          message: "Bạn không có quyền áp dụng bản nháp của người khác.",
        });
      }

      // Idempotent double-apply with same requestId
      if (draft.status === "APPLIED" && draft.applyRequestId === input.requestId && draft.trainingPlan) {
        return this.toPlanDto(draft.trainingPlan);
      }

      if (draft.status === "APPLIED") {
        throw new ConflictException({
          code: "DRAFT_ALREADY_APPLIED",
          message: "Bản nháp này đã được áp dụng trước đó.",
        });
      }

      if (draft.status === "EXPIRED" || draft.expiresAt <= currentNow) {
        if (draft.status === "READY") {
          await tx.trainingPlanDraft.update({
            where: { id: draft.id },
            data: { status: "EXPIRED" },
          });
        }
        throw new ConflictException({
          code: "DRAFT_EXPIRED",
          message: "Bản nháp kế hoạch đã hết hạn. Vui lòng tạo lại bản xem trước mới.",
        });
      }

      const latestDraft = await tx.trainingPlanDraft.findFirst({
        where: { memberId },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      if (
        draft.version !== input.expectedVersion ||
        (latestDraft && latestDraft.version !== draft.version)
      ) {
        throw new ConflictException({
          code: "DRAFT_VERSION_CONFLICT",
          message: "Phiên bản bản nháp đã thay đổi hoặc đã có bản nháp mới hơn. Vui lòng tải lại bản mới nhất.",
        });
      }

      await tx.trainingPlanDraft.updateMany({
        where: { memberId, id: { not: draft.id }, status: "READY", expiresAt: { lte: currentNow } },
        data: { status: "EXPIRED" },
      });

      await tx.trainingPlan.updateMany({
        where: { memberId, isCurrent: true },
        data: { isCurrent: false },
      });

      const plan = await tx.trainingPlan.create({
        data: {
          memberId,
          draftId: draft.id,
          version: draft.version,
          isCurrent: true,
          goal: draft.goal,
          daysPerWeek: draft.daysPerWeek,
          availableDays: draft.availableDays,
          sessionMinutes: draft.sessionMinutes,
          days: draft.sanitizedDays ?? [],
          validationWarnings: draft.validationWarnings,
          appliedAt: currentNow,
        },
      });

      await tx.trainingPlanDraft.update({
        where: { id: draft.id },
        data: {
          status: "APPLIED",
          applyRequestId: input.requestId,
          appliedAt: currentNow,
        },
      });

      return this.toPlanDto(plan);
    });
  }

  async cleanupExpiredDrafts(now = this.now()) {
    const res = await this.db.trainingPlanDraft.updateMany({
      where: { status: "READY", expiresAt: { lte: now } },
      data: { status: "EXPIRED" },
    });
    return { expiredCount: res.count };
  }

  async getMyCurrent(header: string | undefined): Promise<CurrentTrainingPlanResponse> {
    const memberId = await this.requireMemberProfile(header);
    const currentNow = this.now();
    await this.db.trainingPlanDraft.updateMany({
      where: { memberId, status: "READY", expiresAt: { lte: currentNow } },
      data: { status: "EXPIRED" },
    });
    void this.maybeCleanupExpiredDrafts(this.now());
    const current = await this.db.trainingPlan.findFirst({
      where: { memberId, isCurrent: true },
      orderBy: { appliedAt: "desc" },
      include: {
        draft: {
          select: {
            healthDisclosureStatus: true,
            limitationCodes: true,
          },
        },
      },
    });
    return {
      plan: current ? this.toPlanDto(current) : null,
    };
  }
}
