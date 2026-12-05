import { BadRequestException } from "@nestjs/common";
import type { ActivityLevel, MemberGender } from "@fithub/contracts";
import { todayInGym } from "../workouts/workouts.validation";
import { ACTIVITY_MULTIPLIERS } from "./progress.rules";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const GENDERS: readonly MemberGender[] = ["MALE", "FEMALE", "OTHER"];
const hasAtMostTwoDecimals = (n: number) =>
  Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

function isValidBirthDate(s: string, now: Date): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    return false;
  }
  const year = d.getUTCFullYear();
  if (year < 1900) return false;
  const today = todayInGym(now);
  return s <= today;
}

export interface ParsedBodyMetricsInput {
  requestId: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  dateOfBirth?: string;
  gender?: MemberGender;
}

/** Validates and normalizes `PUT /api/progress/my/body-metrics` payloads. */
export function parseBodyMetricsInput(
  body: unknown,
  now = new Date(),
): ParsedBodyMetricsInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: "Dữ liệu chỉ số cơ thể không hợp lệ.",
    });
  }
  const payload = body as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const requestId =
    typeof payload.requestId === "string"
      ? payload.requestId.trim().toLowerCase()
      : "";
  if (!UUID_RE.test(requestId)) {
    fieldErrors.requestId = "requestId phải là UUID hợp lệ.";
  }

  const heightCm = payload.heightCm;
  if (
    typeof heightCm !== "number" ||
    !Number.isFinite(heightCm) ||
    heightCm < 100 ||
    heightCm > 250 ||
    !hasAtMostTwoDecimals(heightCm)
  ) {
    fieldErrors.heightCm = "Chiều cao phải từ 100 đến 250 cm.";
  }

  const weightKg = payload.weightKg;
  if (
    typeof weightKg !== "number" ||
    !Number.isFinite(weightKg) ||
    weightKg < 20 ||
    weightKg > 500 ||
    !hasAtMostTwoDecimals(weightKg)
  ) {
    fieldErrors.weightKg = "Cân nặng phải từ 20 đến 500 kg.";
  }

  if (
    typeof payload.activityLevel !== "string" ||
    !Object.hasOwn(ACTIVITY_MULTIPLIERS, payload.activityLevel)
  ) {
    fieldErrors.activityLevel = "Mức độ vận động không hợp lệ.";
  }

  let dateOfBirth: string | undefined;
  if (payload.dateOfBirth !== undefined && payload.dateOfBirth !== null) {
    if (
      typeof payload.dateOfBirth !== "string" ||
      !isValidBirthDate(payload.dateOfBirth.trim(), now)
    ) {
      fieldErrors.dateOfBirth =
        "Ngày sinh phải đúng định dạng YYYY-MM-DD và không vượt quá ngày hiện tại.";
    } else {
      dateOfBirth = payload.dateOfBirth.trim();
    }
  }

  let gender: MemberGender | undefined;
  if (payload.gender !== undefined && payload.gender !== null) {
    if (
      typeof payload.gender !== "string" ||
      !GENDERS.includes(payload.gender as MemberGender)
    ) {
      fieldErrors.gender = "Giới tính chỉ nhận MALE, FEMALE hoặc OTHER.";
    } else {
      gender = payload.gender as MemberGender;
    }
  }

  if (Object.keys(fieldErrors).length) {
    throw new BadRequestException({
      code: "VALIDATION_ERROR",
      message: "Kiểm tra lại thông tin số đo.",
      fieldErrors,
    });
  }

  return {
    requestId,
    heightCm: Math.round((heightCm as number) * 100) / 100,
    weightKg: Math.round((weightKg as number) * 100) / 100,
    activityLevel: payload.activityLevel as ActivityLevel,
    ...(dateOfBirth !== undefined ? { dateOfBirth } : {}),
    ...(gender !== undefined ? { gender } : {}),
  };
}
