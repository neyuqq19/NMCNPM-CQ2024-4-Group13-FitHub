# SCRUM-134 — Chốt môi trường Demo ổn định

- Người phụ trách: Trịnh Văn Hợp; Sprint 6; hạn Jira 11/12/2026; mốc bàn giao nhóm 22:00.
- Base: main 5d28947; nhánh triển khai fix/hop-scrum134-demo-env.
- Nguồn: Jira SCRUM-134 và docs/management/pa5-hoan-thien/04-Hop-Moi-truong-Demo-va-Demo-Web-Admin-PT.md.

## Phạm vi đã triển khai

1. Preflight Local/deploy: kiểm tra DSN, secret ổn định, provider mode, URL HTTPS, Firebase JSON/file, AI và cấu hình worker. Che giá trị credential trong kết quả.
2. Bộ lệnh prepare/start/stop-db/smoke cho Local; hỗ trợ đường dẫn Windows có dấu bằng alias ASCII; kiểm tra đúng cluster trước migrate/stop; cổng PostgreSQL đọc từ cấu hình.
3. Đồng bộ Firebase JSON với hướng dẫn deploy; cấu hình sai không rơi về mô phỏng. Health phản ánh kết nối DB trung lập.
4. Docker chỉ giữ dependency backend/contracts sau prune; kiểm chứng build và runtime với database container riêng.
5. Xác định URL Web/API đang deploy, kiểm tra Admin/PT với mật khẩu người dùng xác nhận; bàn giao runbook và minh chứng.

## Trạng thái môi trường

- Web deploy: https://fithubgroup13.vercel.app/#/login
- API deploy: https://fithub-api-production-ade31245.up.railway.app
- HTTP readiness deploy: 21/21 PASS.
- Local dự phòng: 21/21 PASS trước/sau restart; dữ liệu giữ nguyên; 33 migration áp dụng đủ trên Local.
- Mật khẩu và thông tin thẻ/OTP không nằm trong tài liệu/manifest bàn giao.

## Phần còn cần phối hợp

- Xác nhận Variables và lịch sử release/migration trên môi trường Railway/Supabase; URL không cho biết commit đang chạy.
- Quang kiểm tra Mobile/AI thật và phối hợp UC09 đúng giờ. Local chưa cấu hình Gemini key thật.
- Kiểm chứng Sandbox VNPay bằng merchant/test data được nhóm bàn giao riêng; HTTP smoke không tạo giao dịch.
- Kiểm tra camera/push trên thiết bị thật nếu nằm trong kịch bản.
- Dữ liệu/kịch bản Demo đầy đủ thuộc SCRUM-135; slide/video thuộc SCRUM-136/137.

Chốt phương án theo kế hoạch: Deploy là ứng viên chính sau HTTP readiness, Local luôn có dự phòng. Trước 18:00 ngày 11/12 xác nhận các phần cần dùng trong kịch bản; nếu còn lỗi chặn Demo thì chuyển Local làm chính và bàn giao trước 22:00.

## Tài liệu bàn giao

- src/docs/SCRUM-134-DEMO.md: vận hành, cấu hình, lệnh chạy lại và giới hạn.
- docs/test/SCRUM-134-ENVIRONMENT-REPORT.md: kiểm chứng thực tế.
- evidence/SCRUM-134/2026-12-10: báo cáo HTTP, log test/build và manifest.

Chưa đánh dấu Jira Done hoặc triển khai source nhánh mới lên remote chỉ dựa trên kết quả kiểm tra môi trường đang có.

## Cập nhật kiểm chứng ngày 11/12/2026

- Local đã dùng Gemini thật; lỗi đầu ra kế hoạch `30 seconds` không khớp validator được sửa bằng prompt/schema và chuẩn hóa alias đơn vị trước bước kiểm định. 26 test adapter/quy tắc và 13 test HTTP hồi quy đạt; 2 ca Gemini thật tạo draft thành công, chưa apply.
- API deploy hiện trả lời được hỏi đáp AI. Lỗi tạo kế hoạch được tái hiện trên deploy; cần phát hành backend đã sửa rồi kiểm tra lại APK. Không suy ra key/model/commit deploy từ kết quả Local.
- Đã kiểm tra APK trên Pixel_8 giả lập. Tài khoản demo HV001028 có 0 gói; 3 PT chưa có ca đăng ký ngày 11–17/12. QR/đặt lịch thành công còn cần dữ liệu demo phù hợp.
- Báo cáo mới: `docs/test/SCRUM-134-MOBILE-REPORT-2026-12-11.md`, `docs/test/SCRUM-134-ERROR-DIAGNOSIS-2026-12-11.md`, `docs/test/SCRUM-134-AI-PLAN-FIX-2026-12-11.md`. Phần nhận định Local chưa có key ở trên là trạng thái trước cập nhật này.
- Minh chứng mới nằm riêng dưới `evidence/SCRUM-134/2026-12-11/`; giữ nguyên ngày/commit của bộ minh chứng gốc ngày 10/12.
