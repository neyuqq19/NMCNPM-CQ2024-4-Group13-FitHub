import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, Bell, ChevronRight, X } from "lucide-react";
import type {
  EquipmentIncidentType,
  IncidentPageDto,
  ReportedIncidentDto,
} from "@fithub/contracts";
import { fetchFromApi } from "../services/api.service";

const DISMISSED_KEY = "fithub_dismissed_incident_toasts";
const POLL_INTERVAL_MS = 5000;
const RECENT_WINDOW_MS = 120_000;
const TOAST_AUTO_DISMISS_MS = 15_000;

const typeLabels: Record<EquipmentIncidentType, string> = {
  DAMAGE: "Hư hỏng",
  ELECTRICAL: "Sự cố điện",
  NOISE: "Tiếng ồn",
  OTHER: "Khác",
};

function getIncidentTypeLabel(type: EquipmentIncidentType | null) {
  return type ? typeLabels[type] : "Chưa phân loại";
}

function readDismissedIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function addDismissedId(id: string) {
  try {
    const ids = readDismissedIds();
    ids.add(id);
    const trimmed = [...ids].slice(-50);
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export function AdminIncidentAlerts() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [incidents, setIncidents] = useState<ReportedIncidentDto[]>([]);
  const [openTotal, setOpenTotal] = useState(0);
  const [toast, setToast] = useState<{
    latest: ReportedIncidentDto;
    count: number;
  } | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);
  const inFlightRef = useRef(false);

  const clearToastTimer = useCallback(() => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  const showToast = useCallback(
    (latest: ReportedIncidentDto, count: number) => {
      clearToastTimer();
      setToast({ latest, count });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = undefined;
      }, TOAST_AUTO_DISMISS_MS);
    },
    [clearToastTimer],
  );

  const dismissToast = useCallback(
    (incidentId?: string) => {
      clearToastTimer();
      if (incidentId) addDismissedId(incidentId);
      setToast(null);
    },
    [clearToastTimer],
  );

  const pollIncidents = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const data = await fetchFromApi<IncidentPageDto>(
        "/api/incidents?status=OPEN&page=1&pageSize=10",
      );
      const items = data.items ?? [];
      setIncidents(items);
      setOpenTotal(data.total ?? items.length);

      if (!initializedRef.current) {
        for (const item of items) {
          seenIdsRef.current.add(item.id);
        }
        initializedRef.current = true;

        const newest = items[0];
        if (newest) {
          const age = Date.now() - Date.parse(newest.reportedAt);
          const dismissed = readDismissedIds();
          if (age >= 0 && age <= RECENT_WINDOW_MS && !dismissed.has(newest.id)) {
            showToast(newest, 1);
          }
        }
        return;
      }

      const fresh = items.filter((item) => !seenIdsRef.current.has(item.id));
      for (const item of items) {
        seenIdsRef.current.add(item.id);
      }
      if (fresh.length > 0) {
        showToast(fresh[0], fresh.length);
      }
    } catch {
      // Ignore silent background polling errors without crashing UI.
    } finally {
      inFlightRef.current = false;
    }
  }, [showToast]);

  useEffect(() => {
    void pollIncidents();
  }, [pollIncidents, location.pathname]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void pollIncidents();
    }, POLL_INTERVAL_MS);

    function handleFocus() {
      void pollIncidents();
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void pollIncidents();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearToastTimer();
    };
  }, [pollIncidents, clearToastTimer]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function openIncident(id: string) {
    setOpen(false);
    dismissToast(id);
    navigate(`/equipments/incidents?id=${encodeURIComponent(id)}`);
  }

  return (
    <>
      <div className="incident-bell-wrap" ref={wrapRef}>
        <button
          type="button"
          className={`icon-button incident-bell-button${openTotal > 0 ? " has-alerts" : ""}`}
          aria-label="Thông báo sự cố thiết bị"
          aria-expanded={open}
          title={
            openTotal > 0
              ? `${openTotal} báo cáo máy tập bị hư đang mở`
              : "Thông báo sự cố thiết bị"
          }
          onClick={() => {
            setOpen((prev) => {
              const next = !prev;
              if (next) void pollIncidents();
              return next;
            });
          }}
        >
          <Bell size={20} aria-hidden="true" />
          {openTotal > 0 && (
            <span className="incident-bell-badge">
              {openTotal > 9 ? "9+" : openTotal}
            </span>
          )}
        </button>
        {open && (
          <div
            className="incident-bell-popover"
            role="region"
            aria-label="Danh sách báo cáo máy tập bị hư"
          >
            <div className="incident-bell-header">
              <strong>Thông báo máy tập bị hư</strong>
              <span className="incident-bell-pill">{openTotal} đang mở</span>
            </div>
            {incidents.length > 0 ? (
              <div className="incident-bell-list">
                {incidents.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="incident-bell-item"
                    onClick={() => openIncident(item.id)}
                  >
                    <span className="incident-bell-item-icon" aria-hidden="true">
                      <AlertTriangle size={16} />
                    </span>
                    <span className="incident-bell-item-body">
                      <strong>
                        Mới có báo cáo máy {item.equipmentName} ({item.equipmentCode}) bị hư
                      </strong>
                      <small>
                        {getIncidentTypeLabel(item.incidentType)} ·{" "}
                        {new Date(item.reportedAt).toLocaleString("vi-VN")}
                      </small>
                      {item.description && (
                        <span className="incident-bell-item-desc">
                          {item.description}
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      size={16}
                      className="incident-bell-item-arrow"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="incident-bell-empty">
                Hiện không có báo cáo máy tập bị hư nào đang mở.
              </p>
            )}
            <button
              type="button"
              className="incident-bell-footer"
              onClick={() => {
                setOpen(false);
                navigate("/equipments/incidents");
              }}
            >
              Xem tất cả sự cố
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div
          className="admin-floating-toast is-warning"
          role="status"
          aria-live="polite"
        >
          <span className="admin-floating-toast-icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </span>
          <div className="admin-floating-toast-content">
            <strong>Có báo cáo máy tập bị hư mới!</strong>
            <p>
              {toast.count === 1
                ? `Mới có 1 người báo cáo máy ${toast.latest.equipmentName} (${toast.latest.equipmentCode}) bị hư — ${getIncidentTypeLabel(toast.latest.incidentType)}.`
                : `Mới có ${toast.count} báo cáo máy tập bị hư — mới nhất: ${toast.latest.equipmentName} (${toast.latest.equipmentCode}).`}
            </p>
            {toast.latest.description && (
              <p className="admin-floating-toast-meta">
                {toast.latest.description}
              </p>
            )}
            <div className="admin-floating-toast-actions">
              <button
                type="button"
                className="button primary"
                onClick={() => openIncident(toast.latest.id)}
              >
                Xem phiếu sự cố
              </button>
              <button
                type="button"
                className="button outline"
                onClick={() => dismissToast(toast.latest.id)}
              >
                Đóng
              </button>
            </div>
          </div>
          <button
            type="button"
            className="admin-floating-toast-close"
            aria-label="Đóng thông báo"
            onClick={() => dismissToast(toast.latest.id)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
