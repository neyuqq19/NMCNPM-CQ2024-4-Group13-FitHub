import { BadRequestException, UnprocessableEntityException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type {
  ExerciseEquipmentCode,
  HealthDisclosureStatus,
  HealthLimitationCode,
  TrainingGoal,
  TrainingPlanDayDto,
  WeekdayCode,
} from "@fithub/contracts";
import { EXERCISE_EQUIPMENT_CODES } from "../../exercises/exercises.validation";
import type {
  CatalogCandidateForAi,
  RawAiTrainingPlanOutput,
} from "../ai-provider.interface";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTML_OR_URL_RE = /<[^>]+>|https?:\/\//i;
const REPS_RE = /^\d{1,2}(\s*-\s*\d{1,2})?(\s*(s|giây|phút|m))?$/i;

export const TRAINING_GOALS: TrainingGoal[] = [
  "MUSCLE_GAIN",
  "FAT_LOSS",
  "FITNESS",
];

export const WEEKDAY_CODES: WeekdayCode[] = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
];

export const HEALTH_DISCLOSURE_STATUSES: HealthDisclosureStatus[] = [
  "ANSWERED_NONE",
  "HAS_LIMITATIONS",
  "NOT_ANSWERED",
];

export const HEALTH_LIMITATION_CODES: HealthLimitationCode[] = [
  "KNEE_PAIN",
  "LOWER_BACK_PAIN",
  "SHOULDER_PAIN",
  "WRIST_PAIN",
  "HYPERTENSION",
  "CARDIO_RESTRICTION",
  "POST_SURGERY",
];

export interface ParsedPreviewRequest {
  requestId: string;
  goal: TrainingGoal;
  daysPerWeek: number;
  availableDays: WeekdayCode[];
  sessionMinutes: 45 | 60;
  equipmentCodes: ExerciseEquipmentCode[];
  healthDisclosureStatus: HealthDisclosureStatus;
  limitationCodes: HealthLimitationCode[];
  payloadHash: string;
}

export interface ParsedApplyRequest {
  requestId: string;
  expectedVersion: number;
}

