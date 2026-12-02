import { BadRequestException } from "@nestjs/common";
import type { ActivityLevel } from "@fithub/contracts";
import { ACTIVITY_MULTIPLIERS } from "./progress.rules";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hasAtMostTwoDecimals = (n: number) =>
  Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export interface ParsedBodyMetricsInput {
  requestId: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
}

/** Validates and normalizes `PUT /api/progress/my/body-metrics` payloads. */
export function parseBodyMetricsInput(body: unknown): ParsedBodyMetricsInput {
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
  };
}
