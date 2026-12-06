# SCRUM-120 — API bàn giao và vận hành

## UC05 và UC16

`accessWindowSnapshot` được chụp từ gói khi đăng ký. Xác nhận thanh toán chỉ cấp quyền lợi theo snapshot, không lấy lại khung giờ hiện tại của catalogue. Không backfill gói lịch sử vì không thể suy ra khung giờ lúc mua.

Sau commit xác nhận khoản thu tại quầy, hệ thống gọi `scheduleMembershipExpiryReminders`. Replay cùng khóa xác nhận cũng sửa lịch nhắc còn thiếu. Khi bảo lưu hoặc kết thúc bảo lưu sớm, hệ thống gọi `pauseRemindersOnFreeze` sau commit cho gói đang bảo lưu và gói SCHEDULED bị dời. Lỗi reminder ghi cảnh báo, không hủy nghiệp vụ đã commit.

## Hoa hồng PT

- `GET /api/commissions/my`: TRAINER, tự xác định trainerId từ session; không nhận trainerId từ client.
- `GET /api/commissions`: ADMIN, có thể lọc `trainerId` (ID TrainerProfile).
- Bộ lọc: `month=YYYY-MM` hoặc cặp `from=YYYY-MM-DD&to=YYYY-MM-DD`, tối đa 366 ngày. Mặc định tháng hiện tại Việt Nam. Ngày nằm trong 2000–2100. Hai kiểu lọc không dùng chung.
- `page` mặc định 1; `pageSize` mặc định 20, tối đa 50.
- Kỳ lọc dựa trên `CommissionAccrual.createdAt`, bao gồm ngày cuối theo múi giờ Việt Nam. Các timestamp trả về ISO UTC.
- Kết quả `CommissionPageDto`: `items`, `page`, `pageSize`, `total`, `totalVnd` (chuỗi tiền nguyên), `period`. Tổng tiền/count theo toàn bộ bộ lọc, không chỉ trang hiện tại, được đọc cùng snapshot DB.
- Mỗi item gồm appointmentId, trainerId/code/name, amountVnd, status, createdAt, completedAt và startsAt/endsAt của buổi tập.

## Sự cố và thiết bị

`POST /api/incidents/:id/reject`, chỉ ADMIN:

```json
{ "requestId": "UUID", "reason": "Lý do từ chối, 1–1000 ký tự sau trim" }
```

Chỉ phiếu OPEN được chuyển REJECTED. Ghi resolutionNote/resolvedById/resolvedAt, EquipmentHistory và AuditLog trong cùng transaction. Cùng requestId/body trả lại kết quả cũ; đổi body với khóa cũ hoặc xử lý phiếu đã đóng bằng khóa mới trả 409. Khóa Equipment cùng thứ tự với report/resolve để tránh hai thao tác cùng sửa trạng thái. Chỉ khôi phục OUT_OF_ORDER thành OPERATIONAL nếu không còn OPEN; RETIRED luôn được giữ.

`GET /api/incidents` và `GET /api/incidents/:id` bổ sung `equipmentCode` và `equipmentName`; frontend có thể bỏ fetch detail thiết bị cho từng hàng. Việc cập nhật màn hình do Liệu phụ trách.

`GET /api/equipments` nhận thêm page/pageSize tùy chọn. Khi có một trong hai, trả thêm page/pageSize/total. Không truyền cả hai giữ nguyên response mặc định, không cắt danh sách. Overview/zones vẫn mô tả toàn bộ danh mục. pageSize tối đa 50.

Admin báo hỏng qua UC10 cũng tạo IncidentNotice `INCIDENT_CREATED` cùng transaction như báo hỏng qua UC11. Inbox Admin có đủ cả hai nguồn; không gửi thêm notice khi Admin từ chối phiếu do chính Admin đang xử lý.

## Quyền báo cáo

Login và validateSession gắn capabilities do server tính: ADMIN có REPORTS_VIEW, các vai trò khác không có. Đây là mapping RBAC hiện tại, chưa có cơ chế cấp quyền chi tiết theo từng tài khoản. API operations kiểm tra cả ADMIN và REPORTS_VIEW; không đọc capability do client gửi. Hợp đồng này cần dùng chung khi Quyền mở rộng chính sách.

Giữ refundedVnd, netCollectedVnd, ptUtilization, churn, retention bằng null và INSUFFICIENT_HISTORY với lý do. Không tạo ledger/history giả để suy diễn.

## FCM và nghiệm thu thực tế

Đường gửi dùng Firebase Admin SDK theo [tài liệu FCM](https://firebase.google.com/docs/cloud-messaging/send/v1-api).

- Đặt FIREBASE_SERVICE_ACCOUNT_PATH trỏ tới JSON service account riêng tư có quyền FCM; không commit file này. Cấu hình này chọn FCM cho shared PushAdapter của cả notifications và incident outbox.
- Nếu không cấu hình, dùng SIMULATED. API inbox/dispatch trả pushMode phản ánh adapter.
- INCIDENT_OUTBOX_ENABLED=true bật worker 30 giây; mặc định false. Có thể chủ động gọi POST /api/incidents/notifications/dispatch với session Admin.
- Muốn kiểm chứng nhận push thật: cấu hình Firebase, đăng ký PushDevice enabled cho Admin ACTIVE với token thiết bị thật thuộc cùng project; tạo sự cố rồi dispatch. Kiểm tra notice SENT và thiết bị nhận thông báo. SENT chỉ có nghĩa provider chấp nhận, không bảo đảm handset đã hiển thị.
- Không có thiết bị hoặc provider lỗi: notice FAILED với mã chung PUSH_UNAVAILABLE và được thử lại; không lưu token/credential/provider response vào log lỗi. Giữ cơ chế lease, tối đa 5 lần. Gửi nhiều thiết bị có thể trùng khi retry sau lỗi một phần; client nên loại trùng bằng eventId.
- Không tự bật worker hay gửi tới thiết bị thật trong kiểm thử tự động. Test adapter FCM dùng transport giả; không thay cho minh chứng handset nhận push thật.

Môi trường production vẫn bắt buộc PT_COMPLETION_SECRET ít nhất 32 ký tự. Môi trường dev dùng fallback sẽ ghi cảnh báo không chứa giá trị secret.
