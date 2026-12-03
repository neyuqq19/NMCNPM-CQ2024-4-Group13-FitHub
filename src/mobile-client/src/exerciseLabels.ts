import type {
  EquipmentStatus,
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
  AVAILABLE: "Có thiết bị hoạt động",
  UNAVAILABLE: "Tạm chưa có máy hoạt động",
  UNKNOWN: "Chưa rõ tình trạng thiết bị",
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

export const EQUIPMENT_INSTANCE_STATUS_LABELS: Record<EquipmentStatus, string> = {
  OPERATIONAL: "Đang hoạt động",
  OUT_OF_ORDER: "Đang bảo trì",
  RETIRED: "Ngưng sử dụng",
};

export function formatEquipmentInstanceStatus(status: EquipmentStatus | string): string {
  return EQUIPMENT_INSTANCE_STATUS_LABELS[status as EquipmentStatus] ?? status;
}

export function equipmentStatusColor(status: EquipmentStatus | string): string {
  if (status === "OPERATIONAL") return "#78B85A";
  if (status === "OUT_OF_ORDER") return "#F2B84B";
  if (status === "RETIRED") return "#F16A72";
  return "#AAA9B2";
}
