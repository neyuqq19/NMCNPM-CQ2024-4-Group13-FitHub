# SCRUM-135 — Báo cáo triển khai Local

Ngày chạy **11/12/2026**, Asia/Saigon. Nhánh `feature/hop-scrum135-demo-data`, base `cc55eae46eea7426fd5b0a2eba657d9871c5301f`, working tree chưa commit. Origin/main vẫn ở `5d28947`; cần merge dependency SCRUM-134 trước khi chốt PR135 vào main.

## Thay đổi

- Thêm `npm run demo:fixtures`: mặc định plan không kết nối DB; `--apply` tạo fixture Local; `--check` chỉ đọc. Nhận runId và demoAt `+07:00`, report không ghi đè tệp đã có.
- Mỗi lượt tạo tài khoản Admin/Member/PT riêng, gói CASH đã xác nhận và invoice ISSUED, ca OPEN để đặt lịch, lịch riêng đã đủ 60 phút để hoàn thành, thiết bị READY/BROKEN và phiếu OPEN, check-in lịch sử.
- Transaction/khóa theo runId, UUID ổn định, account/role riêng, snapshot quyền lợi và giữ buổi PT nhất quán. Cùng runId không tạo trùng hay reset trạng thái/mật khẩu; cấu hình khác hoặc email va chạm bị từ chối/rollback.
- Chặn production, remote, schema/URL bất đồng; kiểm tra database thực tế và địa chỉ loopback. Không sửa guard để seed Supabase.
- Tách guard/UUID helper dùng chung với seed PA5 cũ; giữ nguyên kết quả UUID cũ.
- Mã thiết bị dùng cùng category lock/cách cấp số với API; không dùng hash quá lớn làm API kế tiếp tạo mã số mũ sai format. Mã hóa đơn theo INV-YYYYMMDD-NNNN, kỳ hạn gói thuộc danh sách database cho phép.
- Thêm test runner `npm run test:demo-fixtures`, test fixture và runbook `src/docs/SCRUM-135-DEMO-RUNBOOK.md`.

## Kiểm tra mới SCRUM-135

`npm run test:demo-fixtures`: **8/8 PASS**, database riêng fithub_test, port 54329, 33 migrations không phát sinh migration mới.

- Ngày/giờ thật, biên tháng, gym window, ID không hợp lệ; UUID seed PA5 cũ không đổi.
- Guard Local/production/remote/schema/URL; default CLI hoạt động khi port không có database và không có password, vì không kết nối.
- Hai apply đồng thời chỉ tạo một lượt. Check chỉ đọc; apply lại giữ số bản ghi và password. Đổi demoAt cùng runId bị chặn.
- Va chạm email rollback cả transaction; thiếu password, thời điểm cũ/quá xa, client kết nối database khác đều bị chặn.
- Hai lượt HTTP độc lập: login bằng tài khoản fixture; QR đủ điều kiện; list và đặt ca OPEN; ca trùng bị 409; Member không được phát QR PT; PT phát mã, Member hoàn thành; request lặp không tạo thêm hoa hồng; tiền hoa hồng đúng 50.000 VND.
- Member báo hỏng thiết bị READY; Admin xử lý phiếu của thiết bị BROKEN; trạng thái đồng bộ. Tạo thêm thiết bị qua API sau seed vẫn thành công.
- Báo cáo doanh thu đối chiếu aggregate Payment CONFIRMED trong kỳ, có check-in; các chỉ số thiếu lịch sử vẫn INSUFFICIENT_HISTORY. Apply lại không hồi sinh COMPLETED/RESOLVED, buổi còn lại không bị reset.

Bộ test HTTP dùng clock test để ổn định mốc 2030-03-01, không thay đồng hồ Windows hoặc giờ server Local/deploy. Dữ liệu test ở fithub_test; actor test được DEACTIVATED khi teardown, lịch sử thanh toán giữ nguyên. Không gọi Gemini hoặc gửi push thật trong suite.

