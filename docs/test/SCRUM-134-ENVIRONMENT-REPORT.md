# SCRUM-134 — Báo cáo kiểm chứng môi trường

Ngày kiểm tra: 10/12/2026 (Asia/Saigon). Nhánh fix/hop-scrum134-demo-env, base 5d28947. Source đang ở working tree chưa commit; file hash nằm trong manifest. Không gán các kiểm tra này cho một commit chưa tồn tại hoặc cho commit deploy chưa xác định.

## Kết quả

| Kiểm tra | Kết quả |
| --- | --- |
| Unit/config tests: DSN/secret/provider/redaction/Firebase JSON/health | 9/9 PASS |
| Notifications và PA5 HTTP acceptance regression trên Local fithub_test | 19/19 PASS |
| Generate, 33 migration và build contracts/API/Web qua demo:prepare | PASS |
| Docker image build, workspace prune backend/contracts | PASS |
| Docker runtime trên database container mới riêng | 6/6 PASS |
| Deploy HTTP readiness với Admin/PT | 21/21 PASS |
| Local HTTP readiness trước restart | 21/21 PASS |
| Local HTTP readiness sau restart cả DB/API/Web | 21/21 PASS |
| Số lượng dữ liệu nghiệp vụ Local sau restart | Giữ nguyên |
| Local config check | PASS core, WARN thiếu AI thật và push mô phỏng |
| git diff --check, syntax checks các CLI mới | PASS |

## Môi trường kiểm chứng

- Web hiện có: https://fithubgroup13.vercel.app/#/login; entry asset được đọc từ HTML công khai.
- API được xác định trong bundle Web: https://fithub-api-production-ade31245.up.railway.app.
- Local: API 3000, Web preview 5173, PostgreSQL 54329 trên cluster src/.local/postgres. Cổng mặc định 55432 bị Windows/Hyper-V giữ trong dải excluded 55370–55469 ở máy kiểm tra, nên đổi cả hai URL Local sang 54329, không sửa cấu hình remote hay dải cổng hệ thống.
- Docker: image fithub-demo:scrum134; ID nằm trong container-runtime.json. Database PostgreSQL container riêng, không dùng Supabase hoặc dữ liệu Local. Chạy migration trên database mới, tạo fixture ngẫu nhiên, login, restart API, kiểm tra session và dữ liệu giữ nguyên; đã dọn container/network kiểm thử.
- Build còn cảnh báo bundle Web lớn và QR static/dynamic import có sẵn. Không thay đổi frontend nghiệp vụ.

## Những gì HTTP readiness thực sự kiểm tra

Web trả HTML/asset và bundle chứa API origin được chọn; health có truy vấn DB; CORS cho phép Web; API riêng tư trả 401 khi ẩn danh. Admin/PT login/session/read/logout thành công; Admin đọc hội viên/thiết bị/sự cố/hoa hồng/báo cáo; PT đọc hoa hồng của mình và bị chặn báo cáo Admin bằng 403. Chỉ login/logout tạo/thay đổi phiên kiểm tra; không tạo thanh toán, hoàn thành PT, sửa sự cố hay gọi AI/push trên deploy.

## Giới hạn chưa được tính PASS

- Bản deploy hiện có chưa được chứng minh chạy source của nhánh này; chưa đối chiếu Variables, migration history hoặc release commit trên Railway/Supabase.
- Local chưa có Gemini key thật. --require-ai sẽ không chấp nhận thiếu key; không dùng FAKE AI làm minh chứng thật.
- Chưa kiểm chứng camera/QR qua thiết bị thật, Member/AI, nhận FCM trên handset hoặc một giao dịch qua VNPay Sandbox.
- Không lưu số thẻ/OTP hoặc mật khẩu demo trong repository. Thông tin test thanh toán bàn giao riêng theo nhóm.
- Chưa seed bộ dữ liệu/kịch bản mới cho SCRUM-135; prepare mặc định không seed/reset dữ liệu.
- Chưa commit/push hoặc chuyển Jira Done. HTTP readiness đạt không đồng nghĩa toàn bộ kịch bản PA5 đã nghiệm thu.

## Minh chứng

deploy-http-final.json, local-http-before-restart.json, local-http-after-restart.json, local-restart.json, container-runtime.json, demo-tests.log, backend-regression.log, local-prepare.log, local-config.log, local-stop-db.log và docker-build.log nằm trong evidence/SCRUM-134/2026-12-10. Lượt HTTP đầu 20 mục được giữ riêng; lượt cuối thêm kiểm tra API target thành 21 mục. Manifest ghi thời gian, branch/base, trạng thái source, hash và giới hạn; các minh chứng cũ giữ nguyên ngày/commit gốc.
