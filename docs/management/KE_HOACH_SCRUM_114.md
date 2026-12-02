# Kế hoạch triển khai SCRUM-114 — Backend UC09, UC11, UC17

Ngày lập: **02/12/2026**, giờ Việt Nam. Đây là kế hoạch, chưa phải kết quả triển khai.

## 1. Phạm vi và căn cứ

- Thông tin Jira do người dùng cung cấp: `[BE] Phát triển API và dữ liệu cho UC09, UC11, UC17`, In Progress, Sprint 6, 10 story points, assignee `trinhvanhop365`, bắt đầu 01/12/2026, hạn 02/12/2026, priority Medium, reporter Nguyễn Hữu Quyền. Chưa đọc được comments/linked issues trực tiếp từ Jira; không suy diễn chúng từ mã task.
- Đã đọc file người dùng cung cấp `C:/Users/LENOVO/Downloads/Hop-Backend.md`, phiên bản 0.3 ngày 27/11/2026. Đây là tài liệu tham chiếu nghiệp vụ; các mục ghi “đề xuất cần chốt” chưa trở thành quyết định đã duyệt. Các phần UC12/14 trong file là tham chiếu cũ, không phải deliverable của Hợp.
- Baseline: `main`, commit `15a183f`. Main đã đồng bộ origin; typecheck contracts/backend/web/mobile đạt trong phiên cập nhật. Còn `.review/` là dữ liệu rà soát cũ trên máy, không xóa, reset hoặc đưa vào commit mới.
- Dùng NestJS/Prisma/PostgreSQL hiện có; không tạo backend riêng, không mở rộng phạm vi sang UI hoặc AI.
- Nhánh dự kiến khi bắt đầu code: `codex/scrum-114-backend`. Chưa tạo nhánh hoặc sửa implementation trong bước lập kế hoạch.

Các API contract và UCSpec mà file đính kèm dẫn chiếu chưa có trong repository/bộ file cung cấp; tìm `api-contracts` và tên contract UC11 trên Drive chưa có kết quả. Route đã nêu trong file được dùng làm baseline đề xuất, không bịa field còn thiếu.

## 2. Hiện trạng đã xác minh trong code

| UC | Tái sử dụng | Khoảng trống |
|---|---|---|
| UC11 | `modules/equipments`, Equipment/EquipmentIncident/EquipmentHistory, report/resolve/retire Admin, audit | Lookup an toàn cho Member/PT, incident type, ảnh và quyền file, idempotency/rate limit, API reporter/Admin riêng |
| UC09 | `modules/pt-bookings`, ownership, row lock/transaction, Appointment `COMPLETED`, PT session `HELD`/`CONSUMED` | QR phát/xác nhận hoàn tất, challenge dùng một lần, commission ledger, completion request idempotency |
| UC17 | Payment CONFIRMED/confirmedAt, MemberProfile.createdAt, CheckInRecord.checkedInAt, dashboard Admin | Reports module, contract metric, nguồn refund, lịch sử slot/membership, capability REPORTS_VIEW |

Lưu ý tương thích: enum trạng thái thiết bị thật là **OPERATIONAL**, không phải AVAILABLE như ví dụ fixture trong file. Giữ enum hiện có, ghi rõ mapping trong contract. `GET /api/dashboard` và `DashboardDto` giữ nguyên. Push adapter hiện là mô phỏng. Không dùng `CANCELLED` để suy ra refund, hoặc trạng thái slot/membership hiện tại để suy ngược lịch sử.

## 3. Chốt contract trước implementation

Hợp chuẩn bị bản đề xuất; Liệu đối chiếu UC09/11, Quyền đối chiếu UC17, Trí đối chiếu fixture/expected result. Không tự gửi tin nhắn hoặc cập nhật Jira thay các thành viên.

