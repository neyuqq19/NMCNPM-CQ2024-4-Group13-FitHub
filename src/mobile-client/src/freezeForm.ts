// UC05 — kiểm tra form bảo lưu gói trên máy, khớp quy tắc của API POST /api/memberships/:id/freeze:
// 7–30 ngày mỗi lần, tổng ≤ 30 ngày/gói, bắt đầu từ hôm nay trở đi và trước ngày hết hạn, lý do 1–1000 ký tự.

import { isValidDay } from "./workoutTime";

export const FREEZE_MIN_DAYS = 7;
export const FREEZE_MAX_DAYS = 30;

export type FreezeInput = { days: string; startsOn: string; reason: string };
export type FreezeLimits = { today: string; endsBefore: string; frozenDaysUsed: number };
export type FreezeCheck =
  | { ok: true; body: { days: number; startsOn: string; reason: string } }
  | { ok: false; field: keyof FreezeInput; error: string };

/** Số ngày còn được bảo lưu của gói (0 nếu đã dùng hết). */
export function freezeDaysLeft(frozenDaysUsed: number): number {
  return Math.max(0, FREEZE_MAX_DAYS - Math.max(0, frozenDaysUsed));
}

export function checkFreeze(input: FreezeInput, limits: FreezeLimits): FreezeCheck {
  const left = freezeDaysLeft(limits.frozenDaysUsed);
  const raw = input.days.trim();
  const days = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(days) || days < FREEZE_MIN_DAYS || days > FREEZE_MAX_DAYS)
    return { ok: false, field: "days", error: `Số ngày bảo lưu từ ${FREEZE_MIN_DAYS} đến ${FREEZE_MAX_DAYS}.` };
  if (days > left)
    return { ok: false, field: "days", error: `Gói chỉ còn ${left} ngày bảo lưu.` };

  const startsOn = input.startsOn.trim();
  if (!isValidDay(startsOn))
    return { ok: false, field: "startsOn", error: "Ngày bắt đầu theo định dạng YYYY-MM-DD." };
  if (startsOn < limits.today)
    return { ok: false, field: "startsOn", error: "Ngày bắt đầu không được ở quá khứ." };
  if (startsOn >= limits.endsBefore)
    return { ok: false, field: "startsOn", error: "Ngày bắt đầu phải trước ngày hết hạn gói." };

  const reason = input.reason.trim();
  if (!reason) return { ok: false, field: "reason", error: "Vui lòng nhập lý do bảo lưu." };
  if (reason.length > 1000) return { ok: false, field: "reason", error: "Lý do tối đa 1000 ký tự." };

  return { ok: true, body: { days, startsOn, reason } };
}

/** Ngày kết thúc (không gồm) của một đợt bảo lưu, YYYY-MM-DD. */
export function freezeEndsBefore(startsOn: string, days: number): string {
  const d = new Date(`${startsOn}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
