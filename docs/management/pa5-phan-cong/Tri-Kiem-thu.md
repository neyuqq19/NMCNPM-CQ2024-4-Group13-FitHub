# PA5 — Đặc tả nhiệm vụ Nguyễn Trần Minh Trí — Kiểm thử

**Vai trò:** QA phụ trách thiết kế ca kiểm thử, kiểm thử tích hợp, quản lý minh chứng và tổng hợp báo cáo cho UC09, UC11, UC12, UC14, UC17, UC18, UC19.  
**Phối hợp:** Liệu (frontend UC09/11/18), Quyền (frontend UC12/14/17/19), Hợp (backend UC09/11/17), Quang (backend UC12/14/18/19).  
**Trạng thái tài liệu:** đặc tả công việc QA; các hợp đồng kỹ thuật trong `api-contracts` hiện là bản nháp, không được coi toàn bộ nội dung đề xuất là quyết định nghiệp vụ đã duyệt.

## 1. Mục tiêu và ranh giới trách nhiệm

Nhiệm vụ của Trí là chứng minh bằng kết quả có thể lặp lại rằng mỗi luồng PA5 đáp ứng UCSpec và hợp đồng API đã được nhóm chốt. Trí chịu trách nhiệm lập kế hoạch kiểm thử, xác định dữ liệu, thực hiện/điều phối kiểm thử, lưu bằng chứng, ghi nhận lỗi, retest và báo cáo trạng thái. Trí không tự quyết thay Product/Backend các quy tắc còn chưa thống nhất và không ghi một tính năng là đã tích hợp chỉ vì giao diện có mock.

QA kiểm tra ba lớp kết quả:

1. **API và quyền:** mã HTTP, mã lỗi, DTO, validation, quyền theo role và quyền sở hữu dữ liệu.
2. **Giao diện:** trạng thái loading/empty/error/success, thao tác người dùng, thông báo, điều hướng và việc chỉ báo thành công sau khi API xác nhận.
3. **Dữ liệu sau thao tác:** trạng thái bản ghi, quan hệ, transaction, không tạo trùng khi retry và không rò dữ liệu giữa tài khoản.

Trí có thể đọc schema, log và DB kiểm thử để thiết kế ca/đối chiếu kết quả (functional testing theo hướng **grey-box**). Kết luận cuối vẫn dựa trên hành vi quan sát được của build tích hợp và quy tắc đã chốt; không sửa dữ liệu trực tiếp để làm cho ca trông như đã đạt.

## 2. Phạm vi UC và điều kiện được phép kiểm thử

| UC | Frontend | Backend | Phạm vi QA chính | Điều kiện cần trước khi kết luận Pass |
|---|---|---|---|---|
| UC09 — Xác nhận hoàn thành buổi PT | Liệu — Mobile | Hợp | PT phát QR, hội viên xác nhận, lịch chuyển trạng thái, khoản tích lũy hoa hồng | Quy tắc giờ được xác nhận, TTL QR được chốt, endpoint và mức hoa hồng đồng nhất giữa contract/config |
| UC11 — Báo cáo sự cố thiết bị | Liệu — Mobile + Web Admin | Hợp | Tra thiết bị, tạo/bổ sung phiếu, ảnh, cập nhật tình trạng và Admin tra cứu | Chốt loại sự cố, rate limit, MIME/dung lượng ảnh; xác định rõ push chỉ mô phỏng hay đã nối FCM |
| UC12 — Thư viện bài tập | Quyền — Mobile | Quang | Danh sách, lọc, phân trang, chi tiết, media và lịch sử cá nhân | Exercise catalog/seed và ánh xạ `exerciseId` được triển khai; phân biệt dữ liệu lịch sử cũ không ánh xạ |
| UC14 — Thể trạng và phục hồi | Quyền — Mobile | Quang | Tiến độ, 1RM/PR, heatmap phục hồi, freshness/stale | Giữ đúng UCSpec v1.5; BMI/TDEE đang ngoài contract. Chốt nguồn thời gian `performedAt` trước kiểm thử ranh giới 48/72 giờ |
| UC17 — Thống kê vận hành/doanh thu | Quyền — Web Admin | Hợp | Quyền báo cáo, bộ lọc thời gian, công thức metric, trạng thái dữ liệu | Chốt quyền `REPORTS_VIEW`, nullability và nguồn lịch sử ca/hoàn tiền trước khi kỳ vọng số liệu chính xác |
| UC18 — Kế hoạch tập bằng AI | Liệu — Mobile | Quang | Khảo sát, an toàn, preview, kiểm định output, lưu draft, apply | Chốt danh sách limitation, TTL draft và lưu dữ liệu sức khỏe; xác định môi trường AI thật hay mock |
| UC19 — Tư vấn/đổi bài bằng AI | Quyền — Mobile | Quang | Chat, gợi ý thay bài, an toàn, xác nhận mutation và bảo toàn buổi tập | Chặn kiểm thử thay bài cho đến khi có trạng thái phiên tập cho phép sửa, version/concurrency contract và liên kết bài tập được triển khai |

