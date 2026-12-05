import type { AppointmentDto } from "@fithub/contracts";

export function completionEligibility(
  appointment: Pick<
    AppointmentDto,
    "status" | "ptSessionState" | "startTime" | "endTime"
  >,
  now = Date.now(),
) {
  const start = Date.parse(appointment.startTime);
  const end = Date.parse(appointment.endTime);
  if (appointment.status !== "CONFIRMED")
    return { eligible: false, message: "Lịch không ở trạng thái đã xác nhận." };
  if (appointment.ptSessionState !== "HELD")
    return {
      eligible: false,
      message: "Buổi PT không còn được giữ để xác nhận.",
    };
  if (!Number.isFinite(start) || !Number.isFinite(end))
    return {
      eligible: false,
      message: "Chưa có giờ ca hợp lệ. Hãy tải lại lịch.",
    };
  if (end - start < 3600_000)
    return {
      eligible: false,
      message: "Ca tập chưa đủ thời lượng tối thiểu 60 phút để xác nhận QR.",
    };
  const at = new Date(end).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  return {
    eligible: end <= now,
    message:
      end <= now
        ? `Đủ điều kiện xác nhận QR: ca đủ 60 phút và đã kết thúc lúc ${at} (giờ Việt Nam).`
        : `Có thể xác nhận QR từ ${at} (giờ Việt Nam), sau khi ca đủ 60 phút kết thúc.`,
  };
}
