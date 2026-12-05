import { BadRequestException } from "@nestjs/common";
import type {
  ExerciseEquipmentCode,
  MovementPatternCode,
  MuscleGroupCode,
} from "@fithub/contracts";

export const MUSCLE_GROUP_CODES: MuscleGroupCode[] = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "BICEPS",
  "TRICEPS",
  "QUADS",
  "HAMSTRINGS",
  "GLUTES",
  "CALVES",
  "CORE",
  "FULL_BODY",
];

export const MOVEMENT_PATTERN_CODES: MovementPatternCode[] = [
  "PUSH",
  "PULL",
  "HINGE",
  "SQUAT",
  "LUNGE",
  "CARRY",
  "CORE",
  "CARDIO",
];

export const EXERCISE_EQUIPMENT_CODES: ExerciseEquipmentCode[] = [
  "BODYWEIGHT",
  "BARBELL",
  "DUMBBELL",
  "KETTLEBELL",
  "CABLE",
  "MACHINE",
  "BENCH",
  "CARDIO_MACHINE",
  "OTHER",
];

export const MUSCLE_GROUP_LABELS: Record<MuscleGroupCode, string> = {
  CHEST: "Ngực",
  BACK: "Lưng",
  SHOULDERS: "Vai",
  BICEPS: "Tay trước",
  TRICEPS: "Tay sau",
  QUADS: "Đùi trước",
  HAMSTRINGS: "Đùi sau",
  GLUTES: "Mông",
  CALVES: "Bắp chân",
  CORE: "Bụng & Lõi",
  FULL_BODY: "Toàn thân",
};

export const MOVEMENT_PATTERN_LABELS: Record<MovementPatternCode, string> = {
  PUSH: "Đẩy",
  PULL: "Kéo",
  HINGE: "Gập hông",
  SQUAT: "Ngồi xổm (Squat)",
  LUNGE: "Bước tấn (Lunge)",
  CARRY: "Mang vác",
  CORE: "Ổn định lõi",
  CARDIO: "Tim mạch",
};

export const EXERCISE_EQUIPMENT_LABELS: Record<ExerciseEquipmentCode, string> = {
  BODYWEIGHT: "Trọng lượng cơ thể",
  BARBELL: "Đòn tạ (Barbell)",
  DUMBBELL: "Tạ đơn (Dumbbell)",
  KETTLEBELL: "Tạ ấm (Kettlebell)",
  CABLE: "Máy cáp",
  MACHINE: "Máy tập",
  BENCH: "Ghế tập",
  CARDIO_MACHINE: "Máy cardio",
  OTHER: "Khác",
};

export interface ParsedExerciseQuery {
  q: string;
  muscle?: MuscleGroupCode;
  equipment?: ExerciseEquipmentCode;
  movement?: MovementPatternCode;
  page: number;
  pageSize: number;
}

export const collapseText = (value: string) => value.trim().replace(/\s+/g, " ");

export function parseExerciseListQuery(
  query: Record<string, string | undefined> = {},
): ParsedExerciseQuery {
  const errors: Record<string, string> = {};
  const q = typeof query.q === "string" ? collapseText(query.q) : "";
  if (q.length > 100) {
    errors.q = "Từ khóa tìm kiếm tối đa 100 ký tự.";
  }

  let muscle: MuscleGroupCode | undefined;
  if (query.muscle !== undefined && query.muscle !== "") {
    if (!MUSCLE_GROUP_CODES.includes(query.muscle as MuscleGroupCode)) {
      errors.muscle = "Nhóm cơ không hợp lệ.";
    } else {
      muscle = query.muscle as MuscleGroupCode;
    }
  }

  let equipment: ExerciseEquipmentCode | undefined;
  if (query.equipment !== undefined && query.equipment !== "") {
    if (!EXERCISE_EQUIPMENT_CODES.includes(query.equipment as ExerciseEquipmentCode)) {
      errors.equipment = "Loại dụng cụ không hợp lệ.";
    } else {
      equipment = query.equipment as ExerciseEquipmentCode;
    }
  }

  let movement: MovementPatternCode | undefined;
  if (query.movement !== undefined && query.movement !== "") {
    if (!MOVEMENT_PATTERN_CODES.includes(query.movement as MovementPatternCode)) {
      errors.movement = "Kiểu vận động không hợp lệ.";
    } else {
      movement = query.movement as MovementPatternCode;
    }
  }

  const page = query.page === undefined || query.page === "" ? 1 : Number(query.page);
  if (!Number.isInteger(page) || page < 1) {
    errors.page = "Trang phải là số nguyên >= 1.";
  }

  const pageSize =
    query.pageSize === undefined || query.pageSize === ""
      ? 20
      : Number(query.pageSize);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    errors.pageSize = "Số dòng mỗi trang từ 1 đến 100.";
  }

  if (Object.keys(errors).length) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: "Bộ lọc thư viện bài tập không hợp lệ.",
      fieldErrors: errors,
    });
  }

  return { q, muscle, equipment, movement, page, pageSize };
}

const EQUIPMENT_CATEGORIES = ["CARDIO", "STRENGTH", "FREE_WEIGHT", "FUNCTIONAL"] as const;
type EquipmentCategoryCode = (typeof EQUIPMENT_CATEGORIES)[number];

