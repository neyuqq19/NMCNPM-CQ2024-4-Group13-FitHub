import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { IncidentNoticeDto } from "@fithub/contracts";
import { Notice } from "../components";
import { useResource } from "../hooks/useResource";
import { fetchFromApi } from "../services/api.service";

type NoticePage = {
  items: IncidentNoticeDto[];
  total: number;
  page: number;
  pageSize: number;
  pushMode: "SIMULATED" | "FCM";
};
const statuses: Record<string, string> = {
  PENDING: "Chờ gửi",
  PROCESSING: "Đang gửi",
  SENT: "Đã gửi",
  FAILED: "Gửi lỗi",
};

export function IncidentNotifications() {
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const resource = useResource(String(page), () =>
    fetchFromApi<NoticePage>(
      `/api/incidents/notifications?page=${page}&pageSize=10`,
    ),
  );
  async function dispatch() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await fetchFromApi<{
        processed: number;
        pushMode: "SIMULATED" | "FCM";
      }>("/api/incidents/notifications/dispatch", { method: "POST" });
      setMessage(
        `Đã xử lý ${result.processed} thông báo. Xem trạng thái từng thông báo bên dưới.`,
      );
      resource.reload();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Không gửi được thông báo. Hãy thử lại.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section aria-label="Thông báo sự cố">
      <h2>Thông báo sự cố</h2>
      <p>
        Gửi lại các thông báo đến hạn. Thông báo hết số lần thử sẽ không được
        gửi lại.
      </p>
      {resource.data?.pushMode === "SIMULATED" && (
        <Notice>
          Thông báo đẩy đang ở chế độ mô phỏng; chưa gửi đến thiết bị thật.
        </Notice>
      )}
      {resource.data?.pushMode === "FCM" && (
        <Notice>
          Thông báo dùng Firebase. Đã gửi nghĩa là nhà cung cấp đã chấp nhận,
          chưa xác nhận thiết bị đã hiển thị.
        </Notice>
      )}
      <div className="actions">
        <button
          className="button primary"
          disabled={busy}
          onClick={() => void dispatch()}
        >
          {busy ? "Đang gửi…" : "Gửi thông báo đến hạn"}
        </button>
        <button
          className="button outline"
          disabled={resource.loading || busy}
          onClick={resource.reload}
        >
          Tải lại thông báo
        </button>
      </div>
      {message && <Notice>{message}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {resource.error && (
        <Notice error>
          {resource.error}{" "}
          <button className="button outline" onClick={resource.reload}>
            Thử tải lại thông báo
          </button>
        </Notice>
      )}
      {resource.loading && <p role="status">Đang tải thông báo…</p>}
      {resource.data && (
        <>
          {resource.data.items.length ? (
            <ul>
              {resource.data.items.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/equipments/incidents?id=${encodeURIComponent(item.incidentId)}`}
                  >
                    Phiếu {item.incidentId}
                  </Link>
                  <p>
                    {item.kind === "INCIDENT_REPORTED" ||
                    item.kind === "INCIDENT_CREATED"
                      ? "Báo sự cố"
                      : item.kind === "INCIDENT_SUPPLEMENTED"
                        ? "Bổ sung phiếu"
                        : item.kind}{" "}
                    · {statuses[item.status] ?? item.status} · {item.attempts}{" "}
                    lần thử
                  </p>
                  <time dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("vi-VN")}
                  </time>
                  {item.lastError && (
                    <p>Lỗi lần gửi gần nhất: {item.lastError}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>Chưa có thông báo sự cố.</p>
          )}
          {(resource.data.total > resource.data.pageSize || page > 1) && (
            <nav className="actions" aria-label="Phân trang thông báo">
              <button
                className="button outline"
                disabled={page <= 1 || busy}
                onClick={() => setPage(page - 1)}
              >
                Thông báo trước
              </button>
              <span>
                Trang {page} · {resource.data.total} thông báo
              </span>
              <button
                className="button outline"
                disabled={
                  page * resource.data.pageSize >= resource.data.total || busy
                }
                onClick={() => setPage(page + 1)}
              >
                Thông báo sau
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