Các điều kiện trên là **readiness gate**. Nếu endpoint, migration, fixture hoặc quyết định nghiệp vụ chưa sẵn sàng, ghi `Blocked` kèm nguyên nhân/owner/ngày cần gỡ; không tự thay kết quả mong đợi cho phù hợp với code hiện tại. Những nội dung đang được đánh dấu đề xuất trong [README hợp đồng](./api-contracts/README.md) và [các quyết định kỹ thuật](./api-contracts/00-CAC-QUYET-DINH-PA5.md) phải được đối chiếu lại sau khi nhóm duyệt.

## 3. Tài liệu nguồn và nguyên tắc truy vết

Trước khi viết/đóng băng bộ ca, Trí lập bảng truy vết `UCSpec → yêu cầu → API/UI → test case → minh chứng → lỗi`. Thứ tự ưu tiên khi có khác biệt:

1. UCSpec PA5 đã được nhóm/chủ nhiệm môn chốt.
2. Quyết định nghiệp vụ/kỹ thuật đã ghi trạng thái **Đã chốt**, có ngày và người xác nhận.
3. Hợp đồng API đã được frontend/backend đồng ý và cùng cập nhật trong `@fithub/contracts`.
4. Build tích hợp/commit được chọn cho đợt kiểm thử.
5. Test Plan PA5 và bộ ca QA.

Code hiện hữu là đối tượng được kiểm tra, không phải nguồn để âm thầm sửa yêu cầu. Khi phát hiện contract và source khác nhau, mở issue/ghi Blocked hoặc Fail theo tiêu chí đã duyệt, rồi xin owner xác nhận cách xử lý.

Tài liệu cần đọc khi nhận một UC:

- [Bảng phân công PA5](./00-Phan-cong-PA5.md).
- [README hợp đồng kỹ thuật](./api-contracts/README.md) và file UC tương ứng: [UC09](./api-contracts/UC09-completion-qr.md), [UC11](./api-contracts/UC11-equipment-incident.md), [UC12](./api-contracts/UC12-exercise-library.md), [UC14](./api-contracts/UC14-progress-recovery.md), [UC17](./api-contracts/UC17-operations-report.md), [UC18](./api-contracts/UC18-ai-training-plan.md), [UC19](./api-contracts/UC19-ai-assistant.md).
- [Các quyết định kỹ thuật PA5](./api-contracts/00-CAC-QUYET-DINH-PA5.md).
- UCSpec v1.5, tiến độ dự án và cấu hình chạy trong repository [Group13-FitHub](../../Group13-FitHub/src).

Mỗi test case phải trỏ về ít nhất một mã UC/tiêu chí. Nếu UCSpec chưa có mã yêu cầu nhỏ, tạo mã QA tạm theo dạng `UCxx-Rnn` và ghi chú đây là mã truy vết nội bộ, không sửa mã UC chính thức.

## 4. Kế hoạch kiểm thử chi tiết theo UC

Các nhóm ca dưới đây là phạm vi tối thiểu cần thiết kế; số lượng case cuối cùng được chốt sau khi đọc UCSpec và kiểm tra giao diện/API. Mỗi nhóm phải có dữ liệu đầu vào, trạng thái trước, bước thực hiện, kết quả mong đợi, vai trò, build và bằng chứng dự kiến.

### 4.1 UC09 — Xác nhận hoàn thành buổi PT

**Luồng cần dựng:** tài khoản PT sở hữu lịch `CONFIRMED` → đến thời điểm đủ điều kiện → PT yêu cầu QR → hội viên sở hữu lịch quét/gửi payload → server xác nhận hoàn tất → tạo đúng một khoản `CommissionAccrual`.

Thiết kế và thực hiện ít nhất các nhóm sau:

| Nhóm ca | Dữ liệu/biến thể | Kiểm tra mong đợi |
|---|---|---|
| QR hợp lệ | PT đúng lịch; thời điểm server đủ điều kiện; Member đúng lịch; payload chưa dùng và chưa hết hạn | Chỉ một lần chuyển `CONFIRMED → COMPLETED`; response và màn hình thống nhất; có một khoản tích lũy |
| Thời điểm chưa đủ | Đồng hồ server trước mốc kết thúc/đủ thời lượng theo quy tắc đã chốt | Không phát QR hoặc không xác nhận; trạng thái lịch và khoản tích lũy không đổi |
| Role/ownership | Member khác, PT khác, ADMIN nếu UCSpec không cấp quyền, tài khoản hết hạn | 401/403 hoặc lỗi đã chốt; không tiết lộ payload/dữ liệu của lịch khác |
| Payload không hợp lệ | QR giả, sửa ký tự/chữ ký, gắn appointment khác | `QR_INVALID`/lỗi đã chốt; không hoàn tất lịch, không tạo khoản tích lũy |
| Hết hạn/dùng lại | QR qua `expiresAt`; dùng QR đã xác nhận; gửi lại payload cũ | Từ chối QR hết hạn/đã dùng theo contract; không có lần hoàn tất thứ hai |
| Idempotency | Timeout giả lập rồi retry cùng `requestId` và cùng payload; lặp cùng ID nhưng payload khác | Retry hợp lệ trả cùng kết quả ban đầu và không nhân đôi khoản tích lũy; payload khác với cùng ID trả xung đột |
| Trạng thái không đủ điều kiện | Lịch `CANCELLED`, `NO_SHOW`, đã `COMPLETED`, hoặc PT không sở hữu | Không đổi trạng thái; không ghi hoa hồng |
| Dữ liệu hoa hồng | Đọc khoản tích lũy cho đúng appointment sau khi hoàn tất | Một khoản duy nhất, amount lấy từ cấu hình/snapshot backend; trạng thái là tích lũy, không hiểu nhầm là đã chi trả |