Build API/CLI: **PASS**. `git diff --check`: **PASS**.

## Bộ dữ liệu Local qua CLI thực tế

- Đã chạy plan → apply → check → apply lại trên fithub (khác database test), report từng lần nằm riêng theo runId dưới `evidence/SCRUM-135/2026-12-11/`.
- `hop-1211-a` dùng demoAt 12:03 +07:00, đã qua check sẵn sàng vào thời điểm chạy. Trong giai đoạn phát triển đã sửa đúng 14 thiết bị fixture của SCRUM-135 trong Local/test có mã quá lớn, giữ ID/trạng thái/phiếu/history; không sửa dữ liệu deploy. Có biên bản riêng `fixture-code-repair.json`; report cũ không bị ghi đè, check sau sửa nằm trong tệp mới.
- `hop-1211-b` được tạo bằng mã nguồn cuối cho lượt bàn giao. Xem demoAt, tài khoản và readiness ở manifest/check của lượt này; không suy ra vẫn sẵn sàng nhiều giờ/ngày sau khi ca đã qua.
- API/Web Local được mở tại 3000/5173. Preflight dùng đồng hồ thật lúc **12:10 ngày 11/12** với `hop-1211-b`: **8/8 PASS** cho health, đăng nhập Admin/PT/Member, điều kiện gym QR, ca OPEN hiển thị, invoice ISSUED và báo cáo Admin. Token được logout, mã gym QR không lưu; không phát challenge UC09 hoặc tiêu thụ lịch. Đây là kiểm tra API chạy thực, chưa phải thao tác UI Web/Mobile.
- Report không có password, token, signing key hoặc mã UC09. Mật khẩu tài khoản mới lấy từ SEED_PASSWORD Local, không gửi vào Git.

## Hồi quy PA5: chưa đạt toàn bộ

Đã chạy kèm bộ PA5 acceptance hiện có. Lượt cuối toàn bộ **16 ca: 15 PASS, 1 FAIL**. Trong đó 8 ca mới SCRUM-135 đạt; 1 ca PA5 thất bại là:

`SCRUM-120 acceptance HTTP: reject versus resolve has one winner and complete audit`

Hai request xử lý sự cố đồng thời trả `[200,500]` thay vì `[200,409]`. Chẩn đoán riêng ghi nhận **Prisma P2028: Unable to start a transaction in the given time**. Chạy riêng cùng ca vẫn tái hiện, kể cả thử connection_limit=5; chưa khẳng định nguyên nhân sâu hơn và chưa sửa logic production của ca này trong SCRUM-135. Thay đổi debug tạm trong test đã được gỡ, file test PA5 không có diff.

Không đánh dấu toàn bộ hồi quy hay toàn dự án PASS. Lệnh `test:demo-fixtures` kiểm tra phần fixture mới; hồi quy rộng chạy riêng bằng `test:acceptance:pa5`, vẫn cần xử lý lỗi P2028 trước nghiệm thu toàn bộ.

## Phần còn lại trước bàn giao hoàn chỉnh

1. Merge/phát hành dependency SCRUM-134 cho môi trường định dùng; APK Railway cũ không thấy fixture Local.
2. Xử lý hoặc chốt riêng lỗi P2028 trong ca xử lý sự cố đồng thời; kiểm tra lại hồi quy PA5.
3. Diễn tập UI Web ↔ Mobile cùng Quang, xác nhận thời lượng 2,5 phút và lưu screenshot/biên bản đúng lượt. API tests không thay thế bước này.
4. Nếu chuyển sang staging/deploy, nạp dữ liệu bằng quy trình được chốt cho môi trường đó; seed Local tiếp tục khóa remote. Chưa thử VNPay Sandbox/thông báo thiết bị thật ở task này.

Chưa đổi trạng thái Jira, commit, push hoặc triển khai remote cho SCRUM-135 trong lần thực hiện này.
