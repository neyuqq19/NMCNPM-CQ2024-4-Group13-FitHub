# SCRUM-120 — Báo cáo triển khai và kiểm thử

- Ngày chạy: 06/12/2026, Asia/Saigon.
- Nhánh: fix/hop-bugs-edge-cases, base bdd6f6f.
- Kiểm thử trên working tree chưa commit; file hash nằm trong manifest, không gán kết quả cho một commit chưa tồn tại.

## Kết quả

| Kiểm tra | Kết quả |
| --- | --- |
| Toàn bộ database tests, PostgreSQL local fithub_test:55432 | 179/179 PASS, 0 fail, 0 skip |
| Typecheck contracts/backend/web/mobile | PASS |
| Build contracts/backend/web | PASS |
| git diff --check | PASS |

Kiểm thử DB đã áp dụng đủ 27 migration hiện có trên main. SCRUM-120 không thêm hoặc sửa migration, không cập nhật database dùng chung.

## Phạm vi đã kiểm chứng

- Đăng ký gói OFF_PEAK lưu đúng snapshot, thay đổi catalogue trước thanh toán không sửa snapshot, chặn QR lúc 17h và cho phép lúc 10h Việt Nam.
- Xác nhận khoản thu tại quầy tạo nhắc hết hạn; bảo lưu dời nhắc của cả gói hiện tại và gói SCHEDULED; kết thúc bảo lưu sớm kéo nhắc về đúng hạn mới. Reminder lỗi không rollback bảo lưu.
- PT chỉ xem hoa hồng của mình; Admin lọc trainerId; phân trang không đổi tổng tiền toàn bộ kỳ; biên ngày đầu/cuối tháng Việt Nam và query sai bị kiểm tra.
- Từ chối phiếu chỉ Admin, bắt buộc lý do hợp lệ; request đồng thời cùng khóa trả cùng kết quả, history/audit một lần; xử lý lại bằng khóa khác hoặc đổi payload trả 409. Thiết bị RETIRED được giữ nguyên.
- Báo hỏng từ Admin tạo IncidentNotice; list/detail phiếu có thông tin thiết bị; phân trang thiết bị opt-in giữ tương thích response mặc định.
- API báo cáo kiểm tra REPORTS_VIEW do server cấp và giữ 5 chỉ số INSUFFICIENT_HISTORY.
- Adapter FCM đã kiểm tra qua transport giả, không lộ token trong lỗi. Hồi quy worker kiểm tra lease, retry và inbox bền vững; không gửi tới thiết bị thật.

## Giới hạn và bàn giao

- Chưa có FIREBASE_SERVICE_ACCOUNT_PATH trong môi trường hiện tại. Chưa kiểm chứng nhận push trên handset; không coi adapter test là minh chứng FCM thực tế. Hướng dẫn nghiệm thu nằm trong src/docs/SCRUM-120-BACKEND.md.
- Capabilities hiện là mapping RBAC: ADMIN có REPORTS_VIEW; chưa có policy cấp quyền theo từng tài khoản. Cần phối hợp Quyền khi thay đổi policy.
- Các màn hình hoa hồng/từ chối phiếu và bỏ fetch N+1 do Liệu tích hợp theo DTO/API mới. Chưa nghiệm thu UI/native/camera.
- Build còn cảnh báo bundle lớn và import QR static/dynamic hiện có trên main, không chặn build.
- Test hóa đơn VNPay được sửa để chờ có giới hạn cho tác vụ phát hành bất đồng bộ thay vì đọc ngay sau IPN; không thay đổi luồng thanh toán production.
- Khi cập nhật main, local cần generate lại Prisma Client và cài các dependency mobile đã khai báo. Các lỗi setup ban đầu đã được xử lý trước lần chạy cuối.

Minh chứng mới: evidence/SCRUM-120/2026-12-06. Minh chứng SCRUM-114 cũ giữ nguyên ngày và commit gốc.