**Điểm phải chốt:** contract đang nêu TTL 60 giây là đề xuất; cách kiểm tra buổi đủ 60 phút/điều kiện theo `slot.endTime` cần bám quyết định cuối. Mức cố định 50.000 VND/buổi là giá trị demo đang có trong contract nhưng QA chỉ so sánh số cụ thể khi config và quyết định nhóm đã đồng bộ. Không kiểm thử chức năng chi lương vì UC09 chỉ ghi nhận khoản phải trả.

### 4.2 UC11 — Báo cáo sự cố thiết bị

**Luồng cần dựng:** Member/PT tra thiết bị bằng QR hoặc mã → chọn loại sự cố, mô tả/ảnh → gửi phiếu → thiết bị và lịch sử cập nhật theo luật → Admin xem/lọc/đọc chi tiết → người báo bổ sung nếu được phép.

Thiết kế các ca:

- Tra bằng QR hợp lệ và mã thiết bị hợp lệ; tra mã không tồn tại, QR sai và thiết bị `RETIRED`.
- Cho phép Member/PT theo đúng contract; chặn guest/role khác. Admin có thể xem danh sách/chi tiết nhưng không được giả làm người báo bổ sung phiếu.
- Mỗi `incidentType` hợp lệ; `OTHER` thiếu mô tả phải bị từ chối; dữ liệu sai/enum không hợp lệ không được lưu.
- Gửi 0 ảnh, số ảnh tối đa theo UCSpec và một ảnh vượt giới hạn. Các ca MIME/kích thước chỉ chạy khi D02 được chốt; nếu chưa chốt thì ghi Blocked cho giới hạn tương ứng, không áp mức đề xuất 5 MiB như yêu cầu chính thức.
- Tải ảnh lỗi giữa chừng: UI giữ thông tin đã nhập, báo lỗi rõ và không gửi phiếu tham chiếu `imageId` không hợp lệ.
- Gửi phiếu dưới ngưỡng và vượt rate limit: kiểm tra trạng thái thiết bị, `needsVerification`, phiếu OPEN và thông báo theo luật đã duyệt. Xác minh phiếu OPEN có sẵn không bị tạo trùng khi gửi báo cáo lần nữa.
- Retry cùng `requestId`; dùng cùng ID với payload khác; gửi bổ sung bởi đúng người báo và người không sở hữu.
- Kiểm tra transaction: phiếu, cập nhật thiết bị, history phải nhất quán. Nếu thông báo lỗi, phiếu đã lưu vẫn tra được. Push FCM đang mô phỏng theo hiện trạng phân công; chỉ kiểm trạng thái `QUEUED`/in-app nếu đó là phạm vi build, không ghi “đã nhận push thật” khi chưa có bằng chứng dịch vụ.
- Trên Web Admin, kiểm lọc `OPEN`, phân trang, mở chi tiết, ảnh và trạng thái thiết bị khớp API; sau refresh vẫn còn phiếu.

**Dữ liệu cần chuẩn bị:** thiết bị `AVAILABLE`, `OUT_OF_ORDER`, `RETIRED`; thiết bị có incident OPEN; thiết bị chưa có incident; Member A, Member B, PT và Admin. Dùng ID riêng theo test case để ca rate limit không làm nhiễm ca khác.

### 4.3 UC12 — Thư viện bài tập

Kiểm tra danh sách/bộ lọc, phân trang, chi tiết, media, quyền và lịch sử người tập:

- Query rỗng trả trang mặc định có `items/total/page/pageSize` hợp lệ; query khớp một phần/khác hoa thường theo quy tắc đã chốt; không có kết quả trả mảng rỗng và `total=0`, không báo lỗi giả.
- Lọc từng tiêu chí `muscleGroup`, `equipmentCode`, `movementType`; kết hợp bộ lọc; filter code sai; page/pageSize biên, page ngoài phạm vi và pageSize vượt max.
- Kiểm thứ tự/phân trang ổn định khi chuyển trang; không có bản ghi lặp/mất giữa hai trang với cùng dataset.
- Chi tiết bài hợp lệ hiển thị hướng dẫn, lưu ý an toàn, nhóm cơ phụ, dụng cụ và media; ID không tồn tại trả `EXERCISE_NOT_FOUND`.
- Media URL hỏng/ảnh không tải không làm mất nội dung văn bản hoặc treo toàn màn hình; có trạng thái lỗi/thay thế.
- Trạng thái thiết bị `AVAILABLE`, `OUT_OF_ORDER`, `RETIRED` và `operationalCount/asOf` phải phản ánh API; không suy diễn thiết bị đang rảnh chỉ từ trạng thái hoạt động.
- Member có lịch sử ánh xạ đúng `exerciseId` thấy dữ liệu cá nhân; PT hoặc tài khoản khác không thấy history của Member; chưa có history trả `null` thay vì số 0 giả.
- Workout log cũ không ánh xạ được giữ `exerciseId=null`, không tự gán nhóm cơ và không tham gia thống kê nếu contract quy định như vậy.
- Lỗi API/401/mất mạng: UI có retry; không trộn cache lịch sử của hai Member.

