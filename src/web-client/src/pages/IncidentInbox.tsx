import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type {
  EquipmentDetailDto,
  EquipmentIncidentType,
  IncidentPageDto,
  IncidentStatus,
  ReportedIncidentDto,
} from "@fithub/contracts";
import { Badge, Empty, Notice, PageHeading } from "../components";
import { useResource } from "../hooks/useResource";
import {
  apiService,
  fetchFromApi,
  fetchIncidentImage,
} from "../services/api.service";
import "./IncidentInbox.css";
import { RejectIncident } from "./RejectIncident";
import { IncidentNotifications } from "./IncidentNotifications";

const inbox = "/equipments/incidents";
const statusLabels: Record<IncidentStatus, string> = {
  OPEN: "Đang mở",
  RESOLVED: "Đã xử lý",
  REJECTED: "Đã từ chối",
};
const typeLabels: Record<EquipmentIncidentType, string> = {
  DAMAGE: "Hư hỏng",
  ELECTRICAL: "Sự cố điện",
  NOISE: "Tiếng ồn",
  OTHER: "Khác",
};
const severityLabels = { LOW: "Thấp", MEDIUM: "Trung bình", HIGH: "Cao" };
const dateTime = (value: string) => new Date(value).toLocaleString("vi-VN");
const incidentType = (item: ReportedIncidentDto) =>
  item.incidentType ? typeLabels[item.incidentType] : "Chưa phân loại";
const reporter = (item: ReportedIncidentDto, equipment: EquipmentDetailDto) =>
  equipment.incidents.find((incident) => incident.id === item.id)?.reportedBy ||
  "Chưa có thông tin";

function Status({ status }: { status: IncidentStatus }) {
  return (
    <Badge
      tone={
        status === "OPEN"
          ? "warning"
          : status === "RESOLVED"
            ? "success"
            : "neutral"
      }
    >
      {statusLabels[status]}
    </Badge>
  );
}
function LoadError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <Notice error>
      {error}{" "}
      <button className="button outline" onClick={retry}>
        Thử lại
      </button>
    </Notice>
  );
}

