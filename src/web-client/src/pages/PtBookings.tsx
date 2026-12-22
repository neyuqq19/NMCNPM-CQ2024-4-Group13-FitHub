import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Check, CheckCircle2, QrCode, X } from "lucide-react";
import type {
  CompletionQrDto,
  AppointmentActionResponse,
  AppointmentDto,
  AppointmentPageDto,
  AppointmentStatus,
  AutoNoShowResponse,
  PtSessionOutcome,
  Role,
} from "@fithub/contracts";
import { Badge, Empty, Notice, PageHeading, StatusDropdown } from "../components";
import { useResource } from "../hooks/useResource";
import { fetchFromApi } from "../services/api.service";
import { BrowserQRCodeSvgWriter } from "@zxing/browser";
import "./PtBookings.css";
import { AdminPtBooking } from "./AdminPtBooking";
import { PtCommissions } from "./PtCommissions";

const PT_COMPENSATION_HOURS = 6;
const statusLabel: Record<AppointmentStatus, string> = {
  CONFIRMED: "Đã xác nhận",
  CANCELLED_BY_MEMBER: "Hội viên đã hủy",
  CANCELLED_BY_PT: "PT đã hủy",
  NO_SHOW: "Vắng mặt",
  COMPLETED: "Đã hoàn thành",
};
const statusTone: Record<
  AppointmentStatus,
  "success" | "warning" | "neutral" | "danger"
> = {
  CONFIRMED: "success",
  CANCELLED_BY_MEMBER: "neutral",
  CANCELLED_BY_PT: "warning",
  NO_SHOW: "danger",
  COMPLETED: "neutral",
};
const sessionLabel = {
  HELD: "Đang giữ",
  CONSUMED: "Đã trừ",
  REFUNDED: "Đã hoàn",
} as const;
const outcomeText: Record<PtSessionOutcome, string> = {
  REFUND: "Đã hoàn lại 1 buổi PT cho hội viên.",
  CONSUME: "Đã trừ 1 buổi PT của hội viên.",
  REFUND_WITH_COMPENSATION:
    "Đã hoàn lại 1 buổi PT và cộng đền bù thêm 1 buổi PT cho hội viên.",
};
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const day = (iso: string) => iso.split("-").reverse().join("/");
const range = (a: AppointmentDto) =>
  `${dateTime.format(new Date(a.startTime))} – ${dateTime.format(new Date(a.endTime))}`;

function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : "Không thực hiện được thao tác.";
}