**Điều kiện chặn:** contract mô tả Exercise catalog mới và chưa thấy catalog source hiện tại; không xác nhận chức năng tồn tại trước khi Quang bàn giao migration, API và dữ liệu seed. Cần xác minh cả frontend dùng type từ `@fithub/contracts`, không kiểm thử dựa trên enum mock khác server.

### 4.4 UC14 — Thể trạng và phục hồi

Phạm vi theo UCSpec v1.5 và D04: tiến độ bài tập, 1RM/PR và recovery heatmap. BMI/TDEE không nằm trong bộ nghiệm thu trừ khi UCSpec được sửa và phê duyệt.

- Thành viên chỉ xem dữ liệu của chính mình; người chưa đăng nhập/bị khóa và Member khác không xem được log.
- Khoảng ngày hợp lệ, ngày đầu/cuối bao gồm đúng theo timezone `Asia/Ho_Chi_Minh`; `from > to`, định dạng sai và khoảng vượt giới hạn trả lỗi rõ.
- 1RM: kiểm tra công thức `kg × (1 + reps/30)` trên set R hợp lệ; set W không tính; bản ghi đầu tiên là baseline và không được gắn PR; bản ghi vượt PR tạo đúng giá trị/ngày. Dùng fixture có kết quả tính tay trước khi chạy.
- Ranh giới recovery: hiệp R/D/F trong cửa sổ 72 giờ được tính là hiệp nặng; W bị loại; kiểm riêng ngay dưới 48h, đúng 48h, ngay dưới 72h và đúng/qua 72h theo timezone/chính sách làm tròn đã chốt. Kỳ vọng lần lượt RED/YELLOW/GREEN theo contract, và `NO_DATA` khi không có mapping/dữ liệu tin cậy.
- Dữ liệu thiếu, log lịch sử không map được, không có buổi tập: không bịa nhóm cơ/giá trị; trạng thái/no-data đúng contract.
- Freshness: snapshot mới trả `CURRENT`; snapshot cũ trả `STALE` với `asOf` cũ; chưa có snapshot trả empty/`NO_DATA`; kiểm tra refresh sau khi thêm log.
- Mở hồ sơ của hai Member tuần tự trên cùng client để phát hiện cache rò dữ liệu.

**Điều kiện chặn:** nguồn timestamp `performedAt`/`performedOn` chưa có đầy đủ trong schema hiện tại theo rà soát contract. Quang cần chốt trường thời gian/migration; không kết luận chính xác các ngưỡng 48/72h bằng cách thay giờ máy hoặc sửa DB thủ công.

### 4.5 UC17 — Báo cáo vận hành/doanh thu

Dùng dataset có thể tính tay: payment xác nhận, refund, pending, lịch PT, ca mở/đóng, hội viên, gói đầu tiên và check-in được chấp nhận/từ chối. Lưu bảng kỳ vọng trước khi gọi API.

- Role: Admin được cấp quyền báo cáo được xem; Admin thiếu capability, PT, Member và guest bị từ chối. Nếu D05 chưa được duyệt thì đánh dấu readiness Blocked, không mặc định mọi Admin được truy cập.
- Filter `from/to/bucket=DAY|MONTH|YEAR`: kỳ hợp lệ, ngày đảo ngược, bucket sai, ranh giới đầu/cuối ngày theo giờ Việt Nam; series bucket đúng số phần tử và không gộp sự kiện sang ngày UTC sai.
- Collections: chỉ payment `CONFIRMED` theo `confirmedAt`; không tính `PENDING`, không đếm invoice/payment hai lần. Refund đã xác nhận tách riêng; `netCollected = collected - refunded`. Kiểm giá trị đơn lẻ, nhiều khoản và kỳ không có giao dịch.
- PT utilization: tử số chỉ trạng thái đặt hợp lệ theo công thức đã chốt; cancelled không tính; mẫu số lấy ca mở hợp lệ trong lịch sử. Mẫu số 0/không có history phải trả `null` + mã trạng thái phù hợp, không chia 0 và không hiện 0% như số đo thực.
- Thành viên mới khác người mua gói lần đầu; churn/retention được đối chiếu tập đầu/cuối kỳ; kỳ hiện tại có cờ provisional.
- Check-in theo thời điểm sự kiện giờ Việt Nam; chỉ lượt chấp nhận được đếm, loại trừ QR sai, từ chối và gửi lặp.
- Nguồn dữ liệu đồng bộ chậm: response vẫn thể hiện `dataStatus` theo từng nguồn; kiểm định metric không liên quan vẫn dùng được; không gắn nhãn `CURRENT` khi source delayed.
- CSV/export, nếu nằm trong UCSpec/UI, kiểm lọc đúng cùng kỳ và quyền; nếu không có trong UC thì không mở rộng scope.