| Quyết định | Đề xuất để review | Ảnh hưởng nếu chưa chốt |
|---|---|---|
| QR completion | Challenge HMAC/nonce, hash lưu DB, TTL 60 giây; chỉ phát và xác nhận sau slot.endTime; cấp lại thu hồi challenge chưa dùng cũ | TTL, điều kiện giờ và hành vi cấp lại vẫn là đề xuất; không tuyên bố đo được 60 phút tập thực tế |
| Commission | Config `PT_COMMISSION_PER_SESSION_VND=50000`, validate integer VND không âm; snapshot khi hoàn tất, unique appointmentId | Đây là mức demo đã chọn trong tài liệu, không suy ra tiền theo giá gói; không xây payout |
| Incident | Bảng incidentType → severity/status; OTHER cần mô tả; semantics bổ sung khi đã có OPEN; giới hạn rate và requestId scope | Không tự chọn loại/mức độ, merge báo cáo hay tự đóng thiết bị thiếu contract |
| Ảnh UC11 | Tối đa 3 ảnh, upload riêng; chốt MIME, dung lượng, TTL, storage adapter, quyền đọc/xóa và lỗi file | Mock có thể dùng cho test adapter; không tính là bàn giao upload thực tế |
| Reports permission | Đề xuất ADMIN-only cho phiên bản đầu; REPORTS_VIEW chỉ thêm sau quyết định rõ và guard/seed tương ứng | Không mở báo cáo cho mọi role, không chỉ ẩn nút frontend |
| Reports semantics | Chốt new member/verified member, cohort churn, denominator utilization, max range, bucket, dataStatus/nullability | Metric thiếu nguồn trả null/reason; không tự công bố số 0 hoặc tỷ lệ |

Đầu ra giai đoạn: Markdown contract cho từng UC, DTO/error table, request/response mẫu và bảng quyết định có trạng thái `proposed/confirmed`. Mẫu là ví dụ thiết kế, không phải response đã chạy thật.

## 4. Work packages và thứ tự thực hiện

### A. Chuẩn bị và schema — khoảng 0,5–1 ngày công

1. Tạo nhánh từ main mới nhất; ghi commit nền, môi trường và trạng thái Git.
2. Đọc đủ UCSpec/contract chính thức khi được cung cấp; đối chiếu các quyết định ở mục 3.
3. Tạo migrations mở rộng có tên riêng cho UC11/09. Giữ incident cũ: trường mới nullable hoặc có phân loại legacy rõ ràng; không gán incidentType/ảnh/commission giả.
4. Soát unique/index/FK và thứ tự khóa với UC08/UC10. Không sửa migration PA4 đã áp dụng. Có cách khôi phục ứng dụng tương thích; ưu tiên roll-forward thay lệnh drop dữ liệu.
5. Bổ sung shared DTO và cấu hình placeholder; không đưa secret vào repository.

### B. UC11 — khoảng 1,5–2,5 ngày công

**Điểm sửa:** `modules/equipments` và module/service incident riêng nếu cần, schema/migration, shared DTO, notifications integration.

1. API lookup Member/PT nhận đúng một định danh QR hoặc mã máy; trả summary an toàn, phân biệt not found và retired. Không mở quyền route Admin hiện có.
2. Thiết kế upload adapter và metadata attachment; validate chủ file, MIME, kích thước, expiry, tối đa 3 ảnh. Dùng file ID/handle, không base64 JSON hoặc URL tùy ý.
3. Tạo/bổ sung phiếu theo contract: reporter từ session; validate type/OTHER; severity do server suy ra. Khóa Equipment rồi đọc OPEN incident để tránh race, định nghĩa rõ duplicate và requestId reuse.
4. Một transaction lưu phiếu/attachments/history/audit và bản ghi yêu cầu thông báo. Dùng outbox hoặc cơ chế durable tương đương có unique dedupe; gửi push sau commit, push lỗi không làm mất phiếu. Không mở rộng enum Notification hiện có mà bỏ sót bộ lọc inbox/client.
5. API Admin list/detail có phân trang/filter; reporter chỉ đọc/bổ sung phiếu của chính mình. Giữ resolve/retire UC10 hoạt động với incident mới lẫn legacy.

**Cổng nghiệm thu:** validation/ownership, race hai reporter, retry và rate limit không tạo trùng; ảnh sai bị từ chối; lỗi push vẫn đọc được incident; test UC10 cũ đạt.

