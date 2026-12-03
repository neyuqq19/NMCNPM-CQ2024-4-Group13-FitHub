# Bàn giao frontend UC09 và UC11

Frontend dùng API và các kiểu dữ liệu trong `@fithub/contracts` của SCRUM-114, commit `569ac4d`. Các kịch bản Playwright bên dưới mở giao diện thật và dùng NestJS cùng PostgreSQL cục bộ.

## Chạy kiểm thử

Từ thư mục `src`, cài các dependency theo lockfile, khởi động PostgreSQL cục bộ, đặt `TEST_DATABASE_URL` trỏ đến database `fithub_test` trên loopback nếu khác cấu hình mặc định, rồi chạy:

```sh
npm run db:generate
npm run typecheck
npm run test:pa5
npm run test:acceptance:pa5
npm run test:e2e -- tests/pa5-trainer-qr.spec.ts tests/incident-inbox.spec.ts
npm run test:mobile -- tests/pt-completion.spec.ts tests/member-incidents.spec.ts
```

Hai runner Playwright dùng Microsoft Edge. Runner tự migrate và seed database test. Các spec tạo dữ liệu riêng cho mỗi lần chạy, riêng màn PT phát QR dùng lịch demo của seed PA5. Khi chạy thủ công, dùng `db:seed` rồi `db:seed:pa5 -w @fithub/api` với `SEED_PASSWORD` cho database local. Dùng mã lịch và mã thiết bị mà seed in ra. Lịch đã hoàn tất cần một fixture mới để kiểm thử lại. Có thể bỏ database test riêng sau đợt kiểm thử.

## Kịch bản

| Vai trò | Cách mở | Kết quả mong đợi |
|---|---|---|
| PT trên Web | Lịch hẹn PT → lịch đã kết thúc đủ điều kiện → Tạo QR xác nhận | QR có đếm ngược theo thời gian server, mã hết hạn biến mất và có thể cấp lại. |
| Hội viên trên Mobile | Tìm huấn luyện viên → Xem tất cả lịch → Quét mã xác nhận | Quét hoặc nhập mã, kiểm tra thông tin buổi tập rồi xác nhận. QR sai hiện lỗi. Sau khi mất phản hồi, thử lại cùng requestId cho một biên nhận COMPLETED. |
| Hội viên trên Mobile | Trang chủ → Báo sự cố thiết bị | Tra mã hoặc quét tem, xem đúng thiết bị, chọn loại, nhập mô tả, thêm ảnh và xác nhận gửi. OTHER cần mô tả. Có thể xem lại ảnh và bổ sung phiếu của mình. |
| Admin trên Web | Thiết bị → danh sách phiếu sự cố | Mặc định thấy phiếu OPEN. Lọc trạng thái, đổi trang, mở chi tiết, xem ảnh riêng tư và quay lại danh sách. |

Camera cần quyền truy cập trên điện thoại. Khi quyền bị từ chối, hội viên có thể nhập mã thủ công. Kiểm thử trình duyệt dùng ảnh PNG qua bộ chọn file. QA trên thiết bị thật cần kiểm tra camera sau, cấp/từ chối quyền và chọn ảnh từ thư viện hệ điều hành.

UC11 dùng bốn loại của PR #26 (DAMAGE, ELECTRICAL, NOISE, OTHER). API hiện cấp phiếu OPEN và đưa máy sang OUT_OF_ORDER khi tạo thành công. Hợp đồng hiện tại chưa có trường needsVerification. Phiếu cũ có incidentType bằng null và chỉ chủ phiếu được bổ sung ảnh hoặc mô tả.
