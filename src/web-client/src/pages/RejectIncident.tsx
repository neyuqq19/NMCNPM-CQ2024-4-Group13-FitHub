import { useRef, useState } from "react";
import type {
  RejectIncidentRequest,
  ReportedIncidentDto,
} from "@fithub/contracts";
import { Notice } from "../components";
import { ApiError, fetchFromApi } from "../services/api.service";

export function RejectIncident({
  id,
  onRejected,
  reload,
}: {
  id: string;
  onRejected: (item: ReportedIncidentDto) => void;
  reload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const lock = useRef(false);
  const attempt = useRef<RejectIncidentRequest | null>(null);
  async function submit() {
    if (lock.current || !reason.trim() || reason.trim().length > 1000) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setConflict(false);
    // Retry an uncertain response with the same key and payload.
    if (attempt.current?.reason !== reason.trim()) {
      attempt.current = {
        requestId: crypto.randomUUID(),
        reason: reason.trim(),
      };
    }
    try {
      const item = await fetchFromApi<ReportedIncidentDto>(
        `/api/incidents/${encodeURIComponent(id)}/reject`,
        {
          method: "POST",
          body: JSON.stringify(attempt.current),
        },
      );
      onRejected(item);
    } catch (e) {
      const stale = e instanceof ApiError && e.status === 409;
      setConflict(stale);
      setError(
        stale
          ? "Phiếu đã thay đổi hoặc yêu cầu đã được xử lý. Tải lại phiếu để kiểm tra trước khi tiếp tục."
          : e instanceof Error
            ? e.message
            : "Không từ chối được phiếu. Hãy thử lại.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return open ? (
    <form
      className="incident-reject"
      aria-label="Từ chối phiếu"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="field">
        Lý do từ chối
        <textarea
          autoFocus
          required
          maxLength={1000}
          rows={3}
          value={reason}
          disabled={busy}
          onChange={(e) => {
            setReason(e.target.value);
            setError("");
            setConflict(false);
          }}
        />
      </label>
      <p>
        Phiếu sẽ chuyển sang Đã từ chối. Trạng thái thiết bị được cập nhật theo
        các phiếu còn mở; thiết bị đã thanh lý vẫn giữ nguyên.
      </p>
      {error && (
        <Notice error>
          {error}
          {conflict && (
            <button type="button" className="button outline" onClick={reload}>
              Tải lại phiếu
            </button>
          )}
        </Notice>
      )}
      <div className="actions">
        <button
          className="button danger"
          disabled={busy || !reason.trim() || conflict}
        >
          {busy ? "Đang từ chối…" : "Xác nhận từ chối"}
        </button>
        <button
          type="button"
          className="button outline"
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          Hủy từ chối
        </button>
      </div>
    </form>
  ) : (
    <button className="button outline" onClick={() => setOpen(true)}>
      Từ chối phiếu
    </button>
  );
}
