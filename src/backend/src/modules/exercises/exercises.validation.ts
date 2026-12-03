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
