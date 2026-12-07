import { useEffect, useMemo, useState } from "react";
import type { CurrentUser, OperationsReportDto, ReportMetric } from "@fithub/contracts";
import { ApiError, getOperationsReport } from "../services/api.service";
import { Notice, PageHeading } from "../components";
import "./OperationsReport.css";

type OperationsReportBucket = OperationsReportDto["period"]["bucket"];
type Filters = { from: string; to: string; bucket: OperationsReportBucket };

function todayVN() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (key: string) => parts.find((item) => item.type === key)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function defaultFilters(): Filters {
  const to = todayVN();
  const fromDate = new Date(`${to}T00:00:00.000Z`);
  fromDate.setUTCDate(fromDate.getUTCDate() - 29);
  return { from: fromDate.toISOString().slice(0, 10), to, bucket: "DAY" };
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function dateTime(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(d);
}

function formatBucketLabel(value: string) {
  if (!value) return "Chưa cập nhật";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
  }
  if (/^\d{4}-\d{2}$/.test(value)) {
    const [y, m] = value.split("-");
    return `${m}/${y}`;
  }
  return value;
}

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const numberFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const percentFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 20 });

function formatVnd(value: string) {
  try {
    return /^-?\d+$/.test(value.trim())
      ? vndFormatter.format(BigInt(value.trim()))
      : vndFormatter.format(Number(value));
  } catch {
    return `${value} ₫`;
  }
}

const bucketLabel: Record<OperationsReportBucket, string> = {
  DAY: "Theo ngày",
  MONTH: "Theo tháng",
  YEAR: "Theo năm",
};

const statusLabel: Record<string, string> = {
  CURRENT: "Hiện tại",
  INSUFFICIENT_HISTORY: "Chưa đủ dữ liệu",
};

const reasonLabel: Record<string, string> = {
  NO_REFUND_LEDGER: "Chưa có sổ hoàn tiền",
  NO_SLOT_STATUS_HISTORY: "Chưa có lịch sử trạng thái ca PT",
  NO_MEMBERSHIP_STATUS_HISTORY: "Chưa có lịch sử biến động gói tập",
};

function MetricValue({
  metric,
  kind = "number",
}: {
  metric: ReportMetric<string> | ReportMetric<number>;
  kind?: "money" | "number" | "percent";
}) {
  if (metric.dataStatus !== "CURRENT" || metric.value === null) {
    return (
      <span className="report-no-data">
        Chưa đủ dữ liệu
        {metric.reason ? ` (${reasonLabel[metric.reason] ?? metric.reason})` : ""}
      </span>
    );
  }
  if (kind === "money") return <>{formatVnd(String(metric.value))}</>;
  if (kind === "percent") return <>{`${percentFormatter.format(Number(metric.value))}%`}</>;
  return <>{numberFormatter.format(Number(metric.value))}</>;
}

