# UC11 — Báo sự cố thiết bị

## Quyết định và quyền

MEMBER/TRAINER phải có profile tương ứng, reporter lấy từ session. ADMIN đọc toàn bộ/list/queue; route report của UC10 vẫn ADMIN-only và giữ nguyên. Reporter chỉ đọc/bổ sung phiếu của mình. Trạng thái máy là `OPERATIONAL | OUT_OF_ORDER | RETIRED`, không thêm enum AVAILABLE.

| incidentType | Severity server | Hành vi |
|---|---|---|
| DAMAGE | HIGH | Tạo phiếu OPEN, máy OUT_OF_ORDER |
| ELECTRICAL | HIGH | Tạo phiếu OPEN, máy OUT_OF_ORDER |
| NOISE | MEDIUM | Tạo phiếu OPEN, máy OUT_OF_ORDER |
| OTHER | MEDIUM | Bắt buộc mô tả; tạo phiếu OPEN, máy OUT_OF_ORDER |

Thiết bị có phiếu OPEN hoặc đã OUT_OF_ORDER không nhận phiếu mới: 409 INCIDENT_ALREADY_OPEN. Không tự gộp reporter khác; owner có thể bổ sung phiếu của mình. Máy retired: 409 EQUIPMENT_RETIRED. Thời gian và mức độ lấy ở server, không tin severity/role/identity client.

## Lookup

`GET /api/incidents/equipment-lookup?code=<code>` **hoặc** `?qrPayload=<payload>` — MEMBER/TRAINER, đúng một định danh. Trả 200 `{id,code,name,zone,status}`; không có notes, history, reporter, qrCodePayload quản trị. Sai/thiếu/hai định danh: 400; không tìm thấy: 404 EQUIPMENT_NOT_FOUND. Cache no-store.

## Upload ảnh thật, riêng tư

1. `POST /api/incidents/uploads` — MEMBER/TRAINER. Body **binary ảnh**, Content-Type `image/png`, `image/jpeg` hoặc `image/webp`; không multipart/base64 JSON. Giới hạn 5 MiB/ảnh, 10 uploads/giờ/người. Backend kiểm tra MIME và signature container; không tuyên bố đã quét malware hoặc giải mã toàn bộ ảnh.
2. 201 `IncidentImageDto`: `{id,mimeType,sizeBytes,expiresAt,contentPath}`. Lưu bytes trong PostgreSQL, không public storage URL. Dùng `id` để gắn vào create/supplement. Ảnh chưa gắn hết hạn sau 30 phút; hết hạn không đọc/gắn được. Ảnh đã gắn giữ cùng lịch sử phiếu, vẫn đọc sau TTL upload.
3. `GET /api/incidents/uploads/:id/content`: owner hoặc ADMIN với Bearer, response binary; no-store, nosniff, attachment. Frontend tải binary bằng API auth rồi hiển thị local object URL; không gắn Bearer vào query string.
4. Tối đa **3 ảnh tổng cộng/phiếu**, không phải 3 mỗi lần bổ sung. Không gắn ảnh người khác/đã dùng/hết hạn. Bản đầu không có endpoint thay/xóa ảnh đã gắn; chưa gắn có thể xóa bằng thao tác bảo trì DB có kiểm soát khi cần. Không tự xóa lịch sử PA4.

Upload không có requestId: nếu mất phản hồi, upload lại có thể tạo file mới và tính quota. Create/supplement có requestId để không tạo phiếu/history/notification trùng. 413 IMAGE_TOO_LARGE, 415 IMAGE_TYPE_INVALID, 400 VALIDATION_ERROR, 409 IMAGE_EXPIRED/IMAGE_UNAVAILABLE, 429 RATE_LIMITED.

## Phiếu và bổ sung

`POST /api/incidents` — MEMBER/TRAINER, 201.

```json
{
  "requestId": "<uuid>",
  "equipmentId": "<uuid>",
  "incidentType": "ELECTRICAL",
  "description": "Có tia lửa khi bật máy",
  "imageIds": ["<upload-uuid>"]
}
```

description tối đa 1000 ký tự sau trim; OTHER bắt buộc 1–1000, loại khác có thể bỏ để dùng mô tả theo type. imageIds optional mặc định [], tối đa 3 UUID khác nhau.

