# SCRUM-114 API contracts — version 1

Ngày chốt: 02/12/2026, theo yêu cầu người dùng “chốt theo đề xuất”. Backend thực thi trong module `pa5`, dùng chung NestJS, Prisma và phiên đăng nhập PA4.

- [UC09 — PT completion](./UC09-completion-qr.md)
- [UC11 — Equipment incident](./UC11-equipment-incident.md)
- [UC17 — Operations report](./UC17-operations-report.md)
- [Chạy, seed và bàn giao](../SCRUM-114-BACKEND.md)

Quy ước chung: `/api`, Bearer token từ `/api/auth/login`, JSON UTF-8 (trừ binary ảnh), UUID, timestamp UTC ISO 8601, ngày nghiệp vụ Asia/Ho_Chi_Minh. Lỗi theo envelope hiện có `{success:false,statusCode,code,message,...}`. Validation sai trả 400 `VALIDATION_ERROR`; thiếu/thu hồi session dùng các mã auth hiện có `MISSING_TOKEN`, `SESSION_EXPIRED_OR_REVOKED` với 401.

Route có `requestId` scope theo actor + action. Cùng ID và payload đã chuẩn hóa trả đúng kết quả ban đầu, không ghi lại history/commission/notice; ID đó kèm payload khác trả 409 `IDEMPOTENCY_KEY_REUSED`. ID gắn ảnh được sort trước fingerprint, khoảng trắng description được trim. QR chỉ lưu hash trong challenge/fingerprint, không raw payload.

Ví dụ trong contract là hình dạng dữ liệu, không phải bằng chứng thực thi. Test tích hợp có clock/fixture riêng; không ghi số liệu test thành dữ liệu sản xuất. Không thay workbook hay minh chứng của UC03/UC08.