function SourceStatuses({ report }: { report: OperationsReportDto }) {
  const entries: { label: string; status: ReportMetric<unknown>["dataStatus"] }[] = [
    { label: "Thu tiền", status: report.metrics.collectedVnd.dataStatus },
    { label: "Hoàn tiền", status: report.metrics.refundedVnd.dataStatus },
    { label: "Lịch PT", status: report.metrics.ptUtilization.dataStatus },
    { label: "Hội viên", status: report.metrics.newMembers.dataStatus },
    { label: "Churn / Duy trì", status: report.metrics.churn.dataStatus },
    { label: "Check-in", status: report.metrics.checkIns.dataStatus },
  ];
  return (
    <div className="report-source-status" aria-label="Trạng thái nguồn dữ liệu">
      {entries.map((entry) => (
        <span
          key={entry.label}
          className={`source-badge status-${entry.status.toLowerCase()}`}
        >
          <span>{entry.label}</span>
          <strong>{statusLabel[entry.status] ?? entry.status}</strong>
        </span>
      ))}
    </div>
  );
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportReportCsv(report: OperationsReportDto) {
  const metricValue = (m: ReportMetric<string> | ReportMetric<number>) =>
    m.dataStatus === "CURRENT" && m.value !== null
      ? m.value
      : `Chưa đủ dữ liệu${m.reason ? ` (${m.reason})` : ""}`;
  const rows: unknown[][] = [
    ["Báo cáo vận hành FitHub"],
    ["Từ ngày", report.period.from, "Đến ngày", report.period.to],
    ["Nhóm thời gian", report.period.bucket],
    ["Cập nhật lúc", report.asOf],
    [],
    ["Chỉ số", "Giá trị"],
    ["Thu tiền (VND)", metricValue(report.metrics.collectedVnd)],
    ["Hoàn tiền (VND)", metricValue(report.metrics.refundedVnd)],
    ["Thu ròng (VND)", metricValue(report.metrics.netCollectedVnd)],
    ["Hội viên mới", metricValue(report.metrics.newMembers)],
    ["Khách mua gói lần đầu", metricValue(report.metrics.firstTimePurchasers)],
    ["Check-in", metricValue(report.metrics.checkIns)],
    ["Tỷ lệ sử dụng PT", metricValue(report.metrics.ptUtilization)],
    ["Churn", metricValue(report.metrics.churn)],
    ["Duy trì", metricValue(report.metrics.retention)],
    [],
    ["Chuỗi thời gian"],
    ["Kỳ", "Thu tiền (VND)", "Hội viên mới", "Mua gói lần đầu", "Check-in"],
    ...report.series.map((p) => [
      p.bucket,
      p.collectedVnd,
      p.newMembers,
      p.firstTimePurchasers,
      p.checkIns,
    ]),
    [],
    ["Check-in theo giờ"],
    ["Giờ", "Số lượt"],
    ...report.checkInsByHour.map((p) => [p.hour, p.count]),
  ];
  const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `bao-cao-van-hanh_${report.period.from}_${report.period.to}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function OperationsReport({ user }: { user: CurrentUser }) {
  const permitted =
    user.role === "ADMIN" && !!user.capabilities?.includes("REPORTS_VIEW");
  const [draft, setDraft] = useState<Filters>(defaultFilters);
  const [applied, setApplied] = useState<Filters>(defaultFilters);
  const [rangeError, setRangeError] = useState("");
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<OperationsReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(!permitted);
  const [activeBucketIndex, setActiveBucketIndex] = useState<number | null>(null);
  const [activeHourIndex, setActiveHourIndex] = useState<number | null>(null);
  const query = useMemo(() => applied, [applied.from, applied.to, applied.bucket]);

  useEffect(() => {
    if (!permitted) {
      setReport(null);
      setForbidden(true);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setForbidden(false);
    setReport(null);
    setActiveBucketIndex(null);
    setActiveHourIndex(null);
    getOperationsReport(query, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setReport(value);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 403) {
          setReport(null);
          setForbidden(true);
          setError("Bạn không có quyền xem báo cáo vận hành.");
        } else if (reason instanceof ApiError && reason.status === 404) {
          setError("API báo cáo vận hành chưa được tích hợp trên máy chủ (404).");
        } else if (reason instanceof ApiError && reason.status === 400) {
          setError(reason.body.message || "Tham số báo cáo không hợp lệ.");
        } else {
          setError(reason instanceof Error ? reason.message : "Không tải được báo cáo vận hành.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [permitted, query, revision]);

  function apply() {
    if (!validDate(draft.from) || !validDate(draft.to)) {
      setRangeError("Nhập ngày hợp lệ.");
      return;
    }
    if (draft.from > draft.to) {
      setRangeError("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.");
      return;
    }
    setRangeError("");
    setApplied({ ...draft });
  }

  function reset() {
    const value = defaultFilters();
    setDraft(value);
    setApplied(value);
    setRangeError("");
  }

  if (forbidden) {
    return (
      <div className="operations-report">
        <PageHeading section="Báo cáo" title="Báo cáo vận hành" />
        <section className="report-panel">
          <Notice error>{error || "Tài khoản hiện tại không có quyền REPORTS_VIEW."}</Notice>
        </section>
      </div>
    );
  }

  const series = report?.series ?? [];
  const revenueMax = Math.max(
    1,
    ...series.map((point) => {
      const n = Number(point.collectedVnd);
      return Number.isFinite(n) ? n : 0;
    }),
  );
  const hourly = report?.checkInsByHour ?? [];
  const hourMax = Math.max(1, ...hourly.map((point) => point.count));

  return (
    <div className="operations-report">
      <PageHeading
        section="Báo cáo quản trị"
        title="Báo cáo vận hành"
        description="Theo dõi thu tiền, lịch PT, hội viên và giờ check-in theo dữ liệu máy chủ."
      />
      <section className="report-panel report-filters" aria-label="Bộ lọc báo cáo">
        <label>
          Từ ngày
          <input
            type="date"
            value={draft.from}
            onChange={(e) => setDraft((value) => ({ ...value, from: e.target.value }))}
          />
        </label>
        <label>
          Đến ngày
          <input
            type="date"
            value={draft.to}
            onChange={(e) => setDraft((value) => ({ ...value, to: e.target.value }))}
          />
        </label>
        <label>
          Nhóm thời gian
          <select
            value={draft.bucket}
            onChange={(e) =>
              setDraft((value) => ({ ...value, bucket: e.target.value as OperationsReportBucket }))
            }
          >
            <option value="DAY">Ngày</option>
            <option value="MONTH">Tháng</option>
            <option value="YEAR">Năm</option>
          </select>
        </label>
        <div className="report-filter-actions">
          <button className="button primary" onClick={apply}>
            Áp dụng
          </button>
          <button className="button outline" onClick={reset}>
            Đặt lại kỳ
          </button>
          <button
            className="button outline"
            disabled={!report || loading}
            onClick={() => report && exportReportCsv(report)}
          >
            Xuất CSV
          </button>
        </div>
        {rangeError && (
          <p className="report-error" role="alert">
            {rangeError}
          </p>
        )}
      </section>

      {loading && (
        <section className="report-panel" role="status">
          Đang tải báo cáo…
        </section>
      )}
      {!loading && error && (
        <section className="report-panel">
          <Notice error>{error}</Notice>
          <button className="button outline" onClick={() => setRevision((value) => value + 1)}>
            Thử lại
          </button>
        </section>
      )}

      {report && !loading && (
        <>
          <section className="report-panel report-meta">
            <div>
              <strong>Kỳ báo cáo</strong>
              <span>
                {formatBucketLabel(report.period.from)} – {formatBucketLabel(report.period.to)} ·{" "}
                {bucketLabel[report.period.bucket] ?? report.period.bucket}
              </span>
            </div>
            <div>
              <strong>Cập nhật lúc</strong>
              <span>
                {dateTime(report.asOf)} ({report.period.timeZone})
              </span>
            </div>
            <SourceStatuses report={report} />
            {report.provisional && (
              <p className="report-provisional" role="status">
                Kỳ báo cáo chưa kết thúc; số liệu đang ở trạng thái tạm tính.
              </p>
            )}
          </section>

          <section className="report-finance-grid" aria-label="Tóm tắt thu và hoàn tiền">
            {(
              [
                ["Đã thu", report.metrics.collectedVnd],
                ["Đã hoàn", report.metrics.refundedVnd],
                ["Thu ròng", report.metrics.netCollectedVnd],
              ] as [string, ReportMetric<string>][]
            ).map(([label, metric]) => (
              <article className="report-panel finance-card" key={label}>
                <span>{label}</span>
                <strong>
                  <MetricValue metric={metric} kind="money" />
                </strong>
                <small>VND · từ nguồn thanh toán</small>
              </article>
            ))}
          </section>

          <section className="report-panel">
            <div className="report-section-heading">
              <div>
                <h2>Thu tiền và hoạt động theo kỳ</h2>
                <p>Số liệu tổng hợp từng bucket theo múi giờ Việt Nam do máy chủ cung cấp.</p>
              </div>
            </div>
            {series.length ? (
              <div className="revenue-chart" role="group" aria-label="Biểu đồ thu tiền theo kỳ">
                {series.map((point, index) => {
                  const collectedNum = Number(point.collectedVnd);
                  const ratio =
                    Number.isFinite(collectedNum) && collectedNum > 0
                      ? Math.max(2, (collectedNum / revenueMax) * 100)
                      : 1;
                  return (
                    <div className="revenue-row" key={`${point.bucket}-${index}`}>
                      <span className="revenue-label">{formatBucketLabel(point.bucket)}</span>
                      <div className="revenue-series">
                        <div className="bar-line">
                          <span>Thu</span>
                          <button
                            type="button"
                            className="revenue-bar collected-bar"
                            style={{ width: `${ratio}%` }}
                            aria-label={`${formatBucketLabel(point.bucket)} đã thu ${formatVnd(point.collectedVnd)}`}
                            onFocus={() => setActiveBucketIndex(index)}
                            onBlur={() => setActiveBucketIndex(null)}
                            onMouseEnter={() => setActiveBucketIndex(index)}
                            onMouseLeave={() => setActiveBucketIndex(null)}
                          >
                            {activeBucketIndex === index && (
                              <span className="chart-tooltip">
                                {formatBucketLabel(point.bucket)} · Thu {formatVnd(point.collectedVnd)} ·{" "}
                                {point.checkIns} check-in
                              </span>
                            )}
                          </button>
                          <strong>{formatVnd(point.collectedVnd)}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="report-no-data">Chưa có bucket dữ liệu.</p>
            )}
            <div className="report-legend">
              <span>
                <i className="legend-collected" /> Đã thu (VND)
              </span>
            </div>
            <details className="report-details">
              <summary>Bảng dữ liệu theo kỳ</summary>
              <DataTable
                headers={["Kỳ", "Đã thu", "Hội viên mới", "Mua lần đầu", "Check-in"]}
                rows={series.map((point) => [
                  formatBucketLabel(point.bucket),
                  formatVnd(point.collectedVnd),
                  numberFormatter.format(point.newMembers),
                  numberFormatter.format(point.firstTimePurchasers),
                  numberFormatter.format(point.checkIns),
                ])}
              />
            </details>
          </section>

          <div className="report-two-columns">
            <section className="report-panel">
              <h2>Hiệu suất PT</h2>
              <p className="report-definition">
                Chỉ số do máy chủ tính khi có đủ lịch sử trạng thái ca tập PT.
              </p>
              <div className="report-stat-grid">
                <div className="report-stat">
                  <span>Tỷ lệ sử dụng ca PT</span>
                  <strong>
                    <MetricValue metric={report.metrics.ptUtilization} kind="percent" />
                  </strong>
                </div>
              </div>
            </section>

            <section className="report-panel">
              <h2>Hội viên &amp; Check-in</h2>
              <div className="report-stat-grid">
                {(
                  [
                    ["Hồ sơ hội viên mới", report.metrics.newMembers, "number"],
                    ["Người mua lần đầu", report.metrics.firstTimePurchasers, "number"],
                    ["Lượt check-in", report.metrics.checkIns, "number"],
                    ["Churn", report.metrics.churn, "percent"],
                    ["Tỷ lệ duy trì", report.metrics.retention, "percent"],
                  ] as [string, ReportMetric<number>, "number" | "percent"][]
                ).map(([label, metric, kind]) => (
                  <div className="report-stat" key={label}>
                    <span>{label}</span>
                    <strong>
                      <MetricValue metric={metric} kind={kind} />
                    </strong>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="report-panel">
            <h2>Giờ cao điểm check-in</h2>
            <p className="report-definition">
              Giờ Việt Nam (Asia/Ho_Chi_Minh); chỉ tính lượt vào đã xác nhận.
            </p>
            {report.metrics.checkIns.dataStatus !== "CURRENT" ? (
              <p className="report-no-data">Nguồn check-in chưa đủ lịch sử.</p>
            ) : hourly.length ? (
              <div
                className="hour-chart"
                role="group"
                aria-label="Biểu đồ lượt check-in theo giờ Việt Nam"
              >
                {hourly.map((point, index) => {
                  const hourLabel = String(point.hour).padStart(2, "0");
                  return (
                    <button
                      key={`${point.hour}-${index}`}
                      className="hour-column"
                      type="button"
                      aria-label={`${hourLabel}:00, ${point.count} lượt check-in`}
                      onFocus={() => setActiveHourIndex(index)}
                      onBlur={() => setActiveHourIndex(null)}
                    >
                      <span
                        className="hour-bar"
                        style={{ height: `${Math.max(2, (point.count / hourMax) * 100)}%` }}
                      >
                        {activeHourIndex === index && (
                          <span className="chart-tooltip">
                            {hourLabel}:00 · {point.count} lượt
                          </span>
                        )}
                      </span>
                      <span>{hourLabel}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="report-no-data">Chưa có dữ liệu theo giờ.</p>
            )}
            <details className="report-details">
              <summary>Bảng dữ liệu check-in theo giờ</summary>
              <DataTable
                headers={["Thời gian (giờ VN)", "Lượt vào hợp lệ"]}
                rows={hourly.map((point) => [
                  `${String(point.hour).padStart(2, "0")}:00`,
                  String(point.count),
                ])}
              />
            </details>
          </section>
        </>
      )}
    </div>
  );
}

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="report-table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