function invalid(fieldErrors: Record<string, string>): never {
  throw new BadRequestException({
    code: "VALIDATION_ERROR",
    message: "Dữ liệu khảo sát kế hoạch tập luyện không hợp lệ.",
    fieldErrors,
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export function parsePreviewRequest(body: unknown): ParsedPreviewRequest {
  if (!isRecord(body)) invalid({ form: "Dữ liệu không hợp lệ." });
  const errors: Record<string, string> = {};

  const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
  if (!UUID_RE.test(requestId)) {
    errors.requestId = "requestId phải là UUID hợp lệ.";
  }

  const goal = body.goal as TrainingGoal;
  if (!TRAINING_GOALS.includes(goal)) {
    errors.goal = "Mục tiêu chỉ nhận MUSCLE_GAIN, FAT_LOSS hoặc FITNESS.";
  }

  const daysPerWeek = body.daysPerWeek;
  if (typeof daysPerWeek !== "number" || !Number.isInteger(daysPerWeek) || daysPerWeek < 2 || daysPerWeek > 6) {
    errors.daysPerWeek = "Số ngày tập mỗi tuần phải là số nguyên từ 2 đến 6.";
  }

  const availableDays: WeekdayCode[] = [];
  if (!Array.isArray(body.availableDays)) {
    errors.availableDays = "availableDays phải là danh sách ngày trong tuần.";
  } else {
    const seenDays = new Set<string>();
    for (const d of body.availableDays) {
      if (typeof d !== "string" || !WEEKDAY_CODES.includes(d as WeekdayCode)) {
        errors.availableDays = "Ngày trong tuần phải thuộc MON..SUN.";
        break;
      }
      if (seenDays.has(d)) {
        errors.availableDays = "Các ngày trong tuần không được trùng lặp.";
        break;
      }
      seenDays.add(d);
      availableDays.push(d as WeekdayCode);
    }
    if (!errors.availableDays && typeof daysPerWeek === "number" && availableDays.length !== daysPerWeek) {
      errors.availableDays = "Số lượng availableDays phải khớp với daysPerWeek.";
    }
  }

  const sessionMinutes = body.sessionMinutes;
  if (sessionMinutes !== 45 && sessionMinutes !== 60) {
    errors.sessionMinutes = "Thời lượng mỗi buổi chỉ nhận 45 hoặc 60 phút.";
  }

  const equipmentCodes: ExerciseEquipmentCode[] = [];
  if (!Array.isArray(body.equipmentCodes) || body.equipmentCodes.length === 0) {
    errors.equipmentCodes = "Cần chọn ít nhất 1 nhóm dụng cụ (ví dụ BODYWEIGHT).";
  } else {
    const seenEq = new Set<string>();
    for (const eq of body.equipmentCodes) {
      if (typeof eq !== "string" || !EXERCISE_EQUIPMENT_CODES.includes(eq as ExerciseEquipmentCode)) {
        errors.equipmentCodes = "Mã dụng cụ không thuộc danh mục chuẩn UC12.";
        break;
      }
      if (!seenEq.has(eq)) {
        seenEq.add(eq);
        equipmentCodes.push(eq as ExerciseEquipmentCode);
      }
    }
  }

  let healthDisclosureStatus: HealthDisclosureStatus = "NOT_ANSWERED";
  const limitationCodes: HealthLimitationCode[] = [];
  if (!isRecord(body.healthDisclosure)) {
    errors.healthDisclosure = "Thiếu thông tin khai báo sức khỏe.";
  } else {
    const hd = body.healthDisclosure;
    if (!HEALTH_DISCLOSURE_STATUSES.includes(hd.status as HealthDisclosureStatus)) {
      errors["healthDisclosure.status"] =
        "Trạng thái sức khỏe chỉ nhận ANSWERED_NONE, HAS_LIMITATIONS hoặc NOT_ANSWERED.";
    } else {
      healthDisclosureStatus = hd.status as HealthDisclosureStatus;
    }

    if (hd.limitationCodes !== undefined) {
      if (!Array.isArray(hd.limitationCodes)) {
        errors["healthDisclosure.limitationCodes"] = "limitationCodes phải là mảng.";
      } else {
        const seenLim = new Set<string>();
        for (const lc of hd.limitationCodes) {
          if (typeof lc !== "string" || !HEALTH_LIMITATION_CODES.includes(lc as HealthLimitationCode)) {
            errors["healthDisclosure.limitationCodes"] = "Mã hạn chế sức khỏe không hợp lệ.";
            break;
          }
          if (!seenLim.has(lc)) {
            seenLim.add(lc);
            limitationCodes.push(lc as HealthLimitationCode);
          }
        }
      }
    }

    if (healthDisclosureStatus === "HAS_LIMITATIONS" && limitationCodes.length === 0) {
      errors["healthDisclosure.limitationCodes"] =
        "Khi chọn HAS_LIMITATIONS cần cung cấp ít nhất 1 mã hạn chế.";
    }
    if (healthDisclosureStatus === "ANSWERED_NONE" && limitationCodes.length > 0) {
      errors["healthDisclosure.limitationCodes"] =
        "Không thể gửi limitationCodes khi chọn ANSWERED_NONE.";
    }
  }

  if (Object.keys(errors).length) invalid(errors);

  const canonical = JSON.stringify({
    goal,
    daysPerWeek,
    availableDays: [...availableDays],
    sessionMinutes,
    equipmentCodes: [...equipmentCodes].sort(),
    healthDisclosureStatus,
    limitationCodes: [...limitationCodes].sort(),
  });
  const payloadHash = createHash("sha256").update(canonical).digest("hex");

  return {
    requestId,
    goal,
    daysPerWeek: daysPerWeek as number,
    availableDays,
    sessionMinutes: sessionMinutes as 45 | 60,
    equipmentCodes,
    healthDisclosureStatus,
    limitationCodes,
    payloadHash,
  };
}

export function parseApplyRequest(body: unknown): ParsedApplyRequest {
  if (!isRecord(body)) invalid({ form: "Dữ liệu không hợp lệ." });
  const errors: Record<string, string> = {};
  const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
  if (!UUID_RE.test(requestId)) {
    errors.requestId = "requestId phải là UUID hợp lệ.";
  }
  const expectedVersion = body.expectedVersion;
  if (typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion) || expectedVersion < 1) {
    errors.expectedVersion = "expectedVersion phải là số nguyên >= 1.";
  }
  if (Object.keys(errors).length) invalid(errors);
  return { requestId, expectedVersion: expectedVersion as number };
}

export function validateAndSanitizeAiPlan(
  raw: RawAiTrainingPlanOutput,
  input: ParsedPreviewRequest,
  catalogMap: Map<string, CatalogCandidateForAi>,
): { days: TrainingPlanDayDto[]; warnings: string[] } {
  function reject(reason: string): never {
    throw new UnprocessableEntityException({
      code: "AI_OUTPUT_REJECTED",
      message: `Kế hoạch do AI đề xuất không vượt qua kiểm định an toàn/danh mục: ${reason}`,
    });
  }

  if (!isRecord(raw) || !Array.isArray(raw.days) || raw.days.length !== input.daysPerWeek) {
    reject("Số ngày tập không khớp cấu hình.");
  }

  const allowedDaySet = new Set(input.availableDays);
  const seenDays = new Set<string>();
  const sanitizedDays: TrainingPlanDayDto[] = [];

  for (const d of raw.days) {
    if (!isRecord(d) || typeof d.dayOfWeek !== "string" || !allowedDaySet.has(d.dayOfWeek as WeekdayCode)) {
      reject("Ngày tập không nằm trong danh sách ngày đã chọn.");
    }
    if (seenDays.has(d.dayOfWeek)) {
      reject("Trùng lặp ngày tập trong tuần.");
    }
    seenDays.add(d.dayOfWeek);

    const focus = typeof d.focus === "string" ? d.focus.trim() : "";
    if (!focus || focus.length > 100 || HTML_OR_URL_RE.test(focus)) {
      reject("Tên nhóm buổi tập không hợp lệ.");
    }

    const estimatedMinutes = d.estimatedMinutes;
    if (
      typeof estimatedMinutes !== "number" ||
      !Number.isFinite(estimatedMinutes) ||
      estimatedMinutes < 10 ||
      estimatedMinutes > input.sessionMinutes
    ) {
      reject("Thời lượng buổi tập vượt giới hạn cấu hình.");
    }

    if (!Array.isArray(d.exercises) || d.exercises.length < 1 || d.exercises.length > 10) {
      reject("Số lượng bài tập mỗi buổi không hợp lệ (1..10).");
    }

    const seenExerciseIds = new Set<string>();
    const dayExercises = d.exercises.map((ex) => {
      if (!isRecord(ex) || typeof ex.exerciseId !== "string") {
        reject("Thiếu exerciseId hợp lệ.");
      }
      const catalogItem = catalogMap.get(ex.exerciseId);
      if (!catalogItem) {
        reject("Phát hiện exerciseId không thuộc danh mục UC12 đang hoạt động.");
      }
      if (seenExerciseIds.has(ex.exerciseId)) {
        reject("Trùng lặp bài tập trong cùng một buổi.");
      }
      seenExerciseIds.add(ex.exerciseId);

      // Check contraindications against member limitations
      const conflict = catalogItem.contraindications.some((c) =>
        input.limitationCodes.includes(c as HealthLimitationCode),
      );
      if (conflict) {
        reject("Bài tập đề xuất xung đột với hạn chế sức khỏe của hội viên.");
      }

      if (
        typeof ex.sets !== "number" ||
        !Number.isInteger(ex.sets) ||
        ex.sets < 1 ||
        ex.sets > 8
      ) {
        reject("Số hiệp (sets) nằm ngoài ngưỡng an toàn 1..8.");
      }

      const reps =
        typeof ex.reps === "number" && Number.isInteger(ex.reps)
          ? String(ex.reps)
          : typeof ex.reps === "string"
            ? ex.reps.trim()
            : "";
      if (!REPS_RE.test(reps)) {
        reject("Định dạng reps không hợp lệ.");
      }

      if (
        typeof ex.restSeconds !== "number" ||
        !Number.isInteger(ex.restSeconds) ||
        ex.restSeconds < 15 ||
        ex.restSeconds > 300
      ) {
        reject("Thời gian nghỉ phải từ 15 đến 300 giây.");
      }

      let notes: string | undefined;
      if (ex.notes !== undefined && ex.notes !== null) {
        if (typeof ex.notes !== "string" || ex.notes.length > 200 || HTML_OR_URL_RE.test(ex.notes)) {
          reject("Ghi chú bài tập chứa nội dung không được phép.");
        }
        notes = ex.notes.trim() || undefined;
      }

      return {
        exerciseId: catalogItem.id,
        exerciseName: catalogItem.name,
        primaryMuscle: catalogItem.primaryMuscle,
        equipmentCode: catalogItem.equipmentCode,
        sets: ex.sets,
        reps,
        restSeconds: ex.restSeconds,
        ...(notes ? { notes } : {}),
      };
    });

    sanitizedDays.push({
      dayOfWeek: d.dayOfWeek as WeekdayCode,
      focus,
      estimatedMinutes: Math.round(estimatedMinutes),
      exercises: dayExercises,
    });
  }

  const warnings: string[] = [];
  if (input.healthDisclosureStatus === "NOT_ANSWERED") {
    warnings.push(
      "Bạn chưa hoàn tất khai báo sức khỏe; hệ thống đã áp dụng mức cường độ bảo thủ. Hãy tham khảo HLV nếu có chấn thương.",
    );
  }
  if (Array.isArray(raw.warnings)) {
    for (const w of raw.warnings) {
      if (typeof w === "string" && w.trim() && w.length <= 250 && !HTML_OR_URL_RE.test(w)) {
        warnings.push(w.trim());
      }
    }
  }

  return { days: sanitizedDays, warnings };
}