**Điều kiện chặn:** schema hiện thiếu lịch sử ca mở và lịch sử refund/đổi trạng thái cần cho một số metric. Hợp phải cung cấp nguồn chính xác hoặc metric nullable/`INSUFFICIENT_HISTORY`; QA không tự đặt số giả làm oracle. Giữ GET dashboard cũ không bị thay đổi ngoài phạm vi UC17.

### 4.6 UC18 — Kế hoạch tập bằng AI

- Validation khảo sát: mục tiêu hợp lệ; `daysPerWeek` trong miền cho phép và bằng số `availableDays`; thời lượng chỉ giá trị được phép; equipment code hợp lệ; thiếu trường/bất nhất trả `VALIDATION_ERROR` với `fieldErrors` tương ứng.
- Kiểm phân biệt `ANSWERED_NONE`, `HAS_LIMITATIONS`, `NOT_ANSWERED`. Không diễn dịch câu trả lời chưa trả lời thành không có hạn chế. Ca có dấu hiệu cần đánh giá chuyên môn/đau cấp tính phải dừng với `SAFETY_REVIEW_REQUIRED`; không có nút bypass hoặc tự apply.
- Preview READY: mỗi bài được gợi ý tồn tại trong catalog UC12; ngày/sets/reps/rest/duration nằm trong giới hạn đã duyệt; output không chứa mã bài không tồn tại, ngày trùng sai hoặc cấu trúc thiếu.
- AI timeout/5xx/output rỗng hoặc malformed: không lưu draft READY giả; trả `AI_UNAVAILABLE`/`AI_OUTPUT_REJECTED`; thử lại server đúng giới hạn đã chốt; UI cho retry mà không tạo thao tác trùng ngoài ý muốn.
- Privacy: request/log/prompt không gửi họ tên, email, điện thoại hoặc toàn bộ hồ sơ; client không nhận Gemini key/system prompt/raw provider error. Dùng dữ liệu giả, không đưa sức khỏe thật vào minh chứng.
- Retry cùng `requestId` và body trả cùng draft; cùng ID/body khác trả `IDEMPOTENCY_KEY_REUSED`; request mới chủ động tạo draft mới.
- Apply chỉ sau xác nhận rõ ràng; kiểm `expectedVersion`, apply thành công một lần; double tap/retry không tạo hai plan; draft version cũ trả conflict; GET current phản ánh plan mới; workout đã diễn ra không bị sửa.
- Hết hạn draft chỉ kiểm theo TTL sau khi D07 được chốt. Trước đó không khẳng định mốc 24h là yêu cầu đã duyệt.
- Tách kết quả **provider thật** và **adapter/mock**. Mock có thể kiểm UI và contract, nhưng báo cáo phải ghi “mock”; không tính là xác nhận chất lượng Gemini/service thật.

### 4.7 UC19 — Tư vấn và đổi bài bằng AI

- Chat thường trả câu trả lời/an toàn; chat không tạo hoặc sửa workout/plan. Câu hỏi có dấu hiệu đau cấp/hạn chế cần chuyên gia trả safety review, không chẩn đoán bệnh hay đưa bypass.
- Gợi ý thay bài theo lý do hợp lệ, session và exercise thuộc đúng Member; chỉ tối đa 3 lựa chọn; mỗi lựa chọn phải thuộc UC12 và thỏa nhóm cơ, kiểu vận động, dụng cụ, hạn chế và trạng thái thiết bị theo contract.
- Thiết bị `OPERATIONAL` không đồng nghĩa hiện đang rảnh; xác minh backend không đưa ra khẳng định về thời gian thực nếu không có dữ liệu occupancy.
- `discomfortReported=true`, không có lựa chọn an toàn, output AI lỗi/malicious/out-of-catalog: trả cảnh báo/422; không thay bài tự động.
- Chỉ endpoint xác nhận thay thế mới đổi bài; hủy/đóng màn hình gợi ý không gây mutation. Kiểm selected suggestion và exercise ID không bị sửa giữa lúc preview và apply.
- Session version/time changed, buổi không còn sửa được, bài đã tập xong: trả `SESSION_CHANGED`/lỗi đã chốt; các set đã lưu và lịch sử không mất; bài trong tương lai thay đúng một lần; plan gốc được giữ.
- Retry cùng `requestId` không thay hai lần; ID reuse với payload khác conflict; Member khác không thể thay bài trong session không thuộc mình.

**Điều kiện chặn quan trọng:** contract có endpoint `/replace`, nhưng hiện trạng rà soát chưa thấy trạng thái session `active/in-progress/unstarted` đủ để biết bài nào còn được thay; liên kết workout log với exercise catalog và version cập nhật cũng còn thiếu. Trí chỉ chạy ca kiểm tra contract/negative hoặc mock UI khi đã ghi rõ giới hạn; không ký nghiệm thu mutation thật cho đến khi Quang/nhóm chốt schema và điều kiện sửa buổi.

## 5. Ma trận dữ liệu và fixture

