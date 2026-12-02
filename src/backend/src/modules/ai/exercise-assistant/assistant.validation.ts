import { BadRequestException, UnprocessableEntityException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { HealthLimitationCode, SwapReason } from "@fithub/contracts";
import { HEALTH_LIMITATION_CODES } from "../training-plans/training-plans.validation";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const HTML_OR_URL_RE = /<[^>]+>|https?:\/\//i;

const ACUTE_SAFETY_PATTERNS = [
  /đau nhói/i,
  /chấn thương/i,
  /rách cơ/i,
  /trật khớp/i,
  /thoát vị/i,
  /chẩn đoán/i,
  /đau ngực/i,
  /khó thở/i,
  /chóng mặt/i,
  /ngất/i,
  /sharp pain/i,
  /acute injury/i,
  /chest pain/i,
  /dizziness/i,
  /diagnos/i,
];

export const SWAP_REASONS: SwapReason[] = [
  "EQUIPMENT_OCCUPIED",
  "EQUIPMENT_BROKEN",
  "DISCOMFORT",
  "PREFERENCE",
];

function invalid(fieldErrors: Record<string, string>): never {
  throw new BadRequestException({
    code: "VALIDATION_ERROR",
    message: "Dữ liệu yêu cầu trợ lý tập luyện không hợp lệ.",
    fieldErrors,
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export function sanitizeChatText(raw: string): string {
  return raw.replace(CONTROL_CHARS_RE, "").trim().replace(/\s+/g, " ");
}

export function isAcuteSafetyQuery(message: string): boolean {
  return ACUTE_SAFETY_PATTERNS.some((re) => re.test(message));
}

export function parseAiChatRequest(body: unknown): {
  requestId: string;
  conversationId: string | null;
  message: string;
} {
  if (!isRecord(body)) invalid({ form: "Dữ liệu không hợp lệ." });
  const errors: Record<string, string> = {};

  const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
  if (!UUID_RE.test(requestId)) {
    errors.requestId = "requestId phải là UUID hợp lệ.";
  }

  let conversationId: string | null = null;
  if (body.conversationId !== undefined && body.conversationId !== null && body.conversationId !== "") {
    if (typeof body.conversationId !== "string" || !UUID_RE.test(body.conversationId.trim())) {
      errors.conversationId = "conversationId phải là UUID hợp lệ.";
    } else {
      conversationId = body.conversationId.trim();
    }
  }

  const rawMessage = typeof body.message === "string" ? sanitizeChatText(body.message) : "";
  if (!rawMessage || rawMessage.length > 1000) {
    errors.message = "Nội dung câu hỏi cần từ 1 đến 1000 ký tự.";
  }

  if (Object.keys(errors).length) invalid(errors);

  return { requestId, conversationId, message: rawMessage };
}

export function hasHtmlOrUrl(text: string): boolean {
  return HTML_OR_URL_RE.test(text);
}

export function parseSwapSuggestionsRequest(body: unknown): {
  requestId: string;
  workoutSessionId: string;
  workoutExerciseId: string;
  reason: SwapReason;
  occupiedEquipmentIds: string[];
  discomfortReported: boolean;
  limitationCodes: HealthLimitationCode[];
  payloadHash: string;
} {
  if (!isRecord(body)) invalid({ form: "Dữ liệu không hợp lệ." });
  const errors: Record<string, string> = {};

  const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
  if (!UUID_RE.test(requestId)) errors.requestId = "requestId phải là UUID hợp lệ.";

  const workoutSessionId =
    typeof body.workoutSessionId === "string" ? body.workoutSessionId.trim() : "";
  if (!UUID_RE.test(workoutSessionId)) {
    errors.workoutSessionId = "workoutSessionId phải là UUID hợp lệ.";
  }

  const workoutExerciseId =
    typeof body.workoutExerciseId === "string" ? body.workoutExerciseId.trim() : "";
  if (!UUID_RE.test(workoutExerciseId)) {
    errors.workoutExerciseId = "workoutExerciseId phải là UUID hợp lệ.";
  }

  const reason = body.reason as SwapReason;
  if (!SWAP_REASONS.includes(reason)) {
    errors.reason =
      "Lý do đổi bài chỉ nhận EQUIPMENT_OCCUPIED, EQUIPMENT_BROKEN, DISCOMFORT hoặc PREFERENCE.";
  }

  const occupiedEquipmentIds: string[] = [];
  if (body.occupiedEquipmentIds !== undefined && body.occupiedEquipmentIds !== null) {
    if (!Array.isArray(body.occupiedEquipmentIds)) {
      errors.occupiedEquipmentIds = "occupiedEquipmentIds phải là mảng UUID.";
    } else {
      const seen = new Set<string>();
      for (const id of body.occupiedEquipmentIds) {
        if (typeof id !== "string" || !UUID_RE.test(id.trim())) {
          errors.occupiedEquipmentIds = "Mỗi occupiedEquipmentId phải là UUID hợp lệ.";
          break;
        }
        const trimmed = id.trim();
        if (!seen.has(trimmed)) {
          seen.add(trimmed);
          occupiedEquipmentIds.push(trimmed);
        }
      }
    }
  }

  let discomfortReported = false;
  if (body.discomfortReported !== undefined && body.discomfortReported !== null) {
    if (typeof body.discomfortReported !== "boolean") {
      errors.discomfortReported = "discomfortReported phải là boolean.";
    } else {
      discomfortReported = body.discomfortReported;
    }
  }

  const limitationCodes: HealthLimitationCode[] = [];
  if (body.limitationCodes !== undefined && body.limitationCodes !== null) {
    if (!Array.isArray(body.limitationCodes)) {
      errors.limitationCodes = "limitationCodes phải là mảng.";
    } else {
      for (const lc of body.limitationCodes) {
        if (typeof lc !== "string" || !HEALTH_LIMITATION_CODES.includes(lc as HealthLimitationCode)) {
          errors.limitationCodes = "Mã hạn chế sức khỏe không hợp lệ.";
          break;
        }
        if (!limitationCodes.includes(lc as HealthLimitationCode)) {
          limitationCodes.push(lc as HealthLimitationCode);
        }
      }
    }
  }

  if (Object.keys(errors).length) invalid(errors);

  const canonical = JSON.stringify({
    workoutSessionId,
    workoutExerciseId,
    reason,
    occupiedEquipmentIds: [...occupiedEquipmentIds].sort(),
    discomfortReported,
    limitationCodes: [...limitationCodes].sort(),
  });
  const payloadHash = createHash("sha256").update(canonical).digest("hex");

  return {
    requestId,
    workoutSessionId,
    workoutExerciseId,
    reason,
    occupiedEquipmentIds,
    discomfortReported,
    limitationCodes,
    payloadHash,
  };
}

export function computeReplacePayloadHash(
  sessionId: string,
  workoutExerciseId: string,
  suggestionId: string,
  replacementExerciseId: string,
  expectedSessionUpdatedAt: Date,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        sessionId,
        workoutExerciseId,
        suggestionId,
        replacementExerciseId,
        expectedSessionUpdatedAt: expectedSessionUpdatedAt.toISOString(),
      }),
    )
    .digest("hex");
}

export function parseReplaceExerciseRequest(body: unknown): {
  requestId: string;
  suggestionId: string;
  replacementExerciseId: string;
  expectedSessionUpdatedAt: Date;
} {
  if (!isRecord(body)) invalid({ form: "Dữ liệu không hợp lệ." });
  const errors: Record<string, string> = {};

  const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
  if (!UUID_RE.test(requestId)) errors.requestId = "requestId phải là UUID hợp lệ.";

  const suggestionId =
    typeof body.suggestionId === "string" ? body.suggestionId.trim() : "";
  if (!UUID_RE.test(suggestionId)) errors.suggestionId = "suggestionId phải là UUID hợp lệ.";

  const replacementExerciseId =
    typeof body.replacementExerciseId === "string" ? body.replacementExerciseId.trim() : "";
  if (!UUID_RE.test(replacementExerciseId)) {
    errors.replacementExerciseId = "replacementExerciseId phải là UUID hợp lệ.";
  }

  const expectedRaw =
    typeof body.expectedSessionUpdatedAt === "string"
      ? body.expectedSessionUpdatedAt.trim()
      : "";
  const parsedTime = Date.parse(expectedRaw);
  if (!expectedRaw || !Number.isFinite(parsedTime)) {
    errors.expectedSessionUpdatedAt =
      "expectedSessionUpdatedAt phải là ISO timestamp hợp lệ.";
  }

  if (Object.keys(errors).length) invalid(errors);

  return {
    requestId,
    suggestionId,
    replacementExerciseId,
    expectedSessionUpdatedAt: new Date(parsedTime),
  };
}

export function sanitizeAssistantAnswer(
  rawAnswer: string,
  allowedExerciseIds: Set<string>,
  rawRefs: unknown,
  rawSafetyNotice: unknown,
): {
  answer: string;
  referencedExerciseIds: string[];
  safetyNotice: string | null;
} {
  if (typeof rawAnswer !== "string" || !rawAnswer.trim() || HTML_OR_URL_RE.test(rawAnswer)) {
    throw new UnprocessableEntityException({
      code: "AI_OUTPUT_REJECTED",
      message: "Phản hồi từ trợ lý AI không đạt kiểm định an toàn nội dung.",
    });
  }
  const answer = rawAnswer.trim();
  if (/kê đơn|uống thuốc|tiêm thuốc|bạn bị (rách|gãy|thoát vị)/i.test(answer)) {
    throw new UnprocessableEntityException({
      code: "SAFETY_REVIEW_REQUIRED",
      message: "Nội dung liên quan đến chẩn đoán/điều trị y tế không được phép tự động trả lời.",
    });
  }

  const referencedExerciseIds: string[] = [];
  if (Array.isArray(rawRefs)) {
    for (const id of rawRefs) {
      if (typeof id === "string" && allowedExerciseIds.has(id) && !referencedExerciseIds.includes(id)) {
        referencedExerciseIds.push(id);
      }
    }
  }

  let safetyNotice: string | null = null;
  if (typeof rawSafetyNotice === "string" && rawSafetyNotice.trim() && !HTML_OR_URL_RE.test(rawSafetyNotice)) {
    safetyNotice = rawSafetyNotice.trim();
  }

  return { answer, referencedExerciseIds, safetyNotice };
}