export interface ParsedUpsertExerciseInput {
  code?: string;
  name?: string;
  status?: "ACTIVE" | "ARCHIVED";
  primaryMuscle?: MuscleGroupCode;
  secondaryMuscles?: MuscleGroupCode[];
  movementPattern?: MovementPatternCode;
  equipmentCode?: ExerciseEquipmentCode;
  equipmentCategory?: EquipmentCategoryCode | null;
  instructions?: string[];
  safetyNotes?: string[];
  commonMistakes?: string[];
  contraindications?: string[];
}

function parseStringArray(
  raw: unknown,
  field: string,
  errors: Record<string, string>,
): string[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== "string" || !x.trim())) {
    errors[field] = `${field} phải là danh sách chuỗi hợp lệ.`;
    return undefined;
  }
  return raw.map((x) => collapseText(x)).slice(0, 20);
}

export function parseExerciseWriteBody(
  body: unknown,
  isCreate: boolean,
): ParsedUpsertExerciseInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: "Dữ liệu bài tập không hợp lệ.",
    });
  }
  const p = body as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const out: ParsedUpsertExerciseInput = {};

  if (isCreate || p.code !== undefined) {
    const code = typeof p.code === "string" ? collapseText(p.code).toUpperCase() : "";
    if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
      errors.code = "Mã bài tập gồm 3-40 ký tự chữ, số, dấu gạch ngang hoặc gạch dưới.";
    } else {
      out.code = code;
    }
  }

  if (isCreate || p.name !== undefined) {
    const name = typeof p.name === "string" ? collapseText(p.name) : "";
    if (name.length < 2 || name.length > 120) {
      errors.name = "Tên bài tập từ 2 đến 120 ký tự.";
    } else {
      out.name = name;
    }
  }

  if (p.status !== undefined) {
    if (p.status !== "ACTIVE" && p.status !== "ARCHIVED") {
      errors.status = "Trạng thái bài tập chỉ nhận ACTIVE hoặc ARCHIVED.";
    } else {
      out.status = p.status;
    }
  }

  if (isCreate || p.primaryMuscle !== undefined) {
    if (
      typeof p.primaryMuscle !== "string" ||
      !MUSCLE_GROUP_CODES.includes(p.primaryMuscle as MuscleGroupCode)
    ) {
      errors.primaryMuscle = "Nhóm cơ chính không hợp lệ.";
    } else {
      out.primaryMuscle = p.primaryMuscle as MuscleGroupCode;
    }
  }

  if (p.secondaryMuscles !== undefined) {
    if (
      !Array.isArray(p.secondaryMuscles) ||
      p.secondaryMuscles.some(
        (m) =>
          typeof m !== "string" ||
          !MUSCLE_GROUP_CODES.includes(m as MuscleGroupCode),
      )
    ) {
      errors.secondaryMuscles = "Danh sách nhóm cơ phụ không hợp lệ.";
    } else {
      out.secondaryMuscles = [
        ...new Set(p.secondaryMuscles as MuscleGroupCode[]),
      ];
    }
  }

  if (isCreate || p.movementPattern !== undefined) {
    if (
      typeof p.movementPattern !== "string" ||
      !MOVEMENT_PATTERN_CODES.includes(p.movementPattern as MovementPatternCode)
    ) {
      errors.movementPattern = "Kiểu vận động không hợp lệ.";
    } else {
      out.movementPattern = p.movementPattern as MovementPatternCode;
    }
  }

  if (isCreate || p.equipmentCode !== undefined) {
    if (
      typeof p.equipmentCode !== "string" ||
      !EXERCISE_EQUIPMENT_CODES.includes(p.equipmentCode as ExerciseEquipmentCode)
    ) {
      errors.equipmentCode = "Mã dụng cụ không hợp lệ.";
    } else {
      out.equipmentCode = p.equipmentCode as ExerciseEquipmentCode;
    }
  }

  if (p.equipmentCategory !== undefined) {
    if (p.equipmentCategory === null || p.equipmentCategory === "") {
      out.equipmentCategory = null;
    } else if (
      typeof p.equipmentCategory !== "string" ||
      !EQUIPMENT_CATEGORIES.includes(p.equipmentCategory as EquipmentCategoryCode)
    ) {
      errors.equipmentCategory = "Nhóm thiết bị không hợp lệ.";
    } else {
      out.equipmentCategory = p.equipmentCategory as EquipmentCategoryCode;
    }
  }

  const instructions = parseStringArray(p.instructions, "instructions", errors);
  if (instructions !== undefined) out.instructions = instructions;
  const safetyNotes = parseStringArray(p.safetyNotes, "safetyNotes", errors);
  if (safetyNotes !== undefined) out.safetyNotes = safetyNotes;
  const commonMistakes = parseStringArray(p.commonMistakes, "commonMistakes", errors);
  if (commonMistakes !== undefined) out.commonMistakes = commonMistakes;
  const contraindications = parseStringArray(p.contraindications, "contraindications", errors);
  if (contraindications !== undefined) out.contraindications = contraindications;

  if (Object.keys(errors).length) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: "Thông tin bài tập không hợp lệ.",
      fieldErrors: errors,
    });
  }
  return out;
}