`POST /api/incidents/:id/supplements` — owner MEMBER/TRAINER, 200; body `{requestId,description,imageIds?}`, description bắt buộc. Phiếu đã xử lý trả 409 INCIDENT_CLOSED. Không yêu cầu sửa trực tiếp nội dung report gốc.

Cả hai trả `ReportedIncidentDto`: `{id,equipmentId,incidentType,description,severity,status,reportedAt,resolvedAt,resolutionNote,images:IncidentImageDto[],supplements:[{id,description,createdAt}]}`. Legacy UC10 có incidentType=null, images=[]; không bịa loại/bổ sung cũ.

Khóa theo request → reporter rate lock → Equipment → ảnh (sort ID). Incident/attachments/state/history/audit(create)/notice/replay cùng transaction. Khóa Equipment cùng thứ tự với UC10 resolve/retire. Tối đa 5 create/supplement thành công/giờ/người; replay cùng ID không tính thêm quota. Request lỗi rollback không tiêu quota mutation.

## Đọc phiếu và quản trị

- `GET /api/incidents?page=1&pageSize=20&status=OPEN&equipmentId=<uuid>`: MEMBER/TRAINER chỉ phiếu của mình; ADMIN toàn bộ. status/equipmentId optional, status OPEN/RESOLVED/REJECTED, pageSize 1–50. Response `{items,total,page,pageSize}`, sort reportedAt DESC rồi id DESC.
- `GET /api/incidents/:id`: owner hoặc ADMIN, 200 ReportedIncidentDto; 404 INCIDENT_NOT_FOUND, 403 sai owner.
- Resolve/retire giữ nguyên route UC10 `/api/equipments/:id/resolve-maintenance`, `/:id/retire`. Không mở quyền UC10 cho Member/PT.

## Durable inbox/outbox Admin

Mỗi create/supplement thành công tạo đúng một IncidentNotice trong transaction. Queue riêng để không thay enum/semantics UC16:

- `GET /api/incidents/notifications?page=1&pageSize=20` — ADMIN, `{items:[IncidentNoticeDto],total,page,pageSize,pushMode:"SIMULATED"}`.
- `POST /api/incidents/notifications/dispatch` — ADMIN, 200 `{processed,pushMode:"SIMULATED"}`.
- `INCIDENT_OUTBOX_ENABLED=true`: worker mỗi 30s, tối đa 20 events/lượt, lease 60s, retry tối đa 5 lần và delay 60s khi lỗi. Inbox/phiếu không phụ thuộc thành công push. Sau 5 lần cần operator xử lý nguyên nhân; API không tự reset attempts.
- Gửi đến push devices enabled của các Admin ACTIVE. Adapter hiện mô phỏng; không coi SENT là FCM thật. Delivery ít nhất một lần: client dùng eventId dedupe nếu worker chết sau gửi nhưng trước lưu SENT. Row lock/replay không tạo trùng event DB, không thể hứa exactly-once trên nhà cung cấp push.

Chưa có trạng thái đọc theo từng Admin trong queue này. Frontend UC11 cần tích hợp API mới; UI PA4 chưa tự có chức năng báo sự cố Member/PT.

## Cập nhật 12/12/2026 — tranh chấp reject/resolve

`POST /api/incidents/:id/reject` và `POST /api/equipments/:id/resolve-maintenance` dùng retry khi Prisma báo P2028 do chưa mở được transaction và callback nghiệp vụ chưa chạy. Không retry giao dịch đã bắt đầu, lỗi commit hoặc xung đột nghiệp vụ. Thứ tự khóa Equipment → Incident, audit và quy tắc trạng thái không đổi.

Khi hai thao tác cùng xử lý một phiếu, một yêu cầu thành công, yêu cầu còn lại đọc trạng thái sau khóa và trả 409 theo quy tắc hiện có. Nếu hết số lần lấy transaction trước callback, trả **503 TRANSACTION_BUSY**, không lộ lỗi Prisma/credential và không có ghi dữ liệu của yêu cầu đó. Client có thể thử lại; requestId của reject giữ nguyên để bảo toàn replay.

Từ 14/12/2026, helper dùng tối đa 5 lần lấy transaction (lần đầu và 4 lần thử lại), với backoff 50/100/150/200 ms. Giữ nguyên timeout, maxWait và isolationLevel của từng caller. Chính sách này cũng được dùng cho các luồng đăng ký/đăng nhập, tạo hội viên, cấp/quét QR và tạo đơn gói đã phát hiện lỗi lấy transaction khi có request đồng thời.
