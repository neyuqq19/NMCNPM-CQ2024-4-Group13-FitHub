import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import {
  calculateEpley1RM,
  type AiChatResponse,
  type AiMessageRole,
  type ExerciseEquipmentCode,
  type MovementPatternCode,
  type MuscleGroupCode,
  type MyAiConversationsResponse,
  type ReplaceWorkoutExerciseResponse,
  type SwapSuggestionOptionDto,
  type SwapSuggestionsResponse,
  type WorkoutSessionDto,
  type WorkoutSetType,
} from "@fithub/contracts";
import { PrismaService } from "../../../database/prisma.service";
import { AuthService } from "../../auth/auth.service";
import { replayPersonalRecords } from "../../workouts/workouts.rules";
import { exerciseKey } from "../../workouts/workouts.validation";
import {
  AI_PROVIDER,
  type AiProvider,
  type CatalogCandidateForAi,
} from "../ai-provider.interface";
import { AiRateLimiter } from "../ai-rate-limiter";
import {
  computeReplacePayloadHash,
  hasHtmlOrUrl,
  isAcuteSafetyQuery,
  parseAiChatRequest,
  parseReplaceExerciseRequest,
  parseSwapSuggestionsRequest,
  sanitizeAssistantAnswer,
} from "./assistant.validation";

const CONVERSATION_TTL_MS = 24 * 3600 * 1000;
const SUGGESTION_TTL_MS = 30 * 60 * 1000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STOPWORDS = new Set([
  "toi", "minh", "ban", "la", "gi", "the", "nao", "cho", "hoi", "cach",
  "tap", "bai", "ve", "co", "khong", "duoc", "muon", "nen", "hay", "can",
  "lam", "sao", "voi", "nhu", "khi", "nao", "nay", "kia", "mot", "cac",
  "the", "and", "for", "with", "how", "what", "when", "why",
]);

const MUSCLE_KEYWORDS: Record<string, string[]> = {
  CHEST: ["nguc", "chest", "bench", "push up", "pushup", "hit dat"],
  BACK: ["lung", "back", "xo", "pull up", "pullup", "lat", "deadlift", "row", "keo"],
  SHOULDERS: ["vai", "shoulder", "overhead", "deltoid"],
  BICEPS: ["tay truoc", "bap tay", "biceps", "curl"],
  TRICEPS: ["tay sau", "triceps", "dip", "pushdown"],
  QUADS: ["dui truoc", "chan", "quads", "squat", "leg"],
  HAMSTRINGS: ["dui sau", "hamstring", "rdl", "romanian"],
  GLUTES: ["mong", "glute", "hip thrust"],
  CALVES: ["bap chan", "calves", "calf"],
  CORE: ["bung", "loi", "core", "abs", "plank", "crunch"],
  FULL_BODY: ["toan than", "full body", "cardio", "di bo", "chay bo"],
};

const EQUIPMENT_KEYWORDS: Record<string, string[]> = {
  BODYWEIGHT: ["bodyweight", "tay khong", "khong dung cu", "trong luong co the"],
  BARBELL: ["barbell", "don ta", "thanh don"],
  DUMBBELL: ["dumbbell", "ta don", "ta tay"],
  KETTLEBELL: ["kettlebell", "ta am"],
  CABLE: ["cable", "cap", "may cap"],
  MACHINE: ["machine", "may tap", "may"],
  BENCH: ["bench", "ghe"],
  CARDIO_MACHINE: ["treadmill", "may chay", "cardio", "xe dap"],
};

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function extractQuerySignals(message: string) {
  const normalized = normalizeSearchText(message);
  const tokens = normalized
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const matchedMuscles = new Set<string>();
  for (const [muscle, kws] of Object.entries(MUSCLE_KEYWORDS)) {
    if (kws.some((kw) => normalized.includes(kw))) {
      matchedMuscles.add(muscle);
    }
  }

  const matchedEquipments = new Set<string>();
  for (const [eq, kws] of Object.entries(EQUIPMENT_KEYWORDS)) {
    if (kws.some((kw) => normalized.includes(kw))) {
      matchedEquipments.add(eq);
    }
  }

  return { normalized, tokens, matchedMuscles, matchedEquipments };
}