function IncidentImage({ id, index }: { id: string; index: number }) {
  const { data, error, reload } = useResource(id, () => fetchIncidentImage(id));
  const [url, setUrl] = useState("");
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setInvalid(false);
    if (!data) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [data]);
  const label = `Ảnh sự cố ${index + 1}`;
  if (error || invalid)
    return (
      <LoadError
        error={`${label}: ${error || "Không thể hiển thị ảnh."}`}
        retry={reload}
      />
    );
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Xem ${label.toLowerCase()} trong thẻ mới`}
    >
      <img
        width="192"
        height="144"
        alt={label}
        src={url}
        onError={() => setInvalid(true)}
      />
    </a>
  ) : (
    <p role="status">Đang tải ảnh {index + 1}…</p>
  );
}

function IncidentDetail({ id, back }: { id: string; back: string }) {
  const [rejected, setRejected] = useState<ReportedIncidentDto | null>(null);
  const {
    data: fetched,
    loading,
    error,
    reload,
  } = useResource(id, async () => {
    const item = await fetchFromApi<ReportedIncidentDto>(
      `/api/incidents/${encodeURIComponent(id)}`,
    );
    return {
      item,
      equipment: await apiService
        .getEquipment(item.equipmentId)
        .catch(() => null),
    };
  });
  const data = fetched ? { ...fetched, item: rejected ?? fetched.item } : null;
  return (
    <>
      <PageHeading
        title="Chi tiết phiếu sự cố"
        section="Thiết bị"
        back={back}
        action={
          <button
            className="button outline"
            disabled={loading}
            onClick={reload}
          >
            Tải lại
          </button>
        }
      />
      <section className="panel incident-inbox">
        {loading && <p role="status">Đang tải phiếu…</p>}
        {error && <LoadError error={error} retry={reload} />}
        {data && (
          <>
            <h2>
              {data.item.equipmentCode} · {data.item.equipmentName}
            </h2>
            <dl className="incident-facts">
              <dt>Mã phiếu</dt>
              <dd>{data.item.id}</dd>
              <dt>Trạng thái</dt>
              <dd>
                <Status status={data.item.status} />
              </dd>
              <dt>Khu vực</dt>
              <dd>{data.equipment?.zone ?? "Chưa tải được"}</dd>
              <dt>Loại sự cố</dt>
              <dd>{incidentType(data.item)}</dd>
              <dt>Mức độ</dt>
              <dd>{severityLabels[data.item.severity]}</dd>
              <dt>Người báo</dt>
              <dd>
                {data.equipment
                  ? reporter(data.item, data.equipment)
                  : "Chưa tải được"}
              </dd>
              <dt>Thời điểm báo</dt>
              <dd>{dateTime(data.item.reportedAt)}</dd>
              {data.item.resolvedAt && (
                <>
                  <dt>Thời điểm xử lý</dt>
                  <dd>{dateTime(data.item.resolvedAt)}</dd>
                </>
              )}
              {data.item.resolutionNote && (
                <>
                  <dt>Ghi chú xử lý</dt>
                  <dd>{data.item.resolutionNote}</dd>
                </>
              )}
            </dl>
            {!data.equipment && (
              <LoadError
                error="Chưa tải được thông tin bổ sung của thiết bị."
                retry={reload}
              />
            )}
            <h3>Mô tả sự cố</h3>
            <p className="incident-description">{data.item.description}</p>
            {data.item.status === "OPEN" && (
              <div className="actions">
                <Link
                  className="button outline"
                  to={`/equipments/${encodeURIComponent(data.item.equipmentId)}`}
                >
                  Xử lý bảo trì thiết bị
                </Link>
                <RejectIncident
                  id={id}
                  onRejected={setRejected}
                  reload={reload}
                />
              </div>
            )}
            <h3>Ảnh đính kèm ({data.item.images.length})</h3>
            {data.item.images.length ? (
              <div className="incident-images">
                {data.item.images.map((image, i) => (
                  <IncidentImage key={image.id} id={image.id} index={i} />
                ))}
              </div>
            ) : (
              <p>Phiếu chưa có ảnh đính kèm.</p>
            )}
            {data.item.supplements.length > 0 && (
              <>
                <h3>Thông tin bổ sung</h3>
                <ol>
                  {data.item.supplements.map((s) => (
                    <li key={s.id}>
                      <time dateTime={s.createdAt}>
                        {dateTime(s.createdAt)}
                      </time>
                      <p className="incident-description">{s.description}</p>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}

function IncidentList() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "OPEN";
  const equipmentId = params.get("equipmentId") || "";
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const query = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (status !== "ALL") query.set("status", status);
  if (equipmentId) query.set("equipmentId", equipmentId);
  const directory = useResource("incident-equipment-directory", () =>
    apiService.getEquipments(),
  );
  const { data, error, loading, reload } = useResource(query.toString(), () =>
    fetchFromApi<IncidentPageDto>(`/api/incidents?${query}`),
  );
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "status" || key === "equipmentId") next.delete("page");
    setParams(next);
  }
  return (
    <>
      <PageHeading
        title="Phiếu sự cố thiết bị"
        section="Thiết bị"
        back="/equipments"
        action={
          <button
            className="button outline"
            disabled={loading}
            onClick={() => {
              reload();
              directory.reload();
            }}
          >
            Tải lại
          </button>
        }
      />
      <details className="panel">
        <summary>Theo dõi thông báo sự cố</summary>
        <IncidentNotifications />
      </details>
      <section className="panel incident-inbox">
        <div className="search-bar">
          <label className="field">
            Trạng thái
            <select
              value={status}
              onChange={(e) => update("status", e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(statusLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Thiết bị
            <select
              value={equipmentId}
              disabled={!directory.data}
              onChange={(e) => update("equipmentId", e.target.value)}
            >
              <option value="">Tất cả thiết bị</option>
              {directory.data?.items.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.code} · {eq.name} · {eq.zone}
                </option>
              ))}
            </select>
          </label>
        </div>
        <form
          className="search-bar"
          onSubmit={(event) => {
            event.preventDefault();
            const ticket = String(
              new FormData(event.currentTarget).get("ticket") || "",
            ).trim();
            if (ticket) update("id", ticket);
          }}
        >
          <label className="field">
            Mã phiếu
            <input
              type="search"
              name="ticket"
              required
              maxLength={36}
              pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
              title="Nhập mã phiếu đầy đủ gồm 36 ký tự."
            />
          </label>
          <button className="button outline">Tìm phiếu</button>
        </form>
        {directory.error && (
          <LoadError error={directory.error} retry={directory.reload} />
        )}
        {loading && <p role="status">Đang tải danh sách phiếu…</p>}
        {error && <LoadError error={error} retry={reload} />}
        {data && (
          <>
            {data.items.length ? (
              <div
                className="table-scroll"
                role="region"
                aria-label="Danh sách phiếu sự cố"
                tabIndex={0}
              >
                <table className="responsive-cards">
                  <thead>
                    <tr>
                      {[
                        "Mã phiếu",
                        "Thiết bị",
                        "Khu vực",
                        "Loại sự cố",
                        "Thời điểm báo",
                        "Trạng thái",
                      ].map((label) => (
                        <th key={label} scope="col">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => {
                      const eq = directory.data?.items.find(
                        (eq) => eq.id === item.equipmentId,
                      );
                      const detail = new URLSearchParams(params);
                      detail.set("id", item.id);
                      return (
                        <tr key={item.id}>
                          <td data-label="Mã phiếu">
                            <Link
                              className="table-link incident-id"
                              to={`${inbox}?${detail}`}
                            >
                              {item.id}
                            </Link>
                          </td>
                          <td data-label="Thiết bị">
                            {item.equipmentCode}
                            <br />
                            {item.equipmentName}
                          </td>
                          <td data-label="Khu vực">{eq?.zone ?? "—"}</td>
                          <td data-label="Loại sự cố">{incidentType(item)}</td>
                          <td data-label="Thời điểm báo">
                            {dateTime(item.reportedAt)}
                          </td>
                          <td data-label="Trạng thái">
                            <Status status={item.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                title="Không có phiếu sự cố"
                description="Không tìm thấy phiếu phù hợp với bộ lọc hiện tại."
              />
            )}
            {(data.total > 10 || page > 1) && (
              <nav className="actions" aria-label="Phân trang phiếu">
                <button
                  className="button outline"
                  disabled={page <= 1}
                  onClick={() => update("page", String(page - 1))}
                >
                  Trước
                </button>
                <span>
                  Trang {page} · {data.total} phiếu
                </span>
                <button
                  className="button outline"
                  disabled={page * data.pageSize >= data.total}
                  onClick={() => update("page", String(page + 1))}
                >
                  Sau
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}

export function IncidentInbox() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const list = new URLSearchParams(params);
  list.delete("id");
  return id ? (
    <IncidentDetail key={id} id={id} back={`${inbox}?${list}`} />
  ) : (
    <IncidentList />
  );
}
