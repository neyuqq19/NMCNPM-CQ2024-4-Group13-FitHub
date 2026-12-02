import { useEffect, useMemo, useState } from "react";
import type { CurrentUser, Pa5FrontendProposed } from "@fithub/contracts";
type OperationsReportBucket = Pa5FrontendProposed.OperationsReportBucket;
type OperationsReportDto = Pa5FrontendProposed.OperationsReportDto;
import { ApiError, getOperationsReport } from "../services/api.service";
import { Notice, PageHeading } from "../components";
import "./OperationsReport.css";

type Filters = { from: string; to: string; bucket: OperationsReportBucket };
function todayVN() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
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
  return Number.isNaN(d.getTime()) ? value : new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(d);
}
function reportDate(value: string) {
  if (!value) return "Chưa cập nhật";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(parsed);
}
function hourVN(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value.slice(11, 13) || value.slice(0, 2) : new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).format(parsed);
}
const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 20 });
const statusLabel: Record<string, string> = { CURRENT: "Hiện tại", DELAYED: "Chậm cập nhật", INSUFFICIENT_HISTORY: "Chưa đủ dữ liệu" };

function Value({ value, unavailable = false, money = false }: { value: number | null; unavailable?: boolean; money?: boolean }) {
  if (unavailable || value === null) return <span className="report-no-data">Chưa đủ dữ liệu</span>;
  return <>{money ? vnd.format(value) : number.format(value)}</>;
}
function SourceStatuses({ report }: { report: OperationsReportDto }) {
  const names: Record<keyof OperationsReportDto["dataStatus"], string> = { payments: "Thanh toán", appointments: "Lịch PT", memberships: "Hội viên", checkIns: "Check-in" };
  return <div className="report-source-status" aria-label="Trạng thái nguồn dữ liệu">{(Object.entries(report.dataStatus) as [keyof OperationsReportDto["dataStatus"], OperationsReportDto["dataStatus"][keyof OperationsReportDto["dataStatus"]]][]).map(([key, value]) => <span key={key} className={`source-badge status-${value.toLowerCase()}`}><span>{names[key]}</span><strong>{statusLabel[value]}</strong></span>)}</div>;
}