@Injectable()
export class AssistantService {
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
        message: "Chỉ hội viên mới có thể sử dụng trợ lý tập luyện.",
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

  async chat(header: string | undefined, body: unknown): Promise<AiChatResponse> {
    const memberId = await this.requireMemberProfile(header);
    const input = parseAiChatRequest(body);
    const currentNow = this.now();

    // Idempotency check by (memberId, requestId) before safety gate & AI call
    const existingMessages = await this.db.aiMessage.findMany({
      where: {
        requestId: input.requestId,
        conversation: { memberId },
      },
      orderBy: { createdAt: "asc" },
    });
    if (existingMessages.length > 0) {
      const userMsg = existingMessages.find((m) => m.role === "USER");
      const assistantMsg = existingMessages.find((m) => m.role === "ASSISTANT");
      if (userMsg && userMsg.content !== input.message) {
        throw new ConflictException({
          code: "IDEMPOTENCY_KEY_REUSED",
          message: "requestId đã được sử dụng cho một câu hỏi khác.",
        });
      }
      if (assistantMsg) {
        return {
          conversationId: assistantMsg.conversationId,
          answer: assistantMsg.content,
          safetyNotice:
            assistantMsg.safetyNotice ??
            "Thông tin chỉ mang tính hướng dẫn kỹ thuật từ thư viện FitHub, không thay thế tư vấn y tế.",
          referencedExerciseIds: assistantMsg.referencedExerciseIds,
          generatedAt: assistantMsg.createdAt.toISOString(),
        };
      }
    }

    if (isAcuteSafetyQuery(input.message)) {
      throw new UnprocessableEntityException({
        code: "SAFETY_REVIEW_REQUIRED",
        message:
          "Hệ thống phát hiện dấu hiệu đau cấp tính hoặc yêu cầu chẩn đoán y tế. Vui lòng ngừng tập động tác gây đau và tham khảo bác sĩ hoặc HLV trực tiếp.",
      });
    }

    let conversationId = input.conversationId;
    if (conversationId) {
      const conv = await this.db.aiConversation.findUnique({
        where: { id: conversationId },
      });
      if (!conv) {
        throw new NotFoundException({
          code: "CONVERSATION_NOT_FOUND",
          message: "Không tìm thấy phiên hội thoại.",
        });
      }
      if (conv.memberId !== memberId) {
        throw new ForbiddenException({
          code: "FORBIDDEN",
          message: "Bạn không có quyền truy cập hội thoại của hội viên khác.",
        });
      }
      if (conv.expiresAt <= currentNow) {
        throw new ConflictException({
          code: "CONVERSATION_EXPIRED",
          message: "Phiên hội thoại đã hết hạn. Vui lòng bắt đầu hội thoại mới.",
        });
      }
    }

    const allActiveExercises = await this.db.exercise.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        code: true,
        name: true,
        primaryMuscle: true,
        secondaryMuscles: true,
        movementPattern: true,
        equipmentCode: true,
        instructions: true,
        safetyNotes: true,
      },
      orderBy: { name: "asc" },
    });

    const signals = extractQuerySignals(input.message);
    const scored = allActiveExercises.map((ex) => {
      let score = 0;
      const normName = normalizeSearchText(ex.name);
      const normCode = normalizeSearchText(ex.code);
      if (signals.normalized.includes(normName) || normName.includes(signals.normalized)) {
        score += 12;
      }
      for (const tok of signals.tokens) {
        if (normName.includes(tok) || normCode.includes(tok)) score += 10;
        const bodyText = normalizeSearchText(
          [...ex.instructions, ...ex.safetyNotes].join(" "),
        );
        if (bodyText.includes(tok)) score += 1;
      }
      if (signals.matchedMuscles.has(ex.primaryMuscle)) score += 6;
      if (ex.secondaryMuscles.some((m) => signals.matchedMuscles.has(m))) score += 3;
      if (signals.matchedEquipments.has(ex.equipmentCode)) score += 5;
      return { ex, score };
    });

    scored.sort(
      (a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name),
    );
    const catalogRows = scored.slice(0, 30).map((s) => s.ex);

    const allowedIds = new Set(catalogRows.map((c) => c.id));
    const release = this.rateLimiter.acquire(memberId, "uc19.chat");
    let rawOutput;
    try {
      rawOutput = await this.ai.answerExerciseQuestion({
        requestId: input.requestId,
        message: input.message,
        catalogContext: catalogRows.map((c) => ({
          id: c.id,
          name: c.name,
          primaryMuscle: c.primaryMuscle as MuscleGroupCode,
          equipmentCode: c.equipmentCode as ExerciseEquipmentCode,
          instructions: c.instructions,
          safetyNotes: c.safetyNotes,
        })),
      });
    } finally {
      release();
    }

    const sanitized = sanitizeAssistantAnswer(
      rawOutput.answer,
      allowedIds,
      rawOutput.referencedExerciseIds,
      rawOutput.safetyNotice,
    );
    const finalSafetyNotice =
      sanitized.safetyNotice ??
      "Thông tin chỉ mang tính hướng dẫn kỹ thuật từ thư viện FitHub, không thay thế tư vấn y tế.";

    const result = await this.db.$transaction(async (tx): Promise<AiChatResponse> => {
      await tx.$queryRaw`SELECT "id" FROM "MemberProfile" WHERE "id" = ${memberId}::uuid FOR UPDATE`;

      const existingInTx = await tx.aiMessage.findMany({
        where: {
          requestId: input.requestId,
          conversation: { memberId },
        },
        orderBy: { createdAt: "asc" },
      });
      if (existingInTx.length > 0) {
        const userMsg = existingInTx.find((m) => m.role === "USER");
        const assistantMsg = existingInTx.find((m) => m.role === "ASSISTANT");
        if (userMsg && userMsg.content !== input.message) {
          throw new ConflictException({
            code: "IDEMPOTENCY_KEY_REUSED",
            message: "requestId đã được sử dụng cho một câu hỏi khác.",
          });
        }
        if (assistantMsg) {
          return {
            conversationId: assistantMsg.conversationId,
            answer: assistantMsg.content,
            safetyNotice: assistantMsg.safetyNotice ?? finalSafetyNotice,
            referencedExerciseIds: assistantMsg.referencedExerciseIds,
            generatedAt: assistantMsg.createdAt.toISOString(),
          };
        }
      }

      let convId = conversationId;
      if (!convId) {
        const createdConv = await tx.aiConversation.create({
          data: {
            memberId,
            lastRequestId: input.requestId,
            expiresAt: new Date(currentNow.getTime() + CONVERSATION_TTL_MS),
          },
          select: { id: true },
        });
        convId = createdConv.id;
      } else {
        await tx.aiConversation.update({
          where: { id: convId },
          data: { lastRequestId: input.requestId },
        });
      }

      await tx.aiMessage.createMany({
        data: [
          {
            conversationId: convId,
            role: "USER",
            content: input.message,
            safetyNotice: null,
            referencedExerciseIds: [],
            requestId: input.requestId,
            createdAt: currentNow,
          },
          {
            conversationId: convId,
            role: "ASSISTANT",
            content: sanitized.answer,
            safetyNotice: finalSafetyNotice,
            referencedExerciseIds: sanitized.referencedExerciseIds,
            requestId: input.requestId,
            createdAt: new Date(currentNow.getTime() + 1),
          },
        ],
      });

      return {
        conversationId: convId,
        answer: sanitized.answer,
        safetyNotice: finalSafetyNotice,
        referencedExerciseIds: sanitized.referencedExerciseIds,
        generatedAt: currentNow.toISOString(),
      };
    });

    return result;
  }

  async getMyConversation(
    header: string | undefined,
  ): Promise<MyAiConversationsResponse> {
    const memberId = await this.requireMemberProfile(header);
    const currentNow = this.now();
    const conv = await this.db.aiConversation.findFirst({
      where: {
        memberId,
        expiresAt: { gt: currentNow },
      },
      orderBy: { createdAt: "desc" },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!conv) {
      return { conversation: null };
    }
    return {
      conversation: {
        conversationId: conv.id,
        createdAt: conv.createdAt.toISOString(),
        expiresAt: conv.expiresAt.toISOString(),
        messages: conv.messages.map((m) => ({
          id: m.id,
          role: m.role as AiMessageRole,
          content: m.content,
          safetyNotice: m.safetyNotice,
          referencedExerciseIds: m.referencedExerciseIds,
          createdAt: m.createdAt.toISOString(),
        })),
      },
    };
  }

  async swapSuggestions(
    header: string | undefined,
    body: unknown,
  ): Promise<SwapSuggestionsResponse> {
    const memberId = await this.requireMemberProfile(header);
    const input = parseSwapSuggestionsRequest(body);
    const currentNow = this.now();

    // Idempotency check
    const existing = await this.db.exerciseSwapSuggestion.findUnique({
      where: {
        memberId_requestId: { memberId, requestId: input.requestId },
      },
    });
    if (existing) {
      if (existing.payloadHash !== input.payloadHash) {
        throw new ConflictException({
          code: "IDEMPOTENCY_KEY_REUSED",
          message: "requestId đã được dùng cho yêu cầu đổi bài khác.",
        });
      }
      return {
        suggestionId: existing.id,
        workoutSessionId: existing.workoutSessionId,
        workoutExerciseId: existing.workoutExerciseId,
        expiresAt: existing.expiresAt.toISOString(),
        options: existing.optionsJson as unknown as SwapSuggestionOptionDto[],
      };
    }

    if (input.discomfortReported || input.reason === "DISCOMFORT") {
      throw new UnprocessableEntityException({
        code: "SAFETY_REVIEW_REQUIRED",
        message:
          "Bạn đã báo cáo cảm giác khó chịu/đau. Hệ thống dừng đổi bài tự động để đảm bảo an toàn; vui lòng tham khảo HLV trực tiếp.",
      });
    }

    const session = await this.db.workoutSession.findUnique({
      where: { id: input.workoutSessionId },
      include: {
        exercises: {
          include: { exercise: true },
        },
      },
    });
    if (!session) {
      throw new NotFoundException({
        code: "WORKOUT_NOT_FOUND",
        message: "Không tìm thấy buổi tập.",
      });
    }
    if (session.memberId !== memberId) {
      throw new ForbiddenException({
        code: "FORBIDDEN",
        message: "Bạn không có quyền thao tác trên buổi tập của người khác.",
      });
    }
    if (session.status !== "IN_PROGRESS") {
      throw new ConflictException({
        code: "SESSION_NOT_MODIFIABLE",
        message: "Chỉ có thể đổi bài trên buổi tập đang diễn ra (IN_PROGRESS).",
      });
    }

    const targetWorkoutEx = session.exercises.find(
      (e) => e.id === input.workoutExerciseId,
    );
    if (!targetWorkoutEx) {
      throw new NotFoundException({
        code: "WORKOUT_EXERCISE_NOT_FOUND",
        message: "Không tìm thấy bài tập mục tiêu trong buổi tập.",
      });
    }
    if (targetWorkoutEx.isCompleted) {
      throw new ConflictException({
        code: "EXERCISE_ALREADY_COMPLETED",
        message: "Không thể đổi bài tập đã hoàn thành hiệp tập.",
      });
    }

    // Validate occupiedEquipmentIds belong to gym Equipment table
    const excludedCategories = new Set<string>();
    if (input.occupiedEquipmentIds.length > 0) {
      const eqRows = await this.db.equipment.findMany({
        where: { id: { in: input.occupiedEquipmentIds } },
        select: { id: true, category: true },
      });
      if (eqRows.length !== input.occupiedEquipmentIds.length) {
        throw new BadRequestException({
          code: "VALIDATION_ERROR",
          message: "Một hoặc nhiều thiết bị khai báo không tồn tại trong phòng tập.",
          fieldErrors: { occupiedEquipmentIds: "equipmentId không hợp lệ." },
        });
      }
      for (const eq of eqRows) {
        excludedCategories.add(eq.category);
      }
    }

    // Check operational counts per EquipmentCategory so we never suggest broken-only categories
    const operationalCounts = await this.db.equipment.groupBy({
      by: ["category"],
      where: { status: "OPERATIONAL" },
      _count: { _all: true },
    });
    const operationalMap = new Map(
      operationalCounts.map((c) => [c.category, c._count._all]),
    );

    const existingExerciseIdsInSession = new Set(
      session.exercises.map((e) => e.exerciseId).filter((x): x is string => x !== null),
    );

    if (!targetWorkoutEx.exerciseId || !targetWorkoutEx.exercise) {
      throw new UnprocessableEntityException({
        code: "NO_SAFE_ALTERNATIVE",
        message:
          "Bài tập mục tiêu chưa được liên kết với danh mục chuẩn UC12 nên không thể gợi ý bài thay thế an toàn.",
      });
    }

    const targetPrimaryMuscle = targetWorkoutEx.exercise.primaryMuscle;

    const allActive = await this.db.exercise.findMany({
      where: {
        status: "ACTIVE",
        primaryMuscle: targetPrimaryMuscle,
      },
      select: {
        id: true,
        name: true,
        primaryMuscle: true,
        movementPattern: true,
        equipmentCode: true,
        equipmentCategory: true,
        contraindications: true,
      },
    });

    const safeCandidates: (CatalogCandidateForAi & {
      equipmentAvailabilityNote: string;
    })[] = [];

    for (const ex of allActive) {
      if (ex.id === targetWorkoutEx.exerciseId) continue;
      if (existingExerciseIdsInSession.has(ex.id)) continue;
      if (ex.contraindications.some((c) => input.limitationCodes.includes(c as any))) {
        continue;
      }

      if (ex.equipmentCategory) {
        if (excludedCategories.has(ex.equipmentCategory)) continue;
        const opCount = operationalMap.get(ex.equipmentCategory) ?? 0;
        if (opCount === 0) continue;
      }

      const note =
        ex.equipmentCode === "BODYWEIGHT"
          ? "Dùng trọng lượng cơ thể, không cần máy."
          : ex.equipmentCategory
            ? `Nhóm thiết bị ${ex.equipmentCategory} có ${operationalMap.get(ex.equipmentCategory) ?? 0} máy đang hoạt động (không đảm bảo đang rảnh theo thời gian thực).`
            : "Trạng thái thiết bị chưa xác định chi tiết theo thời gian thực.";

      safeCandidates.push({
        id: ex.id,
        name: ex.name,
        primaryMuscle: ex.primaryMuscle as MuscleGroupCode,
        movementPattern: ex.movementPattern as MovementPatternCode,
        equipmentCode: ex.equipmentCode as ExerciseEquipmentCode,
        contraindications: ex.contraindications,
        equipmentAvailabilityNote: note,
      });
    }

    if (safeCandidates.length === 0) {
      throw new UnprocessableEntityException({
        code: "NO_SAFE_ALTERNATIVE",
        message: "Không tìm thấy bài tập thay thế an toàn phù hợp với điều kiện hiện tại.",
      });
    }

    const candidateMap = new Map(safeCandidates.map((c) => [c.id, c]));
    const release = this.rateLimiter.acquire(memberId, "uc19.swap");
    let rawOutput;
    try {
      rawOutput = await this.ai.rankSwapCandidates({
        requestId: input.requestId,
        targetExerciseName: targetWorkoutEx.exerciseName,
        reason: input.reason,
        candidates: safeCandidates,
      });
    } finally {
      release();
    }

    const options: SwapSuggestionOptionDto[] = [];
    const seenIds = new Set<string>();
    if (Array.isArray(rawOutput?.options)) {
      for (const opt of rawOutput.options) {
        if (options.length >= 3) break;
        if (!opt || typeof opt.exerciseId !== "string") continue;
        const cand = candidateMap.get(opt.exerciseId);
        if (!cand || seenIds.has(cand.id)) continue;
        const cleanRationale =
          typeof opt.rationale === "string" ? opt.rationale.trim() : "";
        if (cleanRationale && hasHtmlOrUrl(cleanRationale)) {
          throw new UnprocessableEntityException({
            code: "AI_OUTPUT_REJECTED",
            message: "Nội dung giải thích gợi ý chứa HTML hoặc URL không được phép.",
          });
        }
        seenIds.add(cand.id);
        options.push({
          exerciseId: cand.id,
          exerciseName: cand.name,
          primaryMuscle: cand.primaryMuscle,
          movementPattern: cand.movementPattern,
          equipmentCode: cand.equipmentCode,
          rationale:
            cleanRationale
              ? cleanRationale.slice(0, 240)
              : `Phù hợp thay thế cho ${targetWorkoutEx.exerciseName} theo nhóm cơ ${cand.primaryMuscle}.`,
          equipmentAvailabilityNote: cand.equipmentAvailabilityNote,
        });
      }
    }

    if (options.length === 0) {
      throw new UnprocessableEntityException({
        code: "AI_OUTPUT_REJECTED",
        message: "AI không trả về lựa chọn hợp lệ thuộc danh mục an toàn.",
      });
    }

    const expiresAt = new Date(currentNow.getTime() + SUGGESTION_TTL_MS);
    const created = await this.db.exerciseSwapSuggestion.create({
      data: {
        memberId,
        requestId: input.requestId,
        payloadHash: input.payloadHash,
        workoutSessionId: session.id,
        workoutExerciseId: targetWorkoutEx.id,
        sourceSessionUpdatedAt: session.updatedAt,
        reason: input.reason,
        optionExerciseIds: options.map((o) => o.exerciseId),
        optionsJson: options as unknown as object,
        expiresAt,
      },
    });

    return {
      suggestionId: created.id,
      workoutSessionId: created.workoutSessionId,
      workoutExerciseId: created.workoutExerciseId,
      expiresAt: created.expiresAt.toISOString(),
      options,
    };
  }

  async replaceWorkoutExercise(
    header: string | undefined,
    sessionId: string,
    workoutExerciseId: string,
    body: unknown,
  ): Promise<ReplaceWorkoutExerciseResponse> {
    const memberId = await this.requireMemberProfile(header);
    if (!UUID_RE.test(sessionId) || !UUID_RE.test(workoutExerciseId)) {
      throw new NotFoundException({
        code: "WORKOUT_NOT_FOUND",
        message: "Không tìm thấy buổi tập hoặc bài tập.",
      });
    }
    const input = parseReplaceExerciseRequest(body);
    const payloadHash = computeReplacePayloadHash(
      sessionId,
      workoutExerciseId,
      input.suggestionId,
      input.replacementExerciseId,
      input.expectedSessionUpdatedAt,
    );
    const currentNow = this.now();

    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "WorkoutSession" WHERE "id" = ${sessionId}::uuid FOR UPDATE`;

      // Idempotent retry check
      const existingLog = await tx.exerciseReplacementLog.findUnique({
        where: { memberId_requestId: { memberId, requestId: input.requestId } },
      });

      const session = await tx.workoutSession.findUnique({
        where: { id: sessionId },
        include: {
          exercises: {
            orderBy: { orderIndex: "asc" },
            include: { sets: { orderBy: { setNumber: "asc" } } },
          },
        },
      });
      if (!session) {
        throw new NotFoundException({
          code: "WORKOUT_NOT_FOUND",
          message: "Không tìm thấy buổi tập.",
        });
      }
      if (session.memberId !== memberId) {
        throw new ForbiddenException({
          code: "FORBIDDEN",
          message: "Bạn không có quyền sửa buổi tập của hội viên khác.",
        });
      }

      const toSessionDto = (s: typeof session): WorkoutSessionDto => {
        const exercises = s.exercises.map((e) => ({
          id: e.id,
          exerciseId: e.exerciseId ?? null,
          exerciseName: e.exerciseName,
          orderIndex: e.orderIndex,
          isCompleted: e.isCompleted,
          sets: e.sets.map((st) => {
            const weightKg = Number(st.weightKg);
            return {
              id: st.id,
              setNumber: st.setNumber,
              setType: st.setType as WorkoutSetType,
              reps: st.reps,
              weightKg,
              volume: Math.round(st.reps * weightKg * 100) / 100,
              estimated1RM:
                st.estimated1RM === null ? null : Number(st.estimated1RM),
              isPR: st.isPR,
            };
          }),
        }));
        return {
          id: s.id,
          title: s.title,
          performedOn: s.performedOn.toISOString().slice(0, 10),
          performedAt: s.performedAt ? s.performedAt.toISOString() : null,
          status: s.status as WorkoutSessionDto["status"],
          durationMinutes: s.durationMinutes,
          notes: s.notes,
          totalVolume: Number(s.totalVolume),
          createdAt: s.createdAt.toISOString(),
          updatedAt: s.updatedAt.toISOString(),
          exercises,
          newRecords: exercises.flatMap((e) =>
            e.sets
              .filter((st) => st.isPR)
              .map((st) => ({
                exerciseName: e.exerciseName,
                oneRepMax: st.estimated1RM ?? calculateEpley1RM(st.setType, st.weightKg, st.reps) ?? 0,
              })),
          ),
        };
      };

      if (existingLog) {
        if (existingLog.payloadHash && existingLog.payloadHash !== payloadHash) {
          throw new ConflictException({
            code: "IDEMPOTENCY_KEY_REUSED",
            message: "requestId đã được sử dụng cho một yêu cầu đổi bài khác.",
          });
        }
        return {
          session: toSessionDto(session),
          replacedWorkoutExerciseId: existingLog.workoutExerciseId,
          previousExerciseName: existingLog.previousExerciseName,
          newExerciseId: existingLog.newExerciseId,
          newExerciseName: existingLog.newExerciseName,
        };
      }

      if (session.status !== "IN_PROGRESS") {
        throw new ConflictException({
          code: "SESSION_NOT_MODIFIABLE",
          message: "Chỉ được phép đổi bài khi buổi tập đang ở trạng thái IN_PROGRESS.",
        });
      }

      if (session.updatedAt.getTime() !== input.expectedSessionUpdatedAt.getTime()) {
        throw new ConflictException({
          code: "SESSION_CHANGED",
          message: "Buổi tập đã được cập nhật trước đó. Vui lòng tải lại trước khi đổi bài.",
        });
      }

      const targetEx = session.exercises.find((e) => e.id === workoutExerciseId);
      if (!targetEx) {
        throw new NotFoundException({
          code: "WORKOUT_EXERCISE_NOT_FOUND",
          message: "Không tìm thấy bài tập cần thay thế trong buổi tập.",
        });
      }
      if (targetEx.isCompleted) {
        throw new ConflictException({
          code: "EXERCISE_ALREADY_COMPLETED",
          message: "Bài tập này đã hoàn tất; không thể thay thế để bảo toàn lịch sử hiệp tập.",
        });
      }

      const suggestion = await tx.exerciseSwapSuggestion.findUnique({
        where: { id: input.suggestionId },
      });
      if (!suggestion || suggestion.memberId !== memberId) {
        throw new NotFoundException({
          code: "SUGGESTION_NOT_FOUND",
          message: "Không tìm thấy gợi ý đổi bài hợp lệ.",
        });
      }
      if (
        suggestion.workoutSessionId !== sessionId ||
        suggestion.workoutExerciseId !== workoutExerciseId
      ) {
        throw new ConflictException({
          code: "SUGGESTION_MISMATCH",
          message: "Gợi ý đổi bài không khớp với buổi tập hoặc bài tập mục tiêu.",
        });
      }
      if (suggestion.consumedAt) {
        throw new ConflictException({
          code: "SUGGESTION_ALREADY_CONSUMED",
          message: "Gợi ý đổi bài này đã được sử dụng.",
        });
      }
      if (suggestion.expiresAt <= currentNow) {
        throw new ConflictException({
          code: "SUGGESTION_EXPIRED",
          message: "Gợi ý đổi bài đã hết hạn. Vui lòng tạo gợi ý mới.",
        });
      }
      if (!suggestion.optionExerciseIds.includes(input.replacementExerciseId)) {
        throw new BadRequestException({
          code: "VALIDATION_ERROR",
          message: "Bài tập thay thế không nằm trong danh sách gợi ý đã duyệt.",
          fieldErrors: { replacementExerciseId: "Lựa chọn không hợp lệ." },
        });
      }

      const replacement = await tx.exercise.findFirst({
        where: { id: input.replacementExerciseId, status: "ACTIVE" },
        select: { id: true, name: true },
      });
      if (!replacement) {
        throw new NotFoundException({
          code: "EXERCISE_NOT_FOUND",
          message: "Bài tập thay thế không tồn tại hoặc đã bị lưu trữ.",
        });
      }

      const newKey = exerciseKey(replacement.name);
      if (
        session.exercises.some(
          (e) => e.id !== targetEx.id && e.exerciseKey === newKey,
        )
      ) {
        throw new ConflictException({
          code: "DUPLICATE_EXERCISE_IN_SESSION",
          message: "Bài tập thay thế đã tồn tại trong buổi tập này.",
        });
      }

      // Atomic update without deleting existing completed sets in other exercises
      await tx.workoutExercise.update({
        where: { id: targetEx.id },
        data: {
          exerciseId: replacement.id,
          exerciseName: replacement.name,
          exerciseKey: newKey,
        },
      });

      await tx.exerciseSwapSuggestion.update({
        where: { id: suggestion.id },
        data: { consumedAt: currentNow },
      });

      await tx.exerciseReplacementLog.create({
        data: {
          memberId,
          requestId: input.requestId,
          payloadHash,
          suggestionId: suggestion.id,
          workoutSessionId: sessionId,
          workoutExerciseId: targetEx.id,
          previousExerciseId: targetEx.exerciseId,
          previousExerciseName: targetEx.exerciseName,
          newExerciseId: replacement.id,
          newExerciseName: replacement.name,
        },
      });

      for (const key of new Set([targetEx.exerciseKey, newKey])) {
        const keyExercises = await tx.workoutExercise.findMany({
          where: { exerciseKey: key, session: { memberId } },
          include: {
            session: { select: { id: true, performedOn: true, createdAt: true } },
            sets: { select: { id: true, setNumber: true, estimated1RM: true } },
          },
        });
        const { prSetIds, record } = replayPersonalRecords(
          keyExercises.map((e) => ({
            id: e.session.id,
            performedOn: e.session.performedOn.toISOString().slice(0, 10),
            createdAt: e.session.createdAt,
            sets: e.sets.map((s) => ({
              ...s,
              estimated1RM: s.estimated1RM === null ? null : Number(s.estimated1RM),
            })),
          })),
        );
        const exIds = keyExercises.map((e) => e.id);
        if (exIds.length) {
          await tx.workoutSet.updateMany({
            where: { exerciseId: { in: exIds }, isPR: true, id: { notIn: [...prSetIds] } },
            data: { isPR: false },
          });
        }
        if (prSetIds.size) {
          await tx.workoutSet.updateMany({
            where: { id: { in: [...prSetIds] } },
            data: { isPR: true },
          });
        }
        if (!record) {
          await tx.personalRecord.deleteMany({ where: { memberId, exerciseKey: key } });
        } else {
          const holder = keyExercises.find((e) => e.session.id === record.sessionId)!;
          const bestSet = await tx.workoutSet.findUniqueOrThrow({ where: { id: record.setId } });
          const prData = {
            exerciseId: holder.exerciseId,
            exerciseName: holder.exerciseName,
            oneRepMax: record.oneRepMax,
            weightKg: bestSet.weightKg,
            reps: bestSet.reps,
            achievedOn: holder.session.performedOn,
            setId: record.setId,
            isBaseline: record.isBaseline,
          };
          await tx.personalRecord.upsert({
            where: { memberId_exerciseKey: { memberId, exerciseKey: key } },
            create: { memberId, exerciseKey: key, ...prData },
            update: prData,
          });
        }
      }

      await tx.workoutSession.update({
        where: { id: sessionId },
        data: { updatedAt: currentNow },
      });

      const updatedSession = await tx.workoutSession.findUniqueOrThrow({
        where: { id: sessionId },
        include: {
          exercises: {
            orderBy: { orderIndex: "asc" },
            include: { sets: { orderBy: { setNumber: "asc" } } },
          },
        },
      });

      return {
        session: toSessionDto(updatedSession),
        replacedWorkoutExerciseId: targetEx.id,
        previousExerciseName: targetEx.exerciseName,
        newExerciseId: replacement.id,
        newExerciseName: replacement.name,
      };
    });
  }
}
