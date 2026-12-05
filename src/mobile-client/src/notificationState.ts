// UC16 — trạng thái hộp thư phía client: đánh dấu đã đọc ngay (optimistic), hoàn tác nếu API lỗi.

export type InboxState<T extends { id: string; isRead: boolean }> = { items: T[]; unread: number };

/** Đánh dấu một thông báo đã đọc trên máy, giảm số chưa đọc; trả `null` nếu không có gì đổi. */
export function markReadLocally<T extends { id: string; isRead: boolean }>(
  state: InboxState<T>,
  id: string,
): InboxState<T> | null {
  const target = state.items.find((x) => x.id === id);
  if (!target || target.isRead) return null;
  return {
    items: state.items.map((x) => (x.id === id ? { ...x, isRead: true } : x)),
    unread: Math.max(0, state.unread - 1),
  };
}

/** Hoàn tác `markReadLocally` khi API lỗi: chỉ trả lại đúng thông báo đó, giữ các thay đổi khác. */
export function revertRead<T extends { id: string; isRead: boolean }>(
  state: InboxState<T>,
  id: string,
): InboxState<T> {
  const target = state.items.find((x) => x.id === id);
  if (!target || !target.isRead) return state;
  return {
    items: state.items.map((x) => (x.id === id ? { ...x, isRead: false } : x)),
    unread: state.unread + 1,
  };
}

/** Lỗi từ API → câu hiển thị cho hội viên. */
export function errorText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}
