# SCRUM-135 — Nghiệm thu kỹ thuật ngày 12/12/2026

Nhánh `feature/hop-scrum135-demo-data`, base `cc55eae46eea7426fd5b0a2eba657d9871c5301f` (dependency SCRUM-134). Kết quả chạy trên working tree chưa commit; `testedCommit=null`, source SHA-256 trong manifest. Không gán commit base làm commit đã kiểm thử. origin/main vẫn ở `5d28947` tại lần fetch ngày 12/12.

## Kết quả

| Kiểm tra | Kết quả | Minh chứng |
| --- | --- | --- |
| Fixture/rules, transaction và hồi quy PA5 | 21/21 PASS | `evidence/SCRUM-135/2026-12-12/backend-tests.log` |
| Build API | PASS | `evidence/SCRUM-135/2026-12-12/build-api.log` |
| UI Web Admin/PT ↔ Member Mobile Web | PASS | Thư mục `ui135-*`, `result.json`, 4 ảnh và log UI trong thư mục ngày 12/12 |
| Dữ liệu Local mới hop-1212-a | Plan/apply/check/reapply PASS | `hop-1212-a/*.json` |
| Preflight API Local giờ thực | 8/8 PASS, 10:22 giờ Việt Nam | `hop-1212-a/live-api-preflight.json` |

Các lần chạy ngày 11/12 được giữ nguyên ở thư mục cũ, bao gồm kết quả hồi quy FAIL tại thời điểm đó. Kết quả mới không sửa ngày, commit hoặc source hash của minh chứng cũ.

## Lỗi đã xử lý

Ca reject/resolve đồng thời từng trả [200,500], với Prisma P2028 `Unable to start a transaction in the given time`. Bằng chứng xác định lỗi ở bước lấy transaction trước callback; chưa kết luận nguyên nhân sâu hơn của pool. `transactionWithStartRetry` chỉ thử lấy lại một lần khi callback chưa chạy. Nếu cả hai lần thất bại trả 503 TRANSACTION_BUSY; không retry lỗi trong callback/commit hay conflict nghiệp vụ. Lock Equipment → Incident, audit và state machine được giữ nguyên. Test tích hợp hiện đạt một yêu cầu 200, một yêu cầu 409 và audit đầy đủ.

Đã thêm 5 unit test cho retry đúng một lần, hai lỗi trước callback không ghi dữ liệu, không replay callback đã chạy, lỗi execution/commit/domain và lỗi kết nối khác. Chỉ hai luồng reject và resolve-maintenance dùng helper này.

Trong kiểm thử UI, đồng hồ giả ban đầu làm bước tương tác Mobile chờ quá hạn. Chuyển sang `page.clock.setFixedTime` để cố định Date và giữ timer/animation hoạt động. Đây là sửa test harness. Dependency expo-notifications có sẵn trong lockfile nhưng thiếu ở node_modules đã được cài lại đúng bản; package-lock không thay đổi.

## Luồng đã chạy

Ba browser context độc lập đăng nhập qua UI. PT chọn đúng lịch riêng đã kết thúc và phát mã mới; Member nhập mã trên Mobile Web, xác nhận COMPLETED; Web PT làm mới thấy hoàn thành. Admin nhập biên bản, nghiệm thu phiếu RESOLVED và thiết bị OPERATIONAL, sau đó áp dụng kỳ báo cáo. Database xác nhận đúng một hoa hồng 50.000 VND. Mã xác nhận chỉ dùng trong bộ nhớ; không lưu vào report. Screenshot chụp sau hoàn thành/đóng QR. Trace tắt.

UI test dùng fithub_test và giờ nghiệp vụ test 12/12/2026 12:00 +07:00; không thay giờ máy hoặc server deploy. Thời gian chạy tự động không phải thời lượng buổi trình bày 2,5 phút. Các tài khoản test bị vô hiệu hóa sau lượt chạy; không dùng chúng để đăng nhập demo.

Fixture bàn giao `hop-1212-a` nằm trên fithub Local, demoAt 10:25 +07:00. Preflight giờ thực xác nhận health, ba role login, gym QR đủ điều kiện, ca OPEN, invoice ISSUED và báo cáo. Không phát mã hoàn thành, không tiêu thụ lịch. Tài khoản đọc trong check.json; mật khẩu lấy từ SEED_PASSWORD trong backend/.env bị ignore. Lượt này có cửa sổ thời gian cụ thể, cần tạo runId mới cho lần diễn tập sau.

## Bàn giao

Runbook: `src/docs/SCRUM-135-DEMO-RUNBOOK.md`. Từ src chạy `npm run demo:local`; Web `http://127.0.0.1:5173/#/login`, API `http://127.0.0.1:3000`. Chuẩn bị lượt mới bằng demo:fixtures plan/apply/check trước buổi chạy. Admin và PT dùng profile/session tách biệt. Mobile phải trỏ đúng API Local, APK Railway cũ không thấy dữ liệu này.

Phạm vi SCRUM-135 về chuẩn bị dữ liệu và kịch bản Demo Web Admin/PT đã hoàn thành và kiểm chứng Local đạt. Diễn tập Hợp ↔ Quang trước 13/12/2026 22:00 là mốc trong tài liệu phân công PA5 tổng thể, không được ghi thành yêu cầu của Jira SCRUM-135 và không dùng để chặn nghiệm thu task này. Kết quả UI Mobile Web không chứng minh native APK/camera hoặc buổi diễn tập hai người. Chưa nghiệm thu deploy/VNPay Sandbox/AI trong phạm vi báo cáo này; fixture thanh toán dùng CASH. Slide/video thuộc SCRUM-136/137. Chưa commit/push/deploy SCRUM-135, chưa chuyển Jira Done.
