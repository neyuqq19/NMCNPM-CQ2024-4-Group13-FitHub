# SCRUM-120 — Nghiệm thu backend ngày 06/12/2026

## Kết luận

Backend đạt nghiệm thu local theo phạm vi API/dữ liệu. Chưa đóng toàn bộ SCRUM-120 vì chưa kiểm chứng nhận push FCM trên thiết bị Admin thật. Không thay thế nghiệm thu frontend/native hoặc nghiệm thu production.

Nhánh: fix/hop-bugs-edge-cases; base bdd6f6f; working tree chưa commit. Nguồn yêu cầu: Jira SCRUM-120 và hop.md (attachment 10127).

## Kết quả theo phạm vi

| Hạng mục | Kết quả |
| --- | --- |
| UC05 snapshot OFF_PEAK, kiểm tra giờ check-in, giữ snapshot khi đổi catalogue | Đạt, minh chứng hồi quy gốc 179/179 |
| UC05/UC16 nhắc hết hạn sau xác nhận, dời lịch bảo lưu/kết thúc sớm và gói SCHEDULED; lỗi reminder không rollback nghiệp vụ | Đạt, minh chứng hồi quy gốc 179/179 |
| UC09 commissions: quyền TRAINER/Admin, lọc kỳ, phân trang, tổng tiền, cách ly PT | Đạt, HTTP qua loopback với login thật và DB |
| UC10/UC11 reject, phân trang opt-in, thông tin thiết bị trong payload, notice của Admin | Đạt, gồm replay, race reject/resolve và lịch sử trạng thái |
| UC17 REPORTS_VIEW server-side, giữ INSUFFICIENT_HISTORY | Đạt; capability hiện ánh xạ từ role Admin, không phải policy tùy tài khoản |
| Outbox/adapter FCM, retry/lease, tiếp tục gửi khi một thiết bị lỗi | Đạt trong kiểm thử có transport giả |
| Thiết bị Admin nhận push FCM thật | Chờ credential Firebase và PushDevice thực tế |

## Phát hiện và sửa trong nghiệm thu

Vòng gửi outbox trước sửa dừng tại thiết bị đầu tiên lỗi, làm các Admin phía sau không được thử gửi. Ca tái hiện trước sửa có 7/8 PASS và 1 FAIL đúng lỗi này (`before-fix.log`).

Sau sửa, worker thử tất cả thiết bị. Nếu một phần thất bại, notice vẫn FAILED và giữ cơ chế retry; không ghi SENT sai. Provider response/token không được ghi vào lỗi lưu DB. Gửi lại có thể trùng ở thiết bị đã nhận; eventId là khóa loại trùng theo hợp đồng hiện có.

## Kiểm tra cuối

- PA5 HTTP acceptance + PA5 backend integration + notifications regression: **32/32 PASS, 0 fail, 0 skip** sau sửa.
- Typecheck contracts/backend/web/mobile: PASS sau sửa.
- Build backend: PASS sau sửa. Build toàn dự án đã PASS trước sửa worker; không thay đổi frontend.
- git diff --check: PASS.
- Bộ hồi quy toàn dự án lần triển khai trước: **179/179 PASS**; giữ nguyên log/manifest cũ, không gán kết quả đó cho source sau sửa.
- Kiểm tra source hash: từ snapshot triển khai đến lượt nghiệm thu, chỉ thay đổi runtime của incident-notices.service.ts; bổ sung ba ca nghiệm thu trong pa5-acceptance.test.ts.

Minh chứng lượt này nằm trong evidence/SCRUM-120/2026-12-06/acceptance, có manifest ghi riêng base commit, trạng thái chưa commit và file SHA-256. Ngày/commit của các lần chạy cũ không thay đổi.

Chưa commit/push, chưa đổi trạng thái Jira thành Done. Hướng dẫn kiểm chứng FCM thực tế: src/docs/SCRUM-120-BACKEND.md.