### C. UC09 — khoảng 1–2 ngày công

**API baseline từ tài liệu:**

- `POST /api/appointments/:appointmentId/completion-qr` — TRAINER sở hữu lịch.
- `POST /api/appointments/:appointmentId/confirm-completion` — MEMBER sở hữu lịch, nhận requestId và qrPayload.

1. Thêm challenge model (hash, thời điểm/expiry/consumption, appointment/trainer FK), `CommissionAccrual` unique appointmentId, storage kết quả idempotency. Không lưu/log raw QR.
2. Phát challenge chỉ khi lịch CONFIRMED và đủ điều kiện thời gian đã chốt. Secret ở backend, thời gian lấy từ server có clock injection cho test.
3. Xác nhận trong transaction với thứ tự khóa tương thích UC08: kiểm tra quyền/trạng thái/thời gian/challenge, COMPLETED + HELD → CONSUMED, tạo accrual snapshot, consume challenge, audit và idempotency result.
4. Không trừ thêm `ptSessionsRemaining`: buổi đã được giữ từ UC08. Unique/transaction bảo vệ cạnh tranh với confirm khác và Admin NO_SHOW.
5. Retry cùng requestId/payload trả kết quả cũ kể cả challenge đã consumed; cùng ID khác payload trả 409. Chốt scope idempotency theo actor/action và lưu fingerprint không chứa raw QR.
6. Xử lý reminder còn lại sau completion theo cơ chế hiện có; notification failure không làm sai ledger.

**Cổng nghiệm thu:** đúng/sai PT/Member, QR sai chữ ký/lịch/expiry, cấp lại, replay sau restart; hai confirm và confirm đua NO_SHOW chỉ có một trạng thái cuối; rollback không để thiếu commission; config thay đổi không sửa snapshot cũ; cancel/NO_SHOW không có accrual.

### D. UC17 — khoảng 1–1,5 ngày công cho metric có nguồn hiện tại

**API baseline:** `GET /api/reports/operations?from=YYYY-MM-DD&to=YYYY-MM-DD&bucket=DAY|MONTH|YEAR` trong `modules/reports`; đăng ký AppModule, không sửa contract dashboard cũ.

1. Guard quyền server; validate date-only thật, from<=to, max range và bucket theo contract; biên inclusive VN được chuyển thành `[start(from), start(to+1))`.
2. Query aggregate dưới snapshot nhất quán/repeatable-read, tránh N+1. Collected theo CONFIRMED/confirmedAt; first-time purchaser phải tính lần đầu trên toàn lịch sử trước khi lọc kỳ; new member theo định nghĩa chốt; check-in theo record đã commit và giờ VN.
3. Áp dụng cùng quy tắc loại dữ liệu test đã được dashboard sử dụng; không tự mở rộng danh sách loại trừ theo phỏng đoán.
4. Trả period/asOf/series/dataStatus/reason và nullability thống nhất. Refund/net, utilization lịch sử và churn/retention không đủ dữ liệu trả null + INSUFFICIENT_HISTORY hoặc trạng thái đã chốt. Cohort kỳ chưa kết thúc phải có provisional nếu contract yêu cầu.
5. Nếu nhóm yêu cầu đủ metric lịch sử: tách thêm hạng mục nguồn refund và event history slot/membership; chỉ báo cáo từ thời điểm đủ lịch sử, không backfill bằng trạng thái hiện tại. Hạng mục này chưa nằm trong ước lượng 1–1,5 ngày.

**Cổng nghiệm thu:** fixture ledger tính tay; biên 00:00 VN, cuối tháng/năm; confirmed sau kỳ/failed/cancelled không đếm; first purchase trước kỳ không thành khách mới; 0 có nguồn khác null thiếu nguồn; member/PT bị 403; dashboard cũ đạt.

### E. Hồi quy và bàn giao — khoảng 0,5–1 ngày công