Trí lập một bảng fixture riêng và dùng ID ổn định theo môi trường; không dựa vào dữ liệu tình cờ trên tài khoản thật. Mỗi dòng ghi UC, alias, role/owner, trạng thái ban đầu, cách tạo, reset sau chạy, và case sử dụng.

| Fixture cần có | Biến thể bắt buộc | UC dùng |
|---|---|---|
| Tài khoản | Member A/B; PT A/B; Admin có quyền báo cáo; Admin thiếu quyền; guest/expired session | Tất cả |
| Lịch PT | CONFIRMED đủ điều kiện; trước giờ; CANCELLED; NO_SHOW; COMPLETED; lịch PT khác | UC09 |
| Thiết bị | AVAILABLE; OUT_OF_ORDER; RETIRED; incident OPEN; chưa có phiếu | UC11/12 |
| Exercise catalog | Nhiều nhóm cơ/dụng cụ/kiểu vận động; bài có media; bài không có media; exercise không tồn tại | UC12/14/18/19 |
| Workout history | Set R/D/F/W; log map được/không map; baseline; PR tăng; timestamps cách ngưỡng 48/72h | UC12/14/19 |
| Report ledger | CONFIRMED/PENDING payment; refund; lịch đủ trạng thái; opened-slot history; new member/first buyer/churn; check-in accepted/rejected/duplicate | UC17 |
| AI input/output | Survey hợp lệ, không trả lời, khai báo limitation; output valid/invalid/unsafe; provider timeout; draft version cũ | UC18/19 |

Quy tắc tạo/reset fixture:

- Seed bằng script/endpoint chính thức trong môi trường cô lập; ghi lệnh và commit seed. Không sửa production/Supabase hoặc DB của nhóm khác.
- Dùng namespace/prefix riêng `QA-PA5-<UC>-<case>` cho mã hiển thị. Xóa/reset chỉ các fixture do QA tạo, sau khi xác nhận không ảnh hưởng ca của người khác.
- Không chạy các ca tranh chấp đồng thời trên cùng record. Ca concurrency phải có fixture riêng và ghi rõ barrier/thời điểm gửi request.
- Không thay đồng hồ máy tính để kiểm quy tắc server time. Nếu cần thời gian giả lập, dùng cơ chế test clock/API/fixture được nhóm thống nhất, chạy tuần tự, ghi thời gian server thực tế.
- Giữ dữ liệu cá nhân giả lập. Không chụp token, secret, phone/email thật, ảnh người dùng thật hoặc nội dung sức khỏe có thể nhận diện vào evidence.

## 6. Môi trường và bảo vệ dữ liệu

Repository hiện tổ chức mã tại `D:\DoAnNMCNPM\Group13-FitHub\src`. Root package yêu cầu Node `>=22.13`; scripts `test:e2e`, `test:mobile` và `db:test` mặc định kiểm tra DB local `fithub_test` tại `127.0.0.1:55432`; E2E cấu hình API port `3101`, Web port theo Playwright config, Mobile kiểm qua Playwright config mobile. Đây là thông tin từ source; khi ghi execution record vẫn phải chép phiên bản thật của OS, Node, browser, Playwright, PostgreSQL, app build và commit.

**Bắt buộc trước khi chạy:**

1. Ghi commit SHA, branch/build label, ngày giờ, người chạy, OS, Node/npm, browser/Playwright, API base URL, DB engine/version, migration version và loại AI/FCM/Storage (real/sandbox/mock).
2. Xác nhận `DATABASE_URL`/`DIRECT_URL` trỏ đúng local `fithub_test`. Scripts trong source có guard cho localhost + database name; giữ guard đó và không bỏ qua bằng cách đổi sang Supabase/production.
3. Kiểm tra fixture backup/reset, port đang dùng và ai khác đang chạy test. Nếu môi trường DB/API dùng chung, chia fixture theo UC/user và đặt lịch cho ca đổi đồng hồ.
4. Không đưa `.env`, secret, Gemini key, token hoặc credential vào file MD/XLSX, screenshot, log hay commit.

Nếu smoke test hoặc một UC dùng adapter mô phỏng, ghi cấu hình đó ngay ở test case và report. Không gộp kết quả của build/commit khác nhau thành một đợt duy nhất; khi build đổi phải xác định case nào cần retest và tạo execution run mới.

## 7. Quy trình thực hiện

### Giai đoạn A — Nhận bàn giao và readiness

1. Đọc UCSpec, contract UC và code path liên quan; ghi phần có sẵn, phần mới và các quyết định còn mở.
2. Họp ngắn với FE/BE owner để xác nhận route, DTO, role, mã lỗi, migration, seed, mock/real adapter và cấu hình build. Chụp/ghi lại contract version hoặc commit.
3. Tạo traceability matrix và bộ case dự thảo. Owner feature rà expected result; Trí không tự đổi oracle sau khi thấy code trả kết quả khác.
4. Đánh dấu readiness: `Ready`, `Blocked—decision`, `Blocked—implementation`, `Blocked—environment`. Chỉ đưa case Ready vào execution.

### Giai đoạn B — Chuẩn bị và smoke test

