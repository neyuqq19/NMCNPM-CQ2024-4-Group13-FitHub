import type {
  ExerciseEquipmentAvailabilityState,
  ExerciseEquipmentCode,
  ExerciseFilterOptionsDto,
  MovementPatternCode,
  MuscleGroupCode,
} from "@fithub/contracts";

export const MUSCLE_LABELS: Record<MuscleGroupCode, string> = {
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

export const MOVEMENT_LABELS: Record<MovementPatternCode, string> = {
  PUSH: "Đẩy",
  PULL: "Kéo",
  HINGE: "Gập hông",
  SQUAT: "Ngồi xổm (Squat)",
  LUNGE: "Bước tấn (Lunge)",
  CARRY: "Mang vác",
  CORE: "Ổn định lõi",
  CARDIO: "Tim mạch",
};

export const EQUIPMENT_LABELS: Record<ExerciseEquipmentCode, string> = {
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

export const EQUIPMENT_STATE_LABELS: Record<ExerciseEquipmentAvailabilityState, string> = {
  AVAILABLE: "AVAILABLE · Có máy hoạt động",
  UNAVAILABLE: "UNAVAILABLE · Tạm chưa có máy",
  UNKNOWN: "UNKNOWN · Chưa xác định",
};

function resolveOptionLabel<T extends string>(
  code: T,
  options: { code: T; label: string }[] | undefined,
  fallback: Record<T, string>,
): string {
  return options?.find((item) => item.code === code)?.label ?? fallback[code] ?? code;
}

export function labelForMuscle(
  code: MuscleGroupCode,
  filters?: ExerciseFilterOptionsDto | null,
): string {
  return resolveOptionLabel(code, filters?.muscleGroups, MUSCLE_LABELS);
}

export function labelForMovement(
  code: MovementPatternCode,
  filters?: ExerciseFilterOptionsDto | null,
): string {
  return resolveOptionLabel(code, filters?.movementPatterns, MOVEMENT_LABELS);
}

export function labelForEquipment(
  code: ExerciseEquipmentCode,
  filters?: ExerciseFilterOptionsDto | null,
): string {
  return resolveOptionLabel(code, filters?.equipmentCodes, EQUIPMENT_LABELS);
}

export function labelForEquipmentState(state: ExerciseEquipmentAvailabilityState): string {
  return EQUIPMENT_STATE_LABELS[state] ?? state;
}
