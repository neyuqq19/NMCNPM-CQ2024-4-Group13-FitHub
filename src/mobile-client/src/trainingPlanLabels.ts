import type {
  HealthDisclosureStatus,
  HealthLimitationCode,
  TrainingGoal,
  WeekdayCode,
} from "@fithub/contracts";
export const goals: Record<TrainingGoal, string> = {
  MUSCLE_GAIN: "Tăng cơ",
  FAT_LOSS: "Giảm mỡ",
  FITNESS: "Tăng thể lực",
};
export const weekdays: Record<WeekdayCode, string> = {
  MON: "Thứ 2",
  TUE: "Thứ 3",
  WED: "Thứ 4",
  THU: "Thứ 5",
  FRI: "Thứ 6",
  SAT: "Thứ 7",
  SUN: "Chủ nhật",
};
export const disclosures: Record<HealthDisclosureStatus, string> = {
  NOT_ANSWERED: "Chưa muốn trả lời",
  ANSWERED_NONE: "Không có hạn chế đã biết",
  HAS_LIMITATIONS: "Có hạn chế",
};
export const limitations: Record<HealthLimitationCode, string> = {
  KNEE_PAIN: "Đau đầu gối",
  LOWER_BACK_PAIN: "Đau thắt lưng",
  SHOULDER_PAIN: "Đau vai",
  WRIST_PAIN: "Đau cổ tay",
  HYPERTENSION: "Tăng huyết áp",
  CARDIO_RESTRICTION: "Hạn chế vận động tim mạch",
  POST_SURGERY: "Sau phẫu thuật",
};