1. Chuẩn bị DB kiểm thử, migration, seed và tài khoản; xác minh không dùng DB thật.
2. Khởi động API và client theo hướng dẫn repository; kiểm health endpoint, đăng nhập đúng role và gọi một API đọc nhẹ cho từng client liên quan.
3. Smoke tối thiểu: Mobile đăng nhập Member và mở màn hình UC; Web Admin đăng nhập Admin và mở màn hình UC11/17; Web PT nếu luồng UC09 có giao diện PT. Không ghi smoke Pass nếu chỉ API lên mà client/đăng nhập chưa được kiểm.
4. Lưu log khởi động, commit/config và ảnh smoke trong thư mục minh chứng. Nếu smoke lỗi chặn luồng chính, dừng run, ghi bug/blocker, không tiếp tục và tạo nhiều lỗi dây chuyền.

### Giai đoạn C — Kiểm thử từng case

Với mỗi case, thực hiện tuần tự:

1. Đảm bảo fixture ở trạng thái đầu đã khai báo; chụp hoặc ghi ID dữ liệu trước thao tác.
2. Thực hiện đúng bước trên API/UI được chỉ định; ghi request/response đã loại bỏ token và thông tin nhạy cảm.
3. Đối chiếu cả UI, HTTP/error code, DB/state sau thao tác và hiệu ứng phụ (notification/commission/report) nếu thuộc yêu cầu.
4. Ghi actual result, status, thời gian chạy, người chạy, build và link evidence ngay sau case.
5. Nếu Fail, giữ nguyên dữ liệu/log cần thiết để tái hiện; không chạy lại liên tục trên cùng record trước khi tạo bản ghi lỗi.

Thứ tự khuyến nghị: luồng happy path mỗi UC → validation/role → boundary/time → retry/idempotency/concurrency → UI lỗi/mạng → regression. Ca phá hủy trạng thái (hủy, apply, replace, thiết bị OUT_OF_ORDER) chạy bằng fixture riêng.

### Giai đoạn D — Triage, retest và regression

- Mỗi lỗi có mã `BUG-PA5-UCxx-NNN`, build, mức độ, bước tái hiện, expected/actual, fixture/role, API hoặc màn hình, evidence và owner.
- Triage với FE/BE owner để phân loại: defect, sai fixture, contract chưa rõ, môi trường, hoặc requirement gap. Không đổi Fail thành Pass chỉ vì owner nói “đã sửa”; phải retest trên build chứa fix.
- Retest đúng case fail trên commit mới, sau đó chạy regression tối thiểu cho luồng liên quan và side effect (ví dụ UC09 completion ↔ commission, UC11 incident ↔ equipment status/history, UC18 apply ↔ current plan).
- Ghi link commit/PR của fix. Bug Reopened nếu tái hiện; Rejected cần lý do và người xác nhận.

## 8. Trạng thái, tiêu chí đánh giá và báo cáo

| Trạng thái | Cách dùng |
|---|---|
| Not Run | Chưa thực hiện; chỉ dùng khi bộ test đang tiến hành, không để lại ở báo cáo nghiệm thu cuối nếu tiêu chí yêu cầu chạy đủ |
| Pass | Mọi expected result đạt trên đúng build, có bằng chứng đủ và không có lỗi dữ liệu/side effect |
| Fail | Kết quả thực tế trái expected đã chốt; tạo BUG và lưu bằng chứng tái hiện |
| Blocked | Không thể thực hiện/kết luận do quyết định, endpoint, fixture, môi trường hoặc dependency chưa sẵn sàng; ghi nguyên nhân, owner, bước gỡ và ảnh hưởng |
| Skipped (nếu Test Plan cho phép) | Bị loại khỏi phạm vi có phê duyệt; không dùng thay Blocked để che phần chưa làm |

Trước đợt chính thức, nhóm phải chốt trong Test Plan PA5 tiêu chí entry/exit, tỷ lệ ca cần chạy, mức lỗi nghiêm trọng được phép còn mở và cách tính Blocked. Không bê tiêu chí/số lượng 24 ca của Test Plan PA4 sang PA5. Báo cáo luôn tách số Pass/Fail/Blocked/Not Run theo UC và theo build; không gộp mock và tích hợp thật.

Mỗi case cần các trường tối thiểu: `Case ID`, UC/requirement, mục tiêu, priority, loại/technique, precondition/fixture, role, dữ liệu, bước, expected, actual, status, người chạy, ngày/giờ, build/commit, môi trường, evidence link, bug ID, retest status.

## 9. Bằng chứng và sản phẩm bàn giao

Đề xuất cấu trúc lưu hồ sơ (đổi vị trí/tên nếu nhóm đã có chuẩn PA5):

```text
PA5/
├─ QA/
│  ├─ PA5-Test-Plan.docx
│  ├─ PA5-Test-Cases.xlsx
│  ├─ PA5-Test-Execution.xlsx
│  ├─ PA5-Test-Report.docx
│  └─ Bug-Register.xlsx
└─ evidence/
   └─ <commit-sha>/
      ├─ smoke/
      ├─ UC09/<case-id>/
      ├─ UC11/<case-id>/
      ├─ UC12/<case-id>/
      ├─ UC14/<case-id>/
      ├─ UC17/<case-id>/
      ├─ UC18/<case-id>/
      └─ UC19/<case-id>/
```