function TrainerCompletionQr({
  appointment,
  wallNow,
  onCompleted,
}: {
  appointment: AppointmentDto;
  wallNow: number;
  onCompleted: (appointment: AppointmentDto) => void;
}) {
  const longEnough =
    Date.parse(appointment.endTime) - Date.parse(appointment.startTime) >=
    3600000;
  const eligible =
    longEnough &&
    appointment.ptSessionState === "HELD" &&
    Date.parse(appointment.endTime) <= wallNow;
  const [challenge, setChallenge] = useState<{
    payload: string;
    manualCode: string;
    deadline: number;
  }>();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const completedRef = useRef(false);
  const onCompletedRef = useRef(onCompleted);
  onCompletedRef.current = onCompleted;
  const now = performance.now();
  const activeChallenge =
    challenge && now < challenge.deadline ? challenge : undefined;
  const payload = activeChallenge?.payload ?? "";
  const graphic = useMemo(
    () =>
      payload
        ? new BrowserQRCodeSvgWriter().write(payload, 220, 220).outerHTML
        : "",
    [payload],
  );
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);
  useEffect(() => {
    if (!open || !challenge || completedRef.current) return;
    let cancelled = false;
    let polling = false;
    async function checkCompleted() {
      if (cancelled || polling || completedRef.current) return;
      polling = true;
      try {
        const res = await fetchFromApi<AppointmentPageDto>(
          `/api/appointments?status=COMPLETED&from=${encodeURIComponent(appointment.workDate)}&to=${encodeURIComponent(appointment.workDate)}&page=1&pageSize=50`,
        );
        if (cancelled || completedRef.current) return;
        const matched = res.items.find(
          (item) => item.id === appointment.id && item.status === "COMPLETED",
        );
        if (matched) {
          completedRef.current = true;
          setOpen(false);
          onCompletedRef.current(matched);
        }
      } catch {
        // Ignore transient background polling errors.
      } finally {
        polling = false;
      }
    }
    const timer = window.setInterval(() => {
      void checkCompleted();
    }, 2000);
    function onFocusOrVisible() {
      if (document.visibilityState === "visible") {
        void checkCompleted();
      }
    }
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [open, challenge, appointment.id, appointment.workDate]);
  async function issue() {
    if (inFlight.current || !eligible) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setCopied(false);
    setChallenge(undefined);
    const requestedAt = performance.now();
    try {
      const qr = await fetchFromApi<CompletionQrDto>(
        `/api/appointments/${appointment.id}/completion-qr`,
        { method: "POST" },
      );
      setChallenge({
        payload: qr.qrPayload,
        manualCode: qr.manualCode,
        deadline:
          requestedAt + Date.parse(qr.expiresAt) - Date.parse(qr.serverNow),
      });
      setOpen(true);
    } catch (e) {
      setError(errorMessage(e));
      setOpen(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function copyManualCode() {
    if (!activeChallenge?.manualCode) return;
    try {
      await navigator.clipboard?.writeText(activeChallenge.manualCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts.
    }
  }
  const ineligibleNote = !longEnough
    ? "Không thể phát QR: ca tập phải đủ ít nhất 60 phút."
    : appointment.ptSessionState !== "HELD"
      ? "Không thể phát QR: buổi PT không còn được giữ."
      : !eligible
        ? `Có thể phát QR từ ${dateTime.format(new Date(appointment.endTime))} ngày ${day(appointment.workDate)}.`
        : "";
  return (
    <div className="pt-qr-trigger-wrap">
      {ineligibleNote && <p className="pt-note">{ineligibleNote}</p>}
      <button
        type="button"
        className="button outline"
        disabled={busy || !eligible}
        onClick={() => {
          if (activeChallenge) setOpen(true);
          else void issue();
        }}
      >
        <QrCode size={16} aria-hidden="true" />
        <span>
          {busy
            ? "Đang tạo mã…"
            : activeChallenge
              ? "Xem mã QR"
              : "Tạo QR xác nhận"}
        </span>
      </button>
      {error && !open && <p role="alert">{error}</p>}
      {open && (
        <div
          className="pt-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            className="panel pt-modal pt-qr-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`pt-qr-title-${appointment.id}`}
          >
            <div className="pt-qr-modal-head">
              <div>
                <h2 id={`pt-qr-title-${appointment.id}`}>
                  QR xác nhận hoàn tất buổi PT
                </h2>
                <p className="pt-note pt-qr-meta">
                  {appointment.code} · {appointment.member.displayName} ·{" "}
                  {day(appointment.workDate)} ({range(appointment)})
                </p>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Đóng hộp thoại QR"
                onClick={() => setOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            {activeChallenge ? (
              <div className="pt-qr-body">
                <div
                  className="pt-qr-svg-frame"
                  role="img"
                  aria-label={`Mã xác nhận lịch ${appointment.code}`}
                  dangerouslySetInnerHTML={{ __html: graphic }}
                />
                <p className="pt-qr-countdown">
                  Còn{" "}
                  <strong>
                    {Math.max(
                      1,
                      Math.ceil((activeChallenge.deadline - now) / 1000),
                    )}
                  </strong>{" "}
                  giây
                </p>
                <div className="pt-manual-code-card">
                  <span className="pt-manual-code-label">
                    Mã nhập thủ công (5 ký tự)
                  </span>
                  <div className="pt-manual-code-row">
                    <code className="pt-manual-code-value">
                      {activeChallenge.manualCode}
                    </code>
                    <button
                      type="button"
                      className="button outline pt-copy-code-btn"
                      onClick={() => void copyManualCode()}
                    >
                      {copied ? (
                        <>
                          <Check size={16} aria-hidden="true" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy size={16} aria-hidden="true" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <p className="pt-qr-waiting" role="status">
                  Đang chờ hội viên quét mã xác nhận…
                </p>
              </div>
            ) : (
              <div className="pt-qr-body">
                {challenge && (
                  <p role="status" className="pt-qr-expired">
                    Mã QR đã hết hạn.
                  </p>
                )}
                {error && <Notice error>{error}</Notice>}
                <button
                  type="button"
                  className="button primary"
                  disabled={busy || !eligible}
                  onClick={() => void issue()}
                >
                  {busy ? "Đang tạo mã…" : "Tạo QR xác nhận"}
                </button>
              </div>
            )}
            <div className="pt-modal-actions">
              <button
                type="button"
                className="button outline"
                onClick={() => setOpen(false)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PtBookingsPage({ role }: { role: Role }) {
  const [commissions, setCommissions] = useState(false);
  const [booking, setBooking] = useState(false);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = new URLSearchParams({ page: String(page), pageSize: "20" });
  if (status) query.set("status", status);
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const qs = query.toString();
  const { data, error, loading, reload } = useResource(
    `pt-bookings:${qs}`,
    () =>
      fetchFromApi<AppointmentPageDto>(
        `/api/appointments${qs ? `?${qs}` : ""}`,
      ),
  );
  const [cancelling, setCancelling] = useState<AppointmentDto | null>(null);
  const [reason, setReason] = useState("");
  const [autoNoShowOpen, setAutoNoShowOpen] = useState(false);
  const [graceMinutes, setGraceMinutes] = useState("30");
  const [autoPreview, setAutoPreview] = useState<AutoNoShowResponse | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoError, setAutoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [bookedToast, setBookedToast] = useState<{
    code: string;
    memberName?: string;
    trainerName?: string;
    timeText?: string;
  } | null>(null);
  const [completedPopup, setCompletedPopup] = useState<AppointmentDto | null>(
    null,
  );
  const [commissionVersion, setCommissionVersion] = useState(0);
  const [failure, setFailure] = useState("");
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!bookedToast) return;
    const timer = window.setTimeout(() => setBookedToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [bookedToast]);

  useEffect(() => {
    if (!completedPopup) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setCompletedPopup(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [completedPopup]);

  useEffect(() => {
    const updateNow = () => setNow(Date.now());
    const timer = window.setInterval(updateNow, 1000);
    document.addEventListener("visibilitychange", updateNow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateNow);
    };
  }, []);

  function openCancellation(appointment: AppointmentDto) {
    setNow(Date.now());
    setReason("");
    setFailure("");
    setCancelling(appointment);
  }

  function closeCancellation() {
    setCancelling(null);
    setReason("");
    setFailure("");
  }

  async function previewAutoNoShow(rawGrace = graceMinutes) {
    const minutes = Number(rawGrace);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
      setAutoError("Thời gian ân hạn phải là số nguyên từ 0 đến 1440 phút.");
      return;
    }
    setAutoBusy(true);
    setAutoError("");
    try {
      const res = await fetchFromApi<AutoNoShowResponse>(
        "/api/appointments/auto-no-show",
        {
          method: "POST",
          body: JSON.stringify({ graceMinutes: minutes, dryRun: true }),
        },
      );
      setAutoPreview(res);
    } catch (e) {
      setAutoError(errorMessage(e));
    } finally {
      setAutoBusy(false);
    }
  }

  function openAutoNoShow() {
    setGraceMinutes("30");
    setAutoPreview(null);
    setAutoError("");
    setAutoNoShowOpen(true);
    void previewAutoNoShow("30");
  }

  async function confirmAutoNoShow() {
    const minutes = Number(graceMinutes);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
      setAutoError("Thời gian ân hạn phải là số nguyên từ 0 đến 1440 phút.");
      return;
    }
    setAutoBusy(true);
    setAutoError("");
    try {
      const res = await fetchFromApi<AutoNoShowResponse>(
        "/api/appointments/auto-no-show",
        {
          method: "POST",
          body: JSON.stringify({ graceMinutes: minutes, dryRun: false }),
        },
      );
      setAutoNoShowOpen(false);
      setAutoPreview(null);
      setMessage(
        `Đã chốt NO_SHOW cho ${res.updatedCount} lịch hẹn quá hạn (bỏ qua ${res.skippedWithCheckIn.length} lịch hội viên đã check-in trong ngày).`,
      );
      reload();
    } catch (e) {
      setAutoError(errorMessage(e));
    } finally {
      setAutoBusy(false);
    }
  }

  async function run(path: string, body?: unknown) {
    setBusy(true);
    setMessage("");
    setFailure("");
    try {
      const res = await fetchFromApi<AppointmentActionResponse>(path, {
        method: "POST",
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      setMessage(
        `${res.appointment.code}: ${res.ptSessionOutcome ? outcomeText[res.ptSessionOutcome] : "Đã cập nhật lịch hẹn."}`,
      );
      setCancelling(null);
      setReason("");
      reload();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const hoursLeft = cancelling
    ? (new Date(cancelling.startTime).getTime() - now) / 3600_000
    : 0;

  return (
    <>
      <PageHeading
        title="Lịch hẹn PT"
        section="Lịch hẹn PT"
        description={
          role === "TRAINER"
            ? "Các buổi tập 1-1 hội viên đã đặt với bạn."
            : "Quản lý lịch hẹn 1-1, xử lý hủy lịch và xác minh hội viên vắng mặt."
        }
        action={
          <div className="pt-modal-actions">
            <button className="button outline" aria-expanded={commissions} aria-controls="pt-commissions" onClick={() => setCommissions(!commissions)}>
              {commissions ? "Ẩn hoa hồng PT" : "Xem hoa hồng PT"}
            </button>
            {role === "ADMIN" && (
              <>
                <button
                  className="button outline"
                  disabled={busy}
                  onClick={openAutoNoShow}
                >
                  Chốt quá hạn (No-show)
                </button>
                <button
                  className="button primary"
                  onClick={() => setBooking(true)}
                >
                  Đặt lịch hộ hội viên
                </button>
              </>
            )}
            <button
              className="button outline"
              disabled={loading}
              onClick={reload}
            >
              Làm mới
            </button>
          </div>
        }
      />
      {message && <Notice>{message}</Notice>}
      {commissions && <PtCommissions role={role} refreshKey={commissionVersion} />}
      {failure && !cancelling && <Notice error>{failure}</Notice>}
      <div className="search-bar pt-filters">
        <StatusDropdown
          ariaLabel="Trạng thái lịch hẹn"
          value={status}
          onChange={(value) => { setStatus(value); setPage(1); }}
          options={[
            { value: "", label: "Tất cả trạng thái" },
            { value: "CONFIRMED", label: statusLabel.CONFIRMED, tone: "success" },
            { value: "COMPLETED", label: statusLabel.COMPLETED, tone: "success" },
            { value: "CANCELLED_BY_PT", label: statusLabel.CANCELLED_BY_PT, tone: "warning" },
            { value: "CANCELLED_BY_MEMBER", label: statusLabel.CANCELLED_BY_MEMBER, tone: "neutral" },
            { value: "NO_SHOW", label: statusLabel.NO_SHOW, tone: "danger" },
          ]}
        />
        <label>
          Từ ngày{" "}
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Đến ngày{" "}
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>
      <section className="panel">
        <h2>Danh sách lịch hẹn</h2>
        {loading ? (
          <p>Đang tải lịch hẹn…</p>
        ) : error || !data ? (
          <Notice error>{error || "Không tải được lịch hẹn."}</Notice>
        ) : data.items.length ? (
          <div className="table-scroll">
            <table className="pt-bookings-table responsive-cards">
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Hội viên</th>
                  <th>PT</th>
                  <th>Ngày</th>
                  <th>Giờ</th>
                  <th>Trạng thái</th>
                  <th>Buổi PT</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => {
                  const started = new Date(a.startTime).getTime() <= now;
                  const ended = new Date(a.endTime).getTime() <= now;
                  const confirmed = a.status === "CONFIRMED";
                  return (
                    <tr key={a.id}>
                      <td data-label="Mã">{a.code}</td>
                      <td data-label="Hội viên">
                        {a.member.displayName}{" "}
                        <small>({a.member.memberCode})</small>
                      </td>
                      <td data-label="PT">{a.trainer.displayName}</td>
                      <td data-label="Ngày">{day(a.workDate)}</td>
                      <td data-label="Giờ">{range(a)}</td>
                      <td data-label="Trạng thái">
                        <Badge tone={statusTone[a.status]}>
                          {statusLabel[a.status]}
                        </Badge>
                        {a.compensationGranted && (
                          <small className="pt-note pt-compensation">
                            Đã đền bù thêm 1 buổi
                          </small>
                        )}
                      </td>
                      <td data-label="Buổi PT">{sessionLabel[a.ptSessionState]}</td>
                      <td data-label="Thao tác" className="cell-actions">
                        <div className="pt-actions">
                          {confirmed && !started && (
                            <button
                              className="button outline"
                              disabled={busy}
                              onClick={() => openCancellation(a)}
                            >
                              PT hủy lịch
                            </button>
                          )}
                          {confirmed && role === "TRAINER" && (
                            <TrainerCompletionQr
                              appointment={a}
                              wallNow={now}
                              onCompleted={(completed) => {
                                setCompletedPopup(completed);
                                setCommissionVersion((v) => v + 1);
                                reload();
                              }}
                            />
                          )}
                          {confirmed && ended && role === "ADMIN" && (
                            <button
                              className="button outline"
                              disabled={busy}
                              onClick={() =>
                                run(`/api/appointments/${a.id}/verify-no-show`)
                              }
                            >
                              Xác minh vắng mặt (NO_SHOW)
                            </button>
                          )}
                          {a.cancelReason && !confirmed && (
                            <span className="pt-cancel-reason">
                              {a.cancelReason}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Chưa có lịch hẹn"
            description="Không có lịch hẹn nào khớp bộ lọc hiện tại."
          />
        )}
        {!loading &&
          !error &&
          data?.page !== undefined &&
          data.pageSize !== undefined && (
            <nav className="pt-modal-actions" aria-label="Phân trang lịch hẹn">
              <button
                className="button outline"
                disabled={data.page <= 1}
                onClick={() => setPage(data.page! - 1)}
              >
                Trang trước
              </button>
              <span>
                Trang {data.page} /{" "}
                {Math.max(1, Math.ceil(data.total / data.pageSize))} ·{" "}
                {data.total} lịch hẹn
              </span>
              <button
                className="button outline"
                disabled={data.page * data.pageSize >= data.total}
                onClick={() => setPage(data.page! + 1)}
              >
                Trang sau
              </button>
            </nav>
          )}
      </section>
      {booking && role === "ADMIN" && (
        <AdminPtBooking
          onClose={() => setBooking(false)}
          onBooked={(result) => {
            setBooking(false);
            setMessage("");
            setBookedToast({
              code: result.appointment.code,
              memberName: result.appointment.member?.displayName,
              trainerName: result.appointment.trainer?.displayName,
              timeText: `${day(result.appointment.workDate)} (${range(result.appointment)})`,
            });
            setPage(1);
            reload();
          }}
        />
      )}
      {completedPopup && (
        <div
          className="pt-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCompletedPopup(null);
          }}
        >
          <div
            className="panel pt-modal pt-complete-success-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pt-complete-success-title"
          >
            <div className="pt-complete-badge" aria-hidden="true">
              <CheckCircle2 size={36} />
            </div>
            <h2 id="pt-complete-success-title">Hoàn tất buổi PT thành công!</h2>
            <p className="pt-complete-subtitle">
              Hội viên {completedPopup.member.displayName} đã xác nhận hoàn
              thành buổi tập. Hoa hồng PT đã được ghi nhận tự động.
            </p>
            <div className="pt-complete-summary">
              <div className="pt-complete-row">
                <span>Mã lịch</span>
                <strong>{completedPopup.code}</strong>
              </div>
              <div className="pt-complete-row">
                <span>Hội viên</span>
                <strong>
                  {completedPopup.member.displayName} (
                  {completedPopup.member.memberCode})
                </strong>
              </div>
              <div className="pt-complete-row">
                <span>Thời gian</span>
                <strong>
                  {day(completedPopup.workDate)} · {range(completedPopup)}
                </strong>
              </div>
              <div className="pt-complete-row">
                <span>Trạng thái</span>
                <strong>Đã hoàn thành · Đã trừ buổi PT</strong>
              </div>
            </div>
            <div className="pt-modal-actions">
              <button
                type="button"
                className="button outline"
                onClick={() => {
                  setCompletedPopup(null);
                  setCommissions(true);
                }}
              >
                Xem hoa hồng PT
              </button>
              <button
                type="button"
                className="button primary"
                onClick={() => setCompletedPopup(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
      {bookedToast && (
        <div
          className="admin-floating-toast is-success"
          role="status"
          aria-live="polite"
        >
          <span className="admin-floating-toast-icon" aria-hidden="true">
            <CheckCircle2 size={20} />
          </span>
          <div className="admin-floating-toast-content">
            <strong>Đăng ký lịch PT thành công!</strong>
            <p>
              Mã lịch {bookedToast.code} — Đã đặt lịch hộ{" "}
              {bookedToast.memberName || "hội viên"} với PT{" "}
              {bookedToast.trainerName || ""}
              {bookedToast.timeText ? ` (${bookedToast.timeText})` : ""} và giữ
              1 buổi PT.
            </p>
          </div>
          <button
            type="button"
            className="admin-floating-toast-close"
            aria-label="Đóng thông báo"
            onClick={() => setBookedToast(null)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {autoNoShowOpen && role === "ADMIN" && (
        <div className="pt-modal-backdrop">
          <div
            className="panel pt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pt-auto-noshow-title"
          >
            <h2 id="pt-auto-noshow-title">Chốt quá hạn (No-show) hàng loạt</h2>
            <p>
              Các lịch đã xác nhận quá giờ kết thúc cộng thời gian ân hạn sẽ
              được chuyển sang Vắng mặt (bỏ qua hội viên đã check-in trong ngày).
            </p>
            {autoError && <Notice error>{autoError}</Notice>}
            <label className="field">
              Thời gian ân hạn (phút)
              <input
                type="number"
                min={0}
                max={1440}
                value={graceMinutes}
                onChange={(e) => {
                  setGraceMinutes(e.target.value);
                  setAutoPreview(null);
                  setAutoError("");
                }}
              />
            </label>
            {autoBusy && !autoPreview && <Notice>Đang kiểm tra lịch quá hạn…</Notice>}
            {autoPreview && (
              <Notice>
                Dự kiến chốt <strong>{autoPreview.updatedCount}</strong> lịch quá
                hạn (bỏ qua <strong>{autoPreview.skippedWithCheckIn.length}</strong>{" "}
                lịch đã check-in).
              </Notice>
            )}
            <div className="pt-modal-actions">
              <button
                className="button outline"
                disabled={autoBusy}
                onClick={() => setAutoNoShowOpen(false)}
              >
                Đóng
              </button>
              <button
                className="button outline"
                disabled={autoBusy}
                onClick={() => void previewAutoNoShow()}
              >
                Kiểm tra lại
              </button>
              <button
                className="button primary"
                disabled={autoBusy || !autoPreview || autoPreview.updatedCount === 0}
                onClick={() => void confirmAutoNoShow()}
              >
                Xác nhận chốt NO_SHOW
              </button>
            </div>
          </div>
        </div>
      )}
      {cancelling && (
        <div className="pt-modal-backdrop">
          <div
            className="panel pt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pt-cancel-title"
          >
            <h2 id="pt-cancel-title">
              Hủy lịch {cancelling.code} · {cancelling.member.displayName}
            </h2>
            <p>
              {day(cancelling.workDate)} · {range(cancelling)}
            </p>
            {hoursLeft <= 0 ? (
              <Notice error>Buổi tập đã bắt đầu, không thể hủy lịch.</Notice>
            ) : hoursLeft < PT_COMPENSATION_HOURS ? (
              <Notice error>
                Hủy lịch sát giờ (&lt; 6 tiếng): hội viên sẽ được hoàn lại buổi
                tập và được cộng đền bù thêm +1 buổi PT.
              </Notice>
            ) : (
              <Notice>Hội viên sẽ được hoàn lại 1 buổi PT.</Notice>
            )}
            {failure && <Notice error>{failure}</Notice>}
            <label className="field">
              Lý do hủy (bắt buộc)
              <textarea
                value={reason}
                maxLength={500}
                rows={3}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <div className="pt-modal-actions">
              <button
                className="button outline"
                disabled={busy}
                onClick={closeCancellation}
              >
                Đóng
              </button>
              <button
                className="button primary"
                disabled={busy || !reason.trim() || hoursLeft <= 0}
                onClick={() =>
                  run(`/api/appointments/${cancelling.id}/cancel-by-pt`, {
                    reason: reason.trim(),
                  })
                }
              >
                Xác nhận hủy lịch
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
