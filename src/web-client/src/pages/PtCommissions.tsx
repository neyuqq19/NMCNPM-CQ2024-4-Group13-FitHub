import { useState } from "react";
import type {
  CommissionPageDto,
  Role,
  TrainerListResponse,
} from "@fithub/contracts";
import { Notice } from "../components";
import { useResource } from "../hooks/useResource";
import { fetchFromApi } from "../services/api.service";

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const time = (value: string) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export function PtCommissions({
  role,
  refreshKey = 0,
}: {
  role: Role;
  refreshKey?: number;
}) {
  const [month, setMonth] = useState(() =>
    new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7),
  );
  const [trainerId, setTrainerId] = useState("");
  const [page, setPage] = useState(1);
  const validMonth = /^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(month);
  const query = new URLSearchParams({
    month,
    page: String(page),
    pageSize: "20",
  });
  if (role === "ADMIN" && trainerId) query.set("trainerId", trainerId);
  const trainers = useResource(role, () =>
    role === "ADMIN"
      ? fetchFromApi<TrainerListResponse>("/api/trainers")
      : Promise.resolve({ items: [] } as TrainerListResponse),
  );
  const result = useResource(`${role}:${query}:${refreshKey}`, () =>
    validMonth
      ? fetchFromApi<CommissionPageDto>(
          `/api/commissions${role === "TRAINER" ? "/my" : ""}?${query}`,
        )
      : Promise.resolve(null),
  );
  return (
    <section className="panel" id="pt-commissions" aria-label="Hoa hồng PT">
      <h2>Hoa hồng PT</h2>
      <p>
        Hoa hồng đã ghi nhận theo ngày phát sinh, giờ Việt Nam. Số tiền này
        không phải xác nhận đã thanh toán.
      </p>
      <div className="search-bar pt-filters">
        <label className="field">
          Tháng hoa hồng
          <input
            type="month"
            required
            min="2000-01"
            max="2100-12"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {role === "ADMIN" && (
          <label className="field">
            PT nhận hoa hồng
            <select
              value={trainerId}
              disabled={trainers.loading}
              onChange={(e) => {
                setTrainerId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả PT</option>
              {trainers.data?.items.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.trainerCode} · {pt.displayName}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          className="button outline"
          disabled={result.loading || !validMonth}
          onClick={result.reload}
        >
          Tải lại hoa hồng
        </button>
      </div>
      {!validMonth && <Notice error>Chọn tháng từ 01/2000 đến 12/2100.</Notice>}
      {trainers.error && (
        <Notice error>
          {trainers.error}{" "}
          <button className="button outline" onClick={trainers.reload}>
            Thử tải lại PT
          </button>
        </Notice>
      )}
      {result.loading && <p role="status">Đang tải hoa hồng…</p>}
      {result.error && (
        <Notice error>
          {result.error}{" "}
          <button className="button outline" onClick={result.reload}>
            Thử tải lại hoa hồng
          </button>
        </Notice>
      )}
      {validMonth && !result.loading && !result.error && result.data && (
        <>
          <p>
            Kỳ ghi nhận: {result.data.period.from} – {result.data.period.to}{" "}
            (giờ Việt Nam)
          </p>
          <p>
            <strong>
              Tổng hoa hồng: {money.format(BigInt(result.data.totalVnd))}
            </strong>{" "}
            · {result.data.total} buổi trong toàn bộ bộ lọc
          </p>
          {result.data.items.length ? (
            <div
              className="table-scroll"
              role="region"
              aria-label="Lịch sử hoa hồng"
              tabIndex={0}
            >
              <table className="responsive-cards">
                <thead>
                  <tr>
                    {[
                      "PT",
                      "Mã lịch hẹn",
                      "Buổi tập",
                      "Hoàn thành",
                      "Ghi nhận hoa hồng",
                      "Số tiền",
                      "Trạng thái",
                    ].map((label) => (
                      <th scope="col" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.data.items.map((item) => (
                    <tr key={item.id}>
                      <td data-label="PT">
                        {item.trainerCode} · {item.trainerName}
                      </td>
                      <td data-label="Mã lịch hẹn" className="incident-id">
                        {item.appointmentId}
                      </td>
                      <td data-label="Buổi tập">
                        {time(item.startsAt)} – {time(item.endsAt)}
                      </td>
                      <td data-label="Hoàn thành">
                        {item.completedAt ? time(item.completedAt) : "—"}
                      </td>
                      <td data-label="Ghi nhận hoa hồng">
                        {time(item.createdAt)}
                      </td>
                      <td data-label="Số tiền">{money.format(item.amountVnd)}</td>
                      <td data-label="Trạng thái">
                        {item.status === "ACCRUED"
                          ? "Đã ghi nhận"
                          : item.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              {result.data.total === 0
                ? "Chưa có hoa hồng trong kỳ này."
                : "Trang này không còn dữ liệu. Quay về trang trước hoặc tải lại."}
            </p>
          )}
          {(result.data.total > result.data.pageSize || page > 1) && (
            <nav className="actions" aria-label="Phân trang hoa hồng">
              <button
                className="button outline"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Hoa hồng trước
              </button>
              <span>
                Trang {page} /{" "}
                {Math.max(
                  1,
                  Math.ceil(result.data.total / result.data.pageSize),
                )}
              </span>
              <button
                className="button outline"
                disabled={page * result.data.pageSize >= result.data.total}
                onClick={() => setPage(page + 1)}
              >
                Hoa hồng sau
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