**Bàn giao của Trí:**

1. Traceability matrix từ UCSpec/API đến test case.
2. Test Plan PA5 theo mẫu môn học và test case workbook (một sheet mỗi UC hoặc tách file theo yêu cầu nhóm/giảng viên).
3. Bảng fixture và hướng dẫn tạo/reset; không chứa mật khẩu thật.
4. Execution record có môi trường/build/commit và kết quả thực chạy.
5. Evidence đủ để người khác kiểm tra: screenshot/video thao tác, request/response đã làm sạch, log liên quan, truy vấn/ảnh state DB đã loại bỏ PII.
6. Bug register, kết quả retest/regression và Test Report tổng hợp.

Evidence đặt theo `<commit>/<UC>/<case-id>`; tên file gồm case, bước và loại bằng chứng, ví dụ `PA5-UC09-QR-VALID-step-04-response.json`. Với screenshot, chụp toàn màn hình có ngữ cảnh cần thiết nhưng che token/PII. Với video, chỉ quay đoạn cần chứng minh. Một ảnh không chứng minh được kết quả ở DB thì đính kèm thêm response hoặc truy vấn đã làm sạch.

## 10. Phân loại lỗi và mức độ ưu tiên

Áp dụng quy ước chung của nhóm; nếu Test Plan PA5 chưa chốt, đề xuất:

- **Critical:** mất/rò dữ liệu, lộ dữ liệu hội viên, ghi nhận sai giao dịch/hoa hồng hoặc mutation trái phép diện rộng; chặn phát hành.
- **High:** luồng UC chính không hoàn tất, sai quyền/ownership, tạo trùng mutation, mất history hoặc báo cáo tài chính sai đáng kể; không nghiệm thu UC.
- **Medium:** nhánh lỗi/phụ trợ không đúng, lọc/trạng thái dữ liệu sai nhưng có workaround; cần sửa hoặc có chấp thuận rủi ro.
- **Low:** lệch hiển thị/copy, không ảnh hưởng nghiệp vụ/dữ liệu; ghi nhận và thống nhất xử lý.

Vòng đời: `New → Triaged → In Progress → Fixed → Retest → Closed`; dùng `Rejected` khi không phải defect theo xác nhận có căn cứ, `Reopened` nếu tái hiện. Đặt mức severity theo ảnh hưởng, priority theo thứ tự xử lý; không để QA tự đóng lỗi của owner.

## 11. Tiêu chí hoàn tất nhiệm vụ Trí

- 7 UC có truy vết và case matrix; mỗi tiêu chí UCSpec liên quan có ít nhất một ca hoặc lý do loại trừ được phê duyệt.
- Mỗi case đã chạy có đủ actual result, trạng thái, build/commit, môi trường, người chạy và evidence link.
- Không có `Pass` dựa trên mock khi phạm vi yêu cầu tích hợp thật; mọi mock/sandbox được gắn nhãn.
- Các chỗ đang Blocked có owner, quyết định/code cần bổ sung và tác động tới nghiệm thu; không che bằng Not Run.
- Lỗi High/Critical được triage; mọi fix được retest và regression theo luồng phụ thuộc.
- Test Report khớp execution workbook và bug register; tổng số case được tính từ workbook PA5, không lấy số của PA4.
- Bàn giao được cho nhóm đọc lại và chạy lại mà không cần hỏi Trí về fixture, URL, bước hoặc cách hiểu kết quả.

## 12. Danh sách câu hỏi phải xác nhận trước nghiệm thu

Trí ghi câu trả lời, người chốt và ngày chốt vào decision log; nếu chưa có câu trả lời thì giữ case liên quan ở trạng thái Blocked:

1. UC09: TTL QR; mốc đủ điều kiện hoàn tất; config hoa hồng cố định (contract hiện đề xuất 50.000 VND/buổi 60 phút); khoản tích lũy được kiểm ở đâu.
2. UC11: loại sự cố và cách suy severity; tần suất giới hạn; quy tắc xử lý khi đã có phiếu OPEN; MIME/size ảnh; push FCM mô phỏng hay thật; ai được đóng/đổi trạng thái phiếu.
3. UC12/14: migration và backfill `exerciseId`; cách đánh dấu log cũ không khớp; nguồn timestamp log; rounding 1RM và ngưỡng recovery chính xác.
4. UC17: quyền `REPORTS_VIEW`; dữ liệu history cho utilization/refund; nullability khi thiếu nguồn; bucket/timezone và mức trễ được chấp nhận.
5. UC18: danh sách health limitation/safety trigger; TTL draft; chính sách lưu câu trả lời; Gemini dùng mock/sandbox/provider thật và mức retry.
6. UC19: trạng thái session nào cho phép replace; giữ các set đã ghi thế nào; `expectedSessionUpdatedAt`/version; xử lý khi không còn bài thay an toàn.
7. Toàn bộ: build/commit nghiệm thu, lịch chạy, database test cô lập, mẫu Test Plan chính thức, quy tắc lưu evidence và entry/exit criteria PA5.
