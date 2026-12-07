import { useEffect, useRef, useState } from "react";
import type {
  AppointmentActionResponse,
  MemberPage,
  TrainerListResponse,
  WorkingSlotDto,
} from "@fithub/contracts";
import { Notice } from "../components";
import { useResource } from "../hooks/useResource";
import { ApiError, fetchFromApi } from "../services/api.service";

const clock = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function AdminPtBooking({
  onClose,
  onBooked,
}: {
  onClose: () => void;
  onBooked: (result: AppointmentActionResponse) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [memberId, setMemberId] = useState("");
  const [trainerId, setTrainerId] = useState("");
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const inFlight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => {
      element?.close();
      previousFocus?.focus();
    };
  }, []);
  const members = useResource(`booking-members:${search}:${page}`, () =>
    fetchFromApi<MemberPage>(
      `/api/members?${new URLSearchParams({ q: search, status: "ACTIVE", page: String(page), pageSize: "20" })}`,
    ),
  );
  const trainers = useResource("booking-trainers", () =>
    fetchFromApi<TrainerListResponse>("/api/trainers"),
  );
  const slots = useResource(`booking-slots:${trainerId}:${date}`, () =>
    trainerId && date
      ? fetchFromApi<WorkingSlotDto[]>(
          `/api/trainers/${trainerId}/available-slots?date=${date}`,
        )
      : Promise.resolve([]),
  );
  const selectedSlot =
    !slots.loading &&
    !slots.error &&
    slots.data?.find(
      (slot) =>
        slot.id === slotId &&
        slot.status === "OPEN" &&
        Date.parse(slot.startTime) > Date.now(),
    );

  async function book() {
    if (inFlight.current || !memberId || !selectedSlot) return;
    inFlight.current = true;
    setBusy(true);
    setFailure("");
    try {
      const result = await fetchFromApi<AppointmentActionResponse>(
        "/api/appointments",
        { method: "POST", body: JSON.stringify({ memberId, slotId }) },
      );
      onBooked(result);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Không đặt được lịch.");
      if (
        e instanceof ApiError &&
        [
          "SLOT_ALREADY_BOOKED",
          "SLOT_UNAVAILABLE",
          "SLOT_IN_PAST",
          "SLOT_NOT_FOUND",
        ].includes(e.body.code)
      ) {
        setSlotId("");
        slots.reload();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="panel pt-modal pt-book-dialog"
      aria-labelledby="pt-book-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!inFlight.current) onClose();
      }}
    >
      <form
        className="pt-book-form"
        onSubmit={(event) => {
          event.preventDefault();
          void book();
        }}
      >
        <h2 id="pt-book-title">Đặt lịch hộ hội viên</h2>
        {failure && <Notice error>{failure}</Notice>}
        <fieldset disabled={busy} className="pt-book-fields">
          <label className="field">
            Tìm hội viên
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                setMemberId("");
              }}
              placeholder="Tên, mã, email hoặc số điện thoại"
            />
          </label>
          {members.error && (
            <Notice error>
              {members.error}{" "}
              <button
                type="button"
                className="button outline"
                onClick={members.reload}
              >
                Thử lại hội viên
              </button>
            </Notice>
          )}
          <label className="field">
            Hội viên
            <select
              required
              value={memberId}
              disabled={members.loading || !!members.error}
              onChange={(e) => setMemberId(e.target.value)}
            >
              <option value="">
                {members.loading ? "Đang tải hội viên…" : "Chọn hội viên"}
              </option>
              {members.data?.items.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.displayName} · {member.memberCode}
                </option>
              ))}
            </select>
          </label>
          {members.data && (
            <div className="pt-modal-actions">
              <button
                type="button"
                className="button outline"
                disabled={page <= 1 || members.loading}
                onClick={() => {
                  setPage((p) => p - 1);
                  setMemberId("");
                }}
              >
                Hội viên trước
              </button>
              <span>Trang {page}</span>
              <button
                type="button"
                className="button outline"
                disabled={
                  page * members.data.pageSize >= members.data.total ||
                  members.loading
                }
                onClick={() => {
                  setPage((p) => p + 1);
                  setMemberId("");
                }}
              >
                Hội viên tiếp
              </button>
            </div>
          )}
          {trainers.error && (
            <Notice error>
              {trainers.error}{" "}
              <button
                type="button"
                className="button outline"
                onClick={trainers.reload}
              >
                Thử lại PT
              </button>
            </Notice>
          )}
          <label className="field">
            PT
            <select
              required
              value={trainerId}
              disabled={!memberId || trainers.loading || !!trainers.error}
              onChange={(e) => {
                setTrainerId(e.target.value);
                setSlotId("");
              }}
            >
              <option value="">Chọn PT đang làm việc</option>
              {trainers.data?.items
                .filter(
                  (trainer) =>
                    trainer.workStatus === "ACTIVE" &&
                    trainer.accountStatus === "ACTIVE",
                )
                .map((trainer) => (
                  <option key={trainer.id} value={trainer.id}>
                    {trainer.displayName} · {trainer.trainerCode}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            Ngày tập
            <input
              required
              type="date"
              value={date}
              disabled={!trainerId}
              onChange={(e) => {
                setDate(e.target.value);
                setSlotId("");
              }}
            />
          </label>
          {slots.error && (
            <Notice error>
              {slots.error}{" "}
              <button
                type="button"
                className="button outline"
                onClick={slots.reload}
              >
                Thử lại ca trống
              </button>
            </Notice>
          )}
          <label className="field">
            Ca trống
            <select
              required
              value={slotId}
              disabled={!trainerId || !date || slots.loading || !!slots.error}
              onChange={(e) => setSlotId(e.target.value)}
            >
              <option value="">
                {slots.loading ? "Đang tải ca…" : "Chọn ca trống"}
              </option>
              {slots.data?.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {clock.format(new Date(slot.startTime))} –{" "}
                  {clock.format(new Date(slot.endTime))}
                </option>
              ))}
            </select>
          </label>
          {trainerId &&
            date &&
            !slots.loading &&
            !slots.error &&
            !slots.data?.length && <p>Không có ca trống trong ngày này.</p>}
          <p>
            Đặt lịch sẽ giữ 1 buổi PT của hội viên. Máy chủ kiểm tra số buổi còn
            lại và lịch trùng khi xác nhận.
          </p>
        </fieldset>
        <div className="pt-modal-actions">
          <button
            type="button"
            className="button outline"
            disabled={busy}
            onClick={onClose}
          >
            Đóng
          </button>
          <button
            className="button primary"
            disabled={busy || !memberId || !selectedSlot}
          >
            {busy ? "Đang đặt lịch…" : "Xác nhận đặt lịch"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
