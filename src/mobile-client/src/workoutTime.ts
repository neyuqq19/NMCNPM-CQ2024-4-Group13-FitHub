// UC13 — ngày/giờ tập theo múi giờ phòng tập (+07:00).
// performedAt chính xác là đầu vào của bản đồ phục hồi cơ UC14: buổi COMPLETED phải luôn có performedAt.

const VN_OFFSET_MS = 7 * 3600_000;
const DAY_MS = 24 * 3600_000;

/** Ngày YYYY-MM-DD theo giờ Việt Nam, lùi `daysAgo` ngày. */
export function dayVN(daysAgo = 0, nowMs = Date.now()): string {
  return new Date(nowMs + VN_OFFSET_MS - daysAgo * DAY_MS).toISOString().slice(0, 10);
}

export const todayVN = (nowMs = Date.now()) => dayVN(0, nowMs);

/** Giờ HH:mm theo giờ Việt Nam của một thời điểm ISO (hoặc của hiện tại). */
export function clockVN(iso?: string | null, nowMs = Date.now()): string {
  const ms = iso ? Date.parse(iso) : nowMs;
  return new Date((Number.isFinite(ms) ? ms : nowMs) + VN_OFFSET_MS).toISOString().slice(11, 16);
}

export function isValidDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidClock(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export type PerformedAtResult = { ok: true; performedAt: string } | { ok: false; error: string };

/**
 * Thời điểm tập (ISO, UTC) cho buổi COMPLETED từ ngày + giờ hội viên chọn (giờ Việt Nam).
 * - Không nhập giờ: hôm nay → thời điểm hiện tại; ngày trước → cùng giờ hiện tại của ngày đó.
 * - Không chấp nhận thời điểm ở tương lai.
 */
export function resolvePerformedAt(performedOn: string, clock: string, nowMs = Date.now()): PerformedAtResult {
  if (!isValidDay(performedOn)) return { ok: false, error: "Ngày tập không hợp lệ (định dạng YYYY-MM-DD)." };
  if (performedOn > todayVN(nowMs)) return { ok: false, error: "Ngày tập không được nằm trong tương lai." };
  const c = clock.trim();
  if (!c) {
    if (performedOn === todayVN(nowMs)) return { ok: true, performedAt: new Date(nowMs).toISOString() };
    return { ok: true, performedAt: new Date(`${performedOn}T${clockVN(null, nowMs)}:00+07:00`).toISOString() };
  }
  if (!isValidClock(c)) return { ok: false, error: "Giờ tập theo định dạng HH:mm, ví dụ 18:30." };
  const at = new Date(`${performedOn}T${c}:00+07:00`);
  if (at.getTime() > nowMs) return { ok: false, error: "Giờ tập không được ở tương lai." };
  return { ok: true, performedAt: at.toISOString() };
}