export function OperationsReport({ user }: { user: CurrentUser }) {
  const permitted = user.role === "ADMIN" && (user.capabilities === undefined || user.capabilities.includes("REPORTS_VIEW"));
  const [draft, setDraft] = useState<Filters>(defaultFilters);
  const [applied, setApplied] = useState<Filters>(defaultFilters);
  const [rangeError, setRangeError] = useState("");
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<OperationsReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(!permitted);
  const [activeRevenue, setActiveRevenue] = useState<{ index: number; kind: "collected" | "refunded" } | null>(null);
  const [activeHourIndex, setActiveHourIndex] = useState<number | null>(null);
  const query = useMemo(() => applied, [applied.from, applied.to, applied.bucket]);

  useEffect(() => {
    if (!permitted) { setReport(null); setForbidden(true); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true); setError(""); setForbidden(false); setReport(null); setActiveRevenue(null); setActiveHourIndex(null);
    getOperationsReport(query, controller.signal).then((value) => {
      if (!controller.signal.aborted) setReport(value);
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && reason.status === 403) {
        setReport(null); setForbidden(true); setError("Bạn không có quyền xem báo cáo vận hành.");
      } else if (reason instanceof ApiError && reason.status === 404) {
        setError("API báo cáo vận hành chưa được tích hợp trên máy chủ (404).");
      } else if (reason instanceof ApiError && (reason.body.code === "INVALID_RANGE" || reason.body.code === "INVALID_BUCKET")) {
        setError(reason.body.message);
      } else setError(reason instanceof Error ? reason.message : "Không tải được báo cáo vận hành.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [permitted, query, revision]);

  function apply() {
    if (!validDate(draft.from) || !validDate(draft.to)) { setRangeError("Nhập ngày hợp lệ."); return; }
    if (draft.from > draft.to) { setRangeError("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc."); return; }
    setRangeError(""); setApplied({ ...draft });
  }
  function reset() {
    const value = defaultFilters(); setDraft(value); setApplied(value); setRangeError("");
  }

  if (forbidden) return <div className="operations-report"><PageHeading section="Báo cáo" title="Báo cáo vận hành" /><section className="report-panel"><Notice error>{error || "Tài khoản hiện tại không có quyền REPORTS_VIEW."}</Notice></section></div>;
  const paymentInsufficient = report?.dataStatus.payments === "INSUFFICIENT_HISTORY";
  const appointmentInsufficient = report?.dataStatus.appointments === "INSUFFICIENT_HISTORY";
  const memberInsufficient = report?.dataStatus.memberships === "INSUFFICIENT_HISTORY";
  const checkInInsufficient = report?.dataStatus.checkIns === "INSUFFICIENT_HISTORY";
  const values = report?.collections.series ?? [];
  const revenueMax = Math.max(1, ...values.flatMap((point) => [point.collected ?? 0, point.refunded ?? 0]));
  const hourly = report?.checkInsByTime ?? [];
  const hourMax = Math.max(1, ...hourly.map((point) => point.count));
  const delayed = report ? Object.values(report.dataStatus).some((status) => status === "DELAYED") : false;

  return <div className="operations-report">
    <PageHeading section="Báo cáo quản trị" title="Báo cáo vận hành" description="Theo dõi thu tiền, lịch PT, hội viên và giờ check-in theo dữ liệu máy chủ." />
    <section className="report-panel report-filters" aria-label="Bộ lọc báo cáo">
      <label>Từ ngày<input type="date" value={draft.from} onChange={(e) => setDraft((value) => ({ ...value, from: e.target.value }))} /></label>
      <label>Đến ngày<input type="date" value={draft.to} onChange={(e) => setDraft((value) => ({ ...value, to: e.target.value }))} /></label>
      <label>Nhóm thời gian<select value={draft.bucket} onChange={(e) => setDraft((value) => ({ ...value, bucket: e.target.value as OperationsReportBucket }))}><option value="DAY">Ngày</option><option value="MONTH">Tháng</option><option value="YEAR">Năm</option></select></label>
      <div className="report-filter-actions"><button className="button primary" onClick={apply}>Áp dụng</button><button className="button outline" onClick={reset}>Đặt lại kỳ</button></div>
      {rangeError && <p className="report-error" role="alert">{rangeError}</p>}
    </section>
    {loading && <section className="report-panel" role="status">Đang tải báo cáo…</section>}
    {!loading && error && <section className="report-panel"><Notice error>{error}</Notice><button className="button outline" onClick={() => setRevision((value) => value + 1)}>Thử lại</button></section>}
    {report && !loading && <>
      <section className="report-panel report-meta"><div><strong>Kỳ báo cáo</strong><span>{reportDate(report.period.from)} – {reportDate(report.period.to)} · {report.period.bucket}</span></div><div><strong>Cập nhật lúc</strong><span>{dateTime(report.asOf)} ({report.period.timeZone})</span></div><SourceStatuses report={report} />{delayed && <p className="report-delayed" role="status">Một hoặc nhiều nguồn dữ liệu cập nhật chậm. Các chỉ số có thể chưa phản ánh giao dịch mới nhất.</p>}</section>
      <section className="report-finance-grid" aria-label="Tóm tắt thu và hoàn tiền">
        {[ ["Đã thu", report.collections.collected], ["Đã hoàn", report.collections.refunded], ["Thu ròng", report.collections.netCollected] ].map(([label, value]) => <article className="report-panel finance-card" key={String(label)}><span>{label}</span><strong><Value value={value as number | null} unavailable={paymentInsufficient} money /></strong><small>VND · từ nguồn thanh toán</small></article>)}
      </section>
      <section className="report-panel"><div className="report-section-heading"><div><h2>Thu và hoàn theo kỳ</h2><p>Giá trị từng bucket do máy chủ cung cấp.</p></div></div>
        {paymentInsufficient ? (
          <p className="report-no-data">Chưa đủ dữ liệu giao dịch trong kỳ.</p>
        ) : values.length ? (
          <div className="revenue-chart" role="group" aria-label="Biểu đồ thu và hoàn tiền theo kỳ">
            {values.map((point, index) => (
              <div className="revenue-row" key={`${point.periodStart}-${index}`}>
                <span className="revenue-label">{reportDate(point.periodStart)}</span>
                <div className="revenue-series">
                  <div className="bar-line">
                    <span>Thu</span>
                    <button type="button" className="revenue-bar collected-bar" style={{ width: point.collected == null ? "2%" : `${Math.max(1, point.collected / revenueMax * 100)}%` }} aria-label={`${reportDate(point.periodStart)} đã thu ${point.collected == null ? "chưa đủ dữ liệu" : vnd.format(point.collected)}`} onFocus={() => setActiveRevenue({ index, kind: "collected" })} onBlur={() => setActiveRevenue(null)} onMouseEnter={() => setActiveRevenue({ index, kind: "collected" })} onMouseLeave={() => setActiveRevenue(null)}>
                      {activeRevenue?.index === index && activeRevenue.kind === "collected" && <span className="chart-tooltip">{reportDate(point.periodStart)} · Thu <Value value={point.collected} unavailable={paymentInsufficient} money /></span>}
                    </button>
                    <strong><Value value={point.collected} unavailable={paymentInsufficient} money /></strong>
                  </div>
                  <div className="bar-line">
                    <span>Hoàn</span>
                    <button type="button" className="revenue-bar refunded-bar" style={{ width: point.refunded == null ? "2%" : `${Math.max(1, point.refunded / revenueMax * 100)}%` }} aria-label={`${reportDate(point.periodStart)} đã hoàn ${point.refunded == null ? "chưa đủ dữ liệu" : vnd.format(point.refunded)}`} onFocus={() => setActiveRevenue({ index, kind: "refunded" })} onBlur={() => setActiveRevenue(null)} onMouseEnter={() => setActiveRevenue({ index, kind: "refunded" })} onMouseLeave={() => setActiveRevenue(null)}>
                      {activeRevenue?.index === index && activeRevenue.kind === "refunded" && <span className="chart-tooltip">{reportDate(point.periodStart)} · Hoàn <Value value={point.refunded} unavailable={paymentInsufficient} money /></span>}
                    </button>
                    <strong><Value value={point.refunded} unavailable={paymentInsufficient} money /></strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="report-no-data">Chưa có bucket dữ liệu.</p>}
        <div className="report-legend"><span><i className="legend-collected" /> Đã thu</span><span><i className="legend-refunded" /> Đã hoàn</span></div>
        <details className="report-details"><summary>Bảng dữ liệu thu và hoàn</summary><DataTable headers={["Kỳ", "Đã thu", "Đã hoàn"]} rows={values.map((point) => [reportDate(point.periodStart), paymentInsufficient || point.collected === null ? "Chưa đủ dữ liệu" : vnd.format(point.collected), paymentInsufficient || point.refunded === null ? "Chưa đủ dữ liệu" : vnd.format(point.refunded)])} /></details>
      </section>
      <div className="report-two-columns">
        <section className="report-panel"><h2>Hiệu suất PT</h2><p className="report-definition">Tỷ lệ sử dụng = ca đã đặt / ca đã mở × 100, lấy trực tiếp từ API; không tính lại ở trình duyệt. Ca hoàn tất có hội viên xác nhận cũng do máy chủ cung cấp.</p><div className="report-stat-grid">{[["Ca đã mở", report.ptUtilization.openedSlots], ["Ca đã đặt", report.ptUtilization.bookedSlots], ["Tỷ lệ sử dụng", report.ptUtilization.ratePercent == null ? null : `${percent.format(report.ptUtilization.ratePercent)}%`], ["Hoàn tất có hội viên xác nhận", report.ptUtilization.completedWithMemberConfirmation]].map(([label, value]) => <div className="report-stat" key={String(label)}><span>{label}</span><strong>{appointmentInsufficient || value === null ? <Value value={null} /> : typeof value === "number" ? number.format(value) : value}</strong></div>)}</div>{appointmentInsufficient && <p className="report-no-data">Nguồn lịch PT chưa đủ lịch sử.</p>}</section>
        <section className="report-panel"><h2>Hội viên</h2><div className="report-stat-grid">{[["Tài khoản mới", report.members.newAccounts], ["Người mua lần đầu", report.members.firstTimePurchasers], ["Tử số churn", report.members.churn.numerator], ["Mẫu số churn", report.members.churn.denominator], ["Churn", report.members.churn.ratePercent == null ? null : `${percent.format(report.members.churn.ratePercent)}%`], ["Duy trì", report.members.retentionRatePercent == null ? null : `${percent.format(report.members.retentionRatePercent)}%`]].map(([label, value]) => <div className="report-stat" key={String(label)}><span>{label}</span><strong>{memberInsufficient || value === null ? <Value value={null} /> : typeof value === "number" ? number.format(value) : value}</strong></div>)}</div>{report.members.provisional && <p className="report-provisional" role="status">Số liệu hội viên đang tạm tính.</p>}</section>
      </div>
      <section className="report-panel"><h2>Giờ cao điểm check-in</h2><p className="report-definition">Giờ Việt Nam (Asia/Ho_Chi_Minh); chỉ tính lượt vào đã xác nhận.</p>
        {checkInInsufficient ? <p className="report-no-data">Nguồn check-in chưa đủ lịch sử.</p> : hourly.length ? <div className="hour-chart" role="group" aria-label="Biểu đồ lượt check-in theo giờ Việt Nam">{hourly.map((point, index) => { const hour = hourVN(point.periodStart); return <button key={`${point.periodStart}-${index}`} className="hour-column" type="button" aria-label={`${hour}:00, ${point.count} lượt check-in`} onFocus={() => setActiveHourIndex(index)} onBlur={() => setActiveHourIndex(null)}><span className="hour-bar" style={{ height: `${Math.max(2, point.count / hourMax * 100)}%` }}>{activeHourIndex === index && <span className="chart-tooltip">{hour}:00 · {point.count} lượt</span>}</span><span>{hour}</span></button>; })}</div> : <p className="report-no-data">Chưa có dữ liệu theo giờ.</p>}
        <details className="report-details"><summary>Bảng dữ liệu check-in theo giờ</summary><DataTable headers={["Thời gian (giờ VN)", "Lượt vào hợp lệ"]} rows={hourly.map((point) => [`${hourVN(point.periodStart)}:00`, String(point.count)])} /></details>
      </section>
    </>}
  </div>;
}

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="report-table-wrap"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>;
}
