# UC09 — Xác nhận hoàn tất PT

## Quyết định đã chốt

- Chỉ TRAINER sở hữu lịch phát QR; MEMBER sở hữu lịch xác nhận. Admin không thay Member xác nhận.
- Lịch `CONFIRMED`, buổi PT `HELD`, ca dự kiến dài ít nhất 60 phút và serverNow >= slot.endTime. Đây là kiểm tra lịch dự kiến, **không đo thời lượng tập thực tế**.
- HMAC-SHA256 bind lịch/PT/challenge/issuedAt/expiresAt; TTL 60 giây, hết hạn tại `serverNow >= expiresAt`. Cấp mã mới thu hồi mọi mã chưa dùng trước đó của lịch. Giới hạn 10 lần cấp/phút/lịch.
- Sau hoàn tất: `COMPLETED`, `CONSUMED`, completedAt từ server; không trừ thêm số buổi vì UC08 đã giữ buổi. Commission `ACCRUED`, unique appointmentId, mặc định 50.000 VND qua `PT_COMMISSION_PER_SESSION_VND`, snapshot vào ledger; không phải payout/invoice/payment.
- Secret `PT_COMPLETION_SECRET`: 32+ ký tự, bắt buộc ở production. Local có key demo cố định để giữ hành vi qua restart; không dùng key demo cho môi trường thật.

## API

### POST /api/appointments/:appointmentId/completion-qr

TRAINER, body rỗng, 201; `Cache-Control: no-store`.

```json
{
  "appointmentId": "<uuid>",
  "qrPayload": "<opaque-signed-payload>",
  "serverNow": "2026-12-02T03:00:00.000Z",
  "expiresAt": "2026-12-02T03:01:00.000Z"
}
```

Không tách/lắp payload phía client, không log/chia sẻ QR còn hiệu lực. 403 sai role/owner; 404 APPOINTMENT_NOT_FOUND; 409 APPOINTMENT_NOT_CONFIRMED / SESSION_NOT_ENDED / QR_RATE_LIMITED.

### POST /api/appointments/:appointmentId/confirm-completion

MEMBER. Body `{requestId:UUID, qrPayload:string}`; 200:

```json
{
  "appointment": { "id": "<uuid>", "status": "COMPLETED", "ptSessionState": "CONSUMED", "...": "các trường AppointmentDto PA4 khác được giữ nguyên" },
  "completedAt": "2026-12-02T03:00:30.000Z",
  "commission": { "id": "<uuid>", "status": "ACCRUED", "amountVnd": 50000 }
}
```

Appointment trong response thực tế đầy đủ theo `AppointmentDto`, không có field `...`. `amountVnd` integer VND (0 đến 2.147.483.647), được backend lấy từ config; không nhận mức commission/memberId/trainerId từ client.

409: QR_INVALID, QR_EXPIRED, QR_ALREADY_USED (gồm revoked), APPOINTMENT_NOT_CONFIRMED, IDEMPOTENCY_KEY_REUSED. State được kiểm trước QR, nên yêu cầu ID mới sau completion nhận APPOINTMENT_NOT_CONFIRMED. Retry cùng requestId/payload thành công được đọc từ replay record dù QR đã consumed/hết hạn. ID khác không phải retry hợp lệ.

Transaction khóa appointment như UC08, xác thực state/QR, cập nhật appointment + challenge + commission + audit + replay, hủy reminder PENDING. Unique ledger và row lock giải quyết confirm/confirm hoặc confirm/NO_SHOW cạnh tranh. Lỗi một bước rollback toàn bộ. Không có accrual mới cho CANCELLED/NO_SHOW; không backfill lịch cũ.

Nếu mất phản hồi, giữ nguyên requestId/payload để thử lại. Frontend chỉ báo hoàn tất khi backend trả thành công; không tự chuyển trạng thái chỉ vì đã quét ảnh QR.