- Thêm test vào runner `src/scripts/test-database.mjs`; dùng database local `fithub_test` theo guard hiện có. Không chỉ tạo file test mà quên tích hợp vào lệnh chạy.
- Test DB mới và dữ liệu PA4 cũ qua migration; chạy kiểm tra typecheck/build, backend test của UC mới và hồi quy pt-bookings/equipments/sales/check-ins/notifications bị ảnh hưởng.
- Seed fixture theo UC trong DB test, không xóa seed/dữ liệu dùng chung. Công bố request mẫu, expected response, trạng thái storage/push thật hay mô phỏng và blocker còn lại cho Trí.
- Đầu ra PR: module/API, migration/shared types, env placeholders, contract docs, seed/fixture, test report. Nhóm có thể chia commit theo A/B/C/D/E trên cùng nhánh; chỉ merge khi các check liên quan đạt.
- Mỗi lần chạy ghi commit thực tế + dirty diff nếu chưa commit, ngày/giờ chạy và DB/build. Không ghi đè ảnh/log của SCRUM-111/UC08 hoặc tài liệu UC03; không cập nhật Drive/Jira ngoài phạm vi được yêu cầu.

## 5. Thời gian và tiêu chí đóng task

Ước lượng sơ bộ **5–8 ngày công** nếu một người làm tuần tự, các contract được chốt và storage sẵn sàng; không quy đổi 10 story points thành giờ. Cần hiệu chỉnh sau khi đọc contract chính thức và quyết định phạm vi history/report. UI owner có thể tích hợp từng UC sau khi backend bàn giao, nhưng kế hoạch này không giả định họ đã sẵn sàng.

Hạn Jira là **02/12/2026, tức ngày lập kế hoạch**. Với ba backend chưa được triển khai trong baseline đang đọc, chưa có cơ sở cam kết hoàn tất toàn bộ và QA trong ngày. Mốc hôm nay hợp lý: khóa phạm vi/contract, tạo nhánh và hoàn tất một lát cắt UC11 có test. Các mốc còn lại tính theo effort ở trên; cần cập nhật lịch với PM nếu giữ đầy đủ phạm vi. Không tự sửa due date hay đổi task thành Done.

Đóng task khi ba UC đáp ứng contract đã duyệt; migration tương thích PA4; race/idempotency/ownership đạt; số liệu không suy diễn khi thiếu nguồn; frontend/QA nhận được API và fixture; có log kiểm thử/commit và ghi rõ adapter nào còn mô phỏng. Nếu upload thật hoặc metric bắt buộc vẫn blocked thì ghi nhận phần chưa hoàn thành, không dùng response mock làm bằng chứng hoàn tất.

## 6. Cập nhật thực thi ngày 02/12/2026

Người dùng đã chốt triển khai theo đề xuất; nhánh `codex/scrum-114-backend` đã tạo từ baseline. Backend ba UC, hai migration bổ sung, shared DTO, seed local, API contracts và hướng dẫn QA đã được viết. Chi tiết quyết định thực thi tại `src/docs/api-contracts/README.md`; giới hạn và cách chạy tại `src/docs/SCRUM-114-BACKEND.md`.

Kết quả cuối: 147/147 test backend/database đạt; typecheck/build đạt; 22 migration trên cluster sạch và 12/12 test PA5 đạt; seed chạy lặp không reset dữ liệu. Xem `docs/test/SCRUM-114-TEST-REPORT.md`. Chưa commit/push, chưa tích hợp UI hoặc thử FCM thật; chưa thay trạng thái Jira. Đây là phần backend đã kiểm chứng ở local, không phải tuyên bố hoàn tất toàn bộ frontend/QA chéo hay các metric thiếu nguồn.

Đợt nghiệm thu bổ sung theo yêu cầu tiếp theo: 152/152 test backend và 17/17 test PA5/HTTP trên cluster sạch đạt; typecheck/build đạt. Kết luận đạt phạm vi backend local contract v1, chi tiết tại `docs/test/SCRUM-114-ACCEPTANCE.md`. Vẫn giữ riêng các giới hạn UI/FCM/nguồn báo cáo và chưa đổi Jira.
