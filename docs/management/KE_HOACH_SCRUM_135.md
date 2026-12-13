# SCRUM-135 — Kế hoạch dữ liệu và kịch bản Demo Web Admin/PT

Ngày lập: **11/12/2026**, Asia/Saigon. Phần dưới ghi phương án đã chốt; tiến độ triển khai Local được cập nhật ở cuối. Chưa thay dữ liệu deploy hay trạng thái Jira.

## Nhiệm vụ đã đối chiếu Jira

- [SCRUM-135](https://nmcnpmg14.atlassian.net/browse/SCRUM-135): **[PA5-Demo] Chuẩn bị dữ liệu lịch PT/sự cố/doanh thu và kịch bản Demo Web Admin & PT (UC04, 05/15, 09, 11, 17)**.
- Assignee: `trinhvanhop365`; Sprint 6; trạng thái **To Do**; priority Medium; hạn Jira **13/12/2026**.
- Jira hiện chưa có description, attachment hoặc comment. Phạm vi chi tiết/tiêu chí dưới đây là đề xuất từ tiêu đề Jira, hướng dẫn PA5 trong repo và kết quả kiểm tra, không phải acceptance criteria đã được ghi trên Jira.
- [SCRUM-136](https://nmcnpmg14.atlassian.net/browse/SCRUM-136) là slide 15–16; [SCRUM-137](https://nmcnpmg14.atlassian.net/browse/SCRUM-137) là video backup Web 1080p, tối đa 2,5 phút. Cả hai giao cùng người, đang To Do, hạn 15/12; dùng đầu ra SCRUM-135 để làm tiếp.

## Điểm xuất phát

- SCRUM-134 đã push commit `cc55eae46eea7426fd5b0a2eba657d9871c5301f`, nhánh `fix/hop-scrum134-demo-env`. Bộ công cụ Local/demo và bản sửa định dạng kế hoạch AI đã kiểm tra ở Local; chưa chứng minh backend deploy đã nhận bản sửa.
- Kiểm tra deploy ngày 11/12: Member demo HV001028 có 0 gói; cả 3 PT có 0 ca đăng ký trong 11–17/12. Đây là dữ liệu còn thiếu cho luồng QR/đặt lịch.
- `src/backend/prisma/seed-pa5.ts` đã có fixture Local: tài khoản riêng, gói/PT, một lịch hoàn thành, thiết bị và dữ liệu báo cáo. Tận dụng logic này thay vì viết lại toàn bộ.
- Seed PA5 hiện chỉ cho Local fithub/fithub_test, giữ trạng thái đã xử lý và mật khẩu cũ; một số mã fixture cố định và lịch gắn với ngày chạy đầu. Cần hỗ trợ nhiều lần diễn tập và thời điểm demo cụ thể.
- Hướng dẫn PA5 yêu cầu chạy thông Web ↔ Mobile cùng Quang trước 13/12 lúc 22:00. Tài liệu có ngày demo chính 19/12 và cả checklist cũ 18/12; công cụ mới nhận thời điểm cấu hình, không đóng cứng ngày đó vào code.

## Phạm vi trong repo và việc vận hành

| Trong repo | Vận hành/bàn giao ngoài code |
| --- | --- |
| Công cụ tạo fixture có runId, demoAt, kiểm tra trước khi ghi | Chốt môi trường chính Local hay staging/deploy và giờ diễn tập |
| Mở rộng/reuse seed PA5, dữ liệu gói/PT/sự cố/báo cáo nhất quán | Đăng nhập sẵn Web Admin/PT và Mobile đúng Member |
| Kiểm tra điều kiện demo, manifest dữ liệu và báo cáo kết quả | Chạy cùng Quang, thống nhất tín hiệu chuyển màn hình |
| Runbook kịch bản Web khoảng 2,5 phút và cách chạy lại | Bàn giao screenshot, liên kết báo cáo cho bước slide/video |

Không đưa việc làm slide/video vào SCRUM-135. Không sửa điều kiện thời gian UC09, quy tắc thanh toán, bảo mật hoặc số liệu báo cáo chỉ để demo chạy qua.

## Bước 1 — Chốt môi trường và bộ dữ liệu, 0,5–1 giờ

1. Lấy `main` đã nhận SCRUM-134 làm base; đề xuất nhánh **`feature/hop-scrum135-demo-data`**, theo mẫu loại công việc/tên người-mã SCRUM-mô tả của các nhánh trước. Nếu PR134 chưa merge mà cần làm sớm, phát triển phụ thuộc `cc55eae`, ghi rõ dependency và không tạo PR lặp toàn bộ diff134 vào main.
2. Local là nơi triển khai và nghiệm thu fixture trước. Chốt `demoAt` có múi giờ `+07:00`, `runId` riêng cho từng buổi và bộ tài khoản sẽ dùng.
3. Lập mapping Admin/PT/Member nhất quán cho Web và Mobile; không giả định seed `pa5.*` là tài khoản đang đăng nhập `trainer@fithub.vn` hoặc Member demo HV001028. Mặc định tạo tài khoản demo riêng, có thể chọn tài khoản đã có nếu đúng role/profile.
4. Kiểm tra migration, quyền REPORTS_VIEW, signing secret, chế độ thanh toán và trạng thái provider. Nếu đưa AI vào đoạn Mobile, bản sửa134 phải có mặt ở backend tương ứng.

## Bước 2 — Công cụ fixture có thể chạy lại, 2–3 giờ

Đề xuất thêm `src/scripts/demo-fixtures.mjs` hoặc entrypoint TypeScript tương đương và tách phần seed dùng lại thành hàm, không import module seed đang tự chạy main.

- Giao diện dự kiến: `npm run demo:fixtures -- --demo-at=<ISO+07:00> --run-id=<id>` chỉ hiển thị kế hoạch; `--apply` thực hiện trên Local sau khi kiểm tra. `--check` chỉ kiểm tra bộ đã tồn tại.
- Giữ guard Local hiện tại; không dùng seed này với Supabase/Railway. Với staging dùng API nghiệp vụ hoặc quy trình nạp fixture riêng sau khi chốt đúng môi trường và quyền thao tác; không mở guard remote của seed Local.
- Validation thời gian/runId và môi trường trước transaction. Khóa theo runId; mã fixture có namespace để không trùng dữ liệu dùng thật.
- Chạy lại cùng runId không nhân đôi gói, thanh toán, lịch, phiếu hoặc doanh thu; không reset mật khẩu hay trạng thái COMPLETED/RESOLVED. Buổi diễn tập tiếp theo dùng runId mới thay vì hồi sinh dữ liệu đã tiêu thụ.
- Xuất manifest runId, môi trường, thời điểm tạo/demo, ID nghiệp vụ, trạng thái và số liệu đối chiếu. Không xuất password, session token, signing key, QR hoặc mã xác nhận còn hiệu lực.

### Bộ dữ liệu tối thiểu

| Nhóm | Fixture cần có | Điều kiện kiểm tra |
| --- | --- | --- |
| Hội viên/gói | 1 Member ACTIVE, gói gym/PT đã thanh toán, ít nhất 2 buổi PT khả dụng | Thanh toán CONFIRMED, snapshot gym access và hạn/khung giờ hợp lệ; không coi chỉ ACTIVE là đủ |
| UC08 đặt lịch | PT hoạt động và ít nhất 1 ca OPEN trong tương lai | Ca >=60 phút, đúng giờ Việt Nam, không trùng hoặc quá giờ; dùng cho đặt lịch thực tế nếu diễn tập có bước này |
| UC09 hoàn thành | Lịch riêng CONFIRMED, ptSessionState HELD, slot BOOKED | Ca dài >=60 phút và endTime <= thời điểm phát mã; đúng PT/Member; gói còn hiệu lực và số buổi held/remaining nhất quán |
| UC11 sự cố | Thiết bị demo riêng OPERATIONAL để báo hỏng và 1 thiết bị/phiếu OPEN riêng | Không có phiếu mở trùng ngoài ý muốn; cập nhật thiết bị/sự cố đúng state machine |
| UC17 báo cáo | Thanh toán được xác nhận, hóa đơn và check-in/PT trong kỳ chọn | Doanh thu đối chiếu với thanh toán; mã không thuộc prefix bị report loại; mốc ngày theo Việt Nam; không bịa chỉ số INSUFFICIENT_HISTORY |

UC08 và UC09 dùng **hai lịch khác nhau**: ca đặt mới ở tương lai và ca đã kết thúc để hoàn thành. Không trình bày hai bước đó như một ca vừa được tập đủ 60 phút trong vài giây.

Seed Local có thể tạo fixture lịch lịch sử nhất quán để diễn tập UC09. Trên staging nếu chỉ dùng API nghiệp vụ, phải đăng ký/đặt lịch trước giờ chạy ít nhất một ca 60 phút và đợi kết thúc; không sửa giờ máy chủ hoặc ép trạng thái bằng API trái quy trình. Thời điểm phát QR/mã nằm ở bước live, mã có hạn 60 giây nên không phát sẵn rồi lưu vào runbook.

## Bước 3 — Kiểm chứng nghiệp vụ và dữ liệu, 1–2 giờ

1. Tạo fixture trên database test Local; chạy hai lần cùng runId, so sánh số bản ghi/số tiền; xác nhận không thay tài khoản/trạng thái đã có. Test runId mới tạo bộ diễn tập độc lập và không nhân đôi dữ liệu cũ.
2. Test ranh giới thời gian: ngày Việt Nam, thời điểm ca chưa kết thúc/đã kết thúc, gói hết hạn, ca xung đột, mã hết hạn/dùng lại và role không phù hợp. Các trường hợp không đủ điều kiện phải bị chặn.
3. Diễn tập API/Web/Mobile: gói hợp lệ → QR; ca OPEN → booking; lịch đã kết thúc → phát mã → Member xác nhận COMPLETED; kiểm tra hoa hồng đúng giá cấu hình, ghi đúng một lần khi request lặp.
4. Báo sự cố trên thiết bị demo, xử lý bằng Admin; kiểm tra trạng thái phiếu và thiết bị đồng bộ. Đọc báo cáo cùng khoảng ngày, đối chiếu số tiền/doanh thu/check-in/PT với fixture, CSV nếu UI có hỗ trợ.
5. Tiền mặt và VNPay mô phỏng/Sandbox phải được ghi rõ là hai chế độ khác nhau. Không đánh dấu Sandbox PASS từ dữ liệu seed hoặc endpoint mô phỏng; test Sandbox thật cần merchant và quy trình riêng.
6. Không đăng nhập API bằng cùng Member trong lúc Quang đang dùng APK: hệ thống thu hồi phiên Member cũ khi đăng nhập thiết bị khác. Dùng fixture kiểm thử riêng hoặc chạy lần lượt, khôi phục phiên trước bàn giao.

## Bước 4 — Kịch bản Web 2,5 phút và diễn tập chung, 1–1,5 giờ

| Thời lượng | Người/màn hình | Thao tác |
| --- | --- | --- |
| 0:00–0:30 | Hợp, Web Admin | Mở hội viên/gói, thanh toán/hóa đơn đã xác nhận; giới thiệu luồng UC04/05/15 |
| 0:30–1:15 | Hợp Web PT ↔ Quang Mobile | Mở lịch riêng đã kết thúc; phát QR/mã mới; Member xác nhận; Web thấy COMPLETED và hoa hồng |
| 1:15–1:55 | Hợp, Web Admin | Mở phiếu OPEN/thiết bị demo, xử lý một bước và kiểm tra cập nhật |
| 1:55–2:30 | Hợp, Web Admin | Mở báo cáo vận hành đúng kỳ, chỉ số có dữ liệu, đối chiếu và chuyển sang phần Mobile/AI |

Chạy thử tối thiểu hai lượt với runId riêng. Runbook ghi URL/route thực tế, tài khoản theo role, mã nghiệp vụ cần tìm, điều kiện trước bước, kết quả mong đợi và nhánh dự phòng nếu mạng/camera lỗi. Mật khẩu bàn giao riêng. Không mở form dài hoặc đợi ca kết thúc trong đoạn trình bày 2,5 phút.

## Đầu ra và tiêu chí nghiệm thu đề xuất

- Công cụ fixture/kiểm tra và test chạy lại được trên Local, không cần sửa tay ngày trong code.
- Manifest xác định đúng bộ dữ liệu đang diễn tập; dữ liệu đã tiêu thụ không bị reset và có đường chuẩn bị lượt mới.
- Có bằng chứng thực tế cho UC09 COMPLETED/hoa hồng, UC11 trạng thái đồng bộ và UC17 số liệu đối chiếu; phần chưa chạy được được ghi rõ BLOCKED/FAIL.
- Runbook Web Admin/PT khoảng 2,5 phút và minh chứng kiểm tra dữ liệu/kịch bản. Mốc diễn tập cùng Mobile **13/12/2026 22:00** thuộc phân công PA5 tổng thể, không phải điều kiện nghiệm thu SCRUM-135 được ghi trên Jira.
- Minh chứng ở `evidence/SCRUM-135/<ngày-chạy>/<runId>/`, ghi môi trường, timestamp, commit/source hash thật; không đổi ngày/commit của minh chứng cũ và không gán Local PASS cho deploy.
- Sau khi nghiệm thu SCRUM-135 mới dùng screenshot/kịch bản để làm SCRUM-136 và quay SCRUM-137.

Ước lượng đề xuất: **5,5–8,5 giờ** công việc, chưa gồm thời gian chờ quyền staging/merge134, đợi ca PT kết thúc hoặc phối hợp diễn tập. Mục tiêu: 11/12 chốt/tạo fixture Local, 12/12 hoàn thiện kiểm chứng/runbook, 13/12 diễn tập chung và bàn giao.

## Nguồn

- Jira SCRUM-135/136/137 được đọc trực tiếp ngày 11/12/2026. Tìm kiếm ngữ nghĩa toàn bộ backlog hiện bị giới hạn Rovo credit; không tuyên bố đã liệt kê hết mọi nhiệm vụ của tài khoản.
- `docs/management/pa5-hoan-thien/04-Hop-Moi-truong-Demo-va-Demo-Web-Admin-PT.md`.
- `src/backend/prisma/seed-pa5.ts`, `modules/pa5/completion.service.ts`, `modules/trainers/working-slots.service.ts`, `modules/pt-bookings/pt-bookings.service.ts`, `modules/pa5/reports.service.ts`.
- `docs/test/SCRUM-134-ERROR-DIAGNOSIS-2026-12-11.md` và `docs/test/SCRUM-134-AI-PLAN-FIX-2026-12-11.md`.

## Tiến độ triển khai ngày 11/12/2026

- Đã tạo nhánh `feature/hop-scrum135-demo-data` từ dependency `cc55eae` vì origin/main chưa nhận SCRUM-134.
- Đã triển khai `demo:fixtures` (plan/apply/check), fixture theo runId, guard Local, báo cáo không ghi đè và test; `test:demo-fixtures` đạt 8/8. Hai lượt diễn tập HTTP đầy đủ chạy trong fithub_test với clock test.
- Đã tạo hai bộ Local và kiểm tra bộ `hop-1211-b` qua API thật: 8/8 preflight đạt, không tiêu thụ lịch. Build API đạt. Runbook ở `src/docs/SCRUM-135-DEMO-RUNBOOK.md`.
- Hồi quy rộng có 1 lỗi P2028 ở ca reject/resolve đồng thời (15/16 đạt); chưa nghiệm thu toàn bộ dự án. Cần xử lý lỗi này và diễn tập UI cùng Quang trước bàn giao cuối.
- Xem `docs/test/SCRUM-135-IMPLEMENTATION-REPORT.md` và `evidence/SCRUM-135/2026-12-11/`. Chưa commit/push/deploy SCRUM-135.

## Hoàn thiện kỹ thuật ngày 12/12/2026

- Đã sửa lỗi P2028 trước khi mở transaction ở luồng reject/resolve: retry tối đa một lần khi callback chưa chạy, không replay giao dịch đã ghi. Hai lần không lấy được transaction trả 503 TRANSACTION_BUSY. Có 5 test riêng bảo vệ quy tắc retry.
- Nghiệm thu backend mới đạt 21/21, gồm fixture/rules, transaction và hồi quy PA5; build API đạt.
- Đã chạy luồng UI thực qua ba session: Web PT phát mã → Member trên Mobile Web xác nhận COMPLETED → Admin nghiệm thu RESOLVED/OPERATIONAL → báo cáo vận hành. Hoa hồng đúng một bản ghi 50.000 VND. Đây là kiểm thử tự động Local, chưa phải diễn tập người dùng trên điện thoại.
- Bộ Local mới `hop-1212-a`, demoAt 12/12/2026 10:25 +07:00, plan/apply/check/reapply thành công; preflight API giờ thực đạt 8/8, chưa tiêu thụ lịch. Buổi khác dùng runId mới, không reset lượt cũ.
- Hồ sơ mới: `docs/test/SCRUM-135-ACCEPTANCE-2026-12-12.md`, `evidence/SCRUM-135/2026-12-12/`. Bản 11/12 giữ nguyên. Phạm vi dữ liệu/kịch bản SCRUM-135 đã hoàn thành và kiểm chứng Local đạt. Buổi Hợp ↔ Quang/điện thoại thật thuộc kế hoạch PA5 tổng thể, không chặn nghiệm thu SCRUM-135. Chưa push/deploy hoặc chuyển Jira Done.
