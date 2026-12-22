# PA5 — Đặc tả công việc Backend của Trịnh Văn Hợp

**Phiên bản:** 0.3 · **Ngày cập nhật:** 27/11/2026  
**Phụ trách:** Hợp · **Frontend phối hợp:** Liệu (UC09/11), Quyền (UC17) · **Backend phối hợp:** Quang (UC12/14/18/19) · **Kiểm thử:** Trí

## 1. Mục tiêu và ranh giới trách nhiệm

Hợp phụ trách thiết kế và hoàn thiện backend cho ba use case PA5:

| Use case | Phạm vi backend phải cung cấp | Frontend consumer |
|---|---|---|
| UC09 — Xác nhận hoàn thành buổi PT | Phát hành/xác minh QR; chuyển trạng thái lịch có điều kiện; ghi một khoản commission tích lũy duy nhất. | Liệu — Mobile hội viên; UI PT phát QR cần được nhóm gán owner rõ. |
| UC11 — Báo cáo sự cố thiết bị | Tra thiết bị, nhận phiếu Member/PT, lưu ảnh theo contract, cập nhật trạng thái/history an toàn và cung cấp danh sách/chi tiết cho Admin. | Liệu — Mobile + Web Admin. |
| UC17 — Báo cáo vận hành | Báo cáo tổng hợp có định nghĩa metric, lọc kỳ, timezone, trạng thái chất lượng dữ liệu và quyền xem. | Quyền — Web Admin. |

Backend là một ứng dụng NestJS 11 dùng chung, Prisma/PostgreSQL; đây là ownership tính năng trong một monolith, không tạo server riêng theo client. Hợp không sở hữu UI, Gemini hay catalog/progress của UC12/14. Các phụ thuộc catalog → progress → AI được gom cho Quang; Hợp chỉ phối hợp với Quang khi migration/shared contract chạm module dùng chung. Với UC11, Hợp mở luồng báo sự cố Member/PT riêng và giữ tương thích với quy trình quản trị thiết bị UC10.

## 2. Hiện trạng nguồn cần giữ tương thích

Đã đối chiếu repository `D:\DoAnNMCNPM\Group13-FitHub\src`:

| Miền | Đang có | Chưa có / giới hạn cần xử lý |
|---|---|---|
| Lịch PT | `modules/pt-bookings` có controller/service cho lịch; `AppointmentStatus` đã có `COMPLETED`; DTO hiện có `ptSessionState`, member, trainer, slot. Khi đặt lịch, service khóa ca, trừ buổi PT và tạo lịch trong transaction. | Chưa có route phát hành QR xác nhận hoàn tất; chưa có CommissionAccrual hoặc QR challenge model. |
| Workout | `modules/workouts`; `WorkoutSession`, `WorkoutExercise`, `WorkoutSet`, `PersonalRecord` có. `WorkoutExercise` hiện chỉ lưu `exerciseName` và `exerciseKey`; `performedOn` là ngày địa phương, không có giờ thực tế buổi tập. `calculateEpley1RM` và logic rebuild PR đã dùng trong shared/service. | Chưa có `Exercise` catalog/ID/nhóm cơ; không thể tính 48/72 giờ chính xác từ ngày-only; log cũ cần được giữ nguyên. |
| Thiết bị | `modules/equipments` và model `Equipment`, `EquipmentIncident`, `EquipmentHistory`; endpoint incident hiện nằm dưới `/api/equipments/:id/incidents` và yêu cầu ADMIN. | Không phải API báo sự cố Member/PT của UC11. Không tự mở quyền route UC10; xây route UC11 riêng và dùng chung domain/history phù hợp. |
| Dashboard/report | `modules/sales` có `GET /api/dashboard`; `SalesService.dashboard` lọc thanh toán xác nhận và trả chỉ số tổng quan cơ bản. Dashboard hiện giới hạn ADMIN. | Không có endpoint báo cáo UC17 với bộ metric doanh thu, refund, utilization, churn/retention. Không sửa vỡ `DashboardDto` hiện có. |
| Payment/refund | `Payment` có PENDING/CONFIRMED/CANCELLED/FAILED, `confirmedAt`, amount, method; không thấy model refund riêng. | CANCELLED không phải bằng chứng đã hoàn tiền. Phải có nguồn refund chính thức trước khi tính `refunded`/`netCollected`. |
| Ca PT và membership | `WorkingSlot` chỉ có trạng thái hiện tại; `Membership` có trạng thái hiện tại và ngày hiệu lực; có `FreezePeriod`. | Không có lịch sử trạng thái ca mở và không thấy lịch sử đầy đủ thay đổi trạng thái membership; không được dùng trạng thái hiện tại để giả lập trạng thái ở quá khứ. |
| Quyền | Role hiện có ADMIN/TRAINER/MEMBER; các route hiện tại thường kiểm tra role trực tiếp. | `REPORTS_VIEW` chưa được thể hiện trong role/capability hiện tại; cần thống nhất và implement guard/seed nếu nhóm duyệt capability riêng. |

### Điểm vào mã nguồn dự kiến

- UC09: `backend/src/modules/pt-bookings/pt-bookings.controller.ts`, `pt-bookings.service.ts`, `pt-bookings.module.ts`, `backend/prisma/schema.prisma`.
- UC11: `backend/src/modules/equipments/` và model `Equipment`, `EquipmentIncident`, `EquipmentHistory`; tách endpoint báo sự cố Member/PT khỏi thao tác quản trị thiết bị UC10.
- UC17: thêm `backend/src/modules/reports/` hoặc module report độc lập; giữ `modules/sales`/`GET /api/dashboard` tương thích.
- Dùng migrations Prisma và shared DTO trong `shared/src/index.ts`; cập nhật seed/test fixture có chủ đích.

## 3. Quy trình triển khai bắt buộc

1. Ghi nhận baseline và branch/commit hiện tại; không xóa hoặc reset thay đổi người khác. Repository hiện có thay đổi local chưa commit nên kiểm tra `git status` trước khi sửa.
2. Đọc UCSpec v1.5, contract tương ứng và schema/service đang chạy. Gắn nhãn từng field/quy tắc là **đã có**, **đề xuất cần duyệt**, hoặc **mới triển khai**.
3. Trước khi viết controller, thống nhất contract với frontend owner: route, role, query/body, DTO, optional/null semantics, mã lỗi, retry và các response khi dữ liệu chưa đủ.
4. Thiết kế migration tương thích với dữ liệu PA4: thêm trường nullable/seed trước, cập nhật ứng dụng, kiểm chứng backfill, rồi mới cân nhắc constraint bắt buộc. Không đổi nghĩa cột/enum âm thầm.
5. Controller dùng `AuthService` lấy session; service kiểm tra role/profile/ownership ở server. Validate DTO bằng `class-validator`/`ValidationPipe` theo conventions hiện hữu. Không tin memberId/trainerId/role do client gửi.
6. Đặt mutation nhiều bảng trong transaction Prisma. Dùng khóa/unique constraint hoặc idempotency record để giải quyết hai request cạnh tranh; không dựa vào việc frontend disable nút.
7. Cập nhật `@fithub/contracts`, contract Markdown, migration, seed, hướng dẫn `.env.example` và kết quả kiểm tra cùng một thay đổi. Báo Quang nếu thay đổi thiết bị/status hoặc shared schema ảnh hưởng catalog/AI; Quang không cần chờ bàn giao Exercise từ Hợp.

Quy ước API tham chiếu [README hợp đồng](./api-contracts/README.md): prefix `/api`, Bearer token, JSON UTF-8, lỗi `{code,message,fieldErrors?}`, UUID, ngày nghiệp vụ `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh`, timestamp ISO 8601 UTC. Mutation nhận `requestId` thì cùng ID/payload trả lại kết quả trước; cùng ID khác payload trả `409 IDEMPOTENCY_KEY_REUSED`.

## 4. UC09 — Xác nhận hoàn thành buổi PT và ghi nhận commission

### 4.1 API đầu vào/đầu ra

Lịch nền đang đọc từ API hiện có: hội viên `GET /api/appointments/my`; PT `GET /api/appointments?status=CONFIRMED&from=...&to=...` (service giới hạn theo PT đăng nhập). Thêm hai route theo contract đề xuất:

| Route | Role/ownership | Hành vi |
|---|---|---|
| `POST /api/appointments/:appointmentId/completion-qr` | TRAINER sở hữu lịch | Phát QR challenge bind với appointment và trainer; trả `appointmentId`, `qrPayload`, `serverNow`, `expiresAt`. |
| `POST /api/appointments/:appointmentId/confirm-completion` | MEMBER sở hữu lịch | Nhận `requestId` và `qrPayload`; xác thực challenge, hoàn tất lịch và trả `appointment` cùng `commission.id/status`. |

Request/response chi tiết giữ đồng bộ [contract UC09](./api-contracts/UC09-completion-qr.md). Không nhận `memberId` hoặc `trainerId` để cấp quyền. `404` khi không tìm thấy lịch; `403` khi sai chủ sở hữu; `409` cho lịch không thể hoàn tất/QR sai/hết hạn/đã dùng; `400 VALIDATION_ERROR`; `401 INVALID_SESSION`.

### 4.2 Luật nghiệp vụ và bảo mật QR

- Chỉ lịch `CONFIRMED` mới được phát hành/nhận xác nhận. PT chỉ tạo mã cho lịch thuộc PT đó; hội viên chỉ xác nhận lịch thuộc profile của họ.
- QR là payload opaque có chữ ký, không phải `appointmentId` thuần. Không đưa dữ liệu cá nhân nhạy cảm vào QR, log, analytics hay error response. Không lưu raw QR trong DB/log.
- Payload phải gắn với appointment, trainer, thời điểm phát hành, hết hạn và nonce/challenge một lần. So sánh hết hạn bằng đồng hồ server; xử lý thời gian lệch máy client không ảnh hưởng kết quả.
- Khi challenge hết hạn hoặc đã tiêu thụ, từ chối. Phát mã mới phải xác định rõ mã cũ có bị thu hồi hay không. TTL đề xuất là 60 giây và thời điểm cho phép xác nhận đề xuất từ `slot.endTime`; đây là **quyết định kỹ thuật cần nhóm/backend xác nhận**, không hardcode trước khi chốt.
- UCSpec nói phải hoàn tất đủ 60 phút nhưng chưa nêu cách đo thời lượng thực tế. Nếu chỉ dựa `slot.endTime`, contract phải ghi đây là kiểm tra lịch dự kiến, không khẳng định hệ thống đo được thời lượng thực tập.
- Payload signature secret nằm ở config server (`.env.example` chỉ có placeholder), không về client. Chọn triển khai HMAC/nonce/storage challenge theo security review; endpoint không được cho phép replay sau restart.

### 4.3 Transaction hoàn tất và idempotency

Trong cùng transaction, sau khi xác thực quyền và challenge:

1. Khóa appointment/challenge theo thứ tự nhất quán; đọc lại trạng thái hiện tại sau khi khóa.
2. Kiểm tra trạng thái vẫn `CONFIRMED`, đúng member/PT, đủ điều kiện thời gian, QR đúng lịch và chưa dùng.
3. Cập nhật appointment sang `COMPLETED`; xác định transition `ptSessionState` theo mô hình UC08 — dự kiến `HELD → CONSUMED` — và ghi audit nếu quy ước hiện có yêu cầu.
4. Tạo đúng một `CommissionAccrual` cho appointment; ràng buộc unique theo `appointmentId` bảo vệ kể cả khi có hai request đồng thời.
5. Đánh dấu challenge đã tiêu thụ và lưu kết quả idempotency trước khi commit.

Nếu một bước lỗi, không được để appointment completed mà thiếu commission hoặc ngược lại. Hai request member đồng thời chỉ một request thực hiện transition; request retry cùng `requestId` nhận kết quả ban đầu; request mới sau khi lịch đã hoàn tất trả lỗi conflict phù hợp. Không tự tạo commission với trạng thái CANCELLED/NO_SHOW.

### 4.4 Schema/config đề xuất

- `CommissionAccrual`: `id`, `appointmentId` (unique, FK), `trainerId`, `amountVnd` integer, `currency` nếu nhóm muốn chuẩn hóa tiền tệ, `status=ACCRUED`, `createdAt`. Không thêm cơ chế payout nếu không có UC tương ứng.
- Challenge lưu tối thiểu `appointmentId`, `trainerId`, `payloadHash`, `issuedAt`, `expiresAt`, `consumedAt`/status và thông tin idempotency cần thiết. Hash payload; hạn chế giữ bí mật tái dựng QR.
- Cấu hình mức demo đã chọn: `PT_COMMISSION_PER_SESSION_VND=50000`, áp dụng cho mỗi buổi PT 60 phút đã `COMPLETED`. Validate là số nguyên VND không âm/hợp lệ lúc khởi động; lưu giá trị vào `CommissionAccrual.amountVnd` làm snapshot để thay đổi config sau này không đổi khoản cũ.
- Không tính tiền theo giá gói; không tạo invoice/payment cho commission; UC09 chỉ ghi khoản phải trả PT.
- Migration không xóa lịch sử appointments. Ràng buộc unique và FK cần chạy migration trên DB test trước khi merge.

### 4.5 Bàn giao/acceptance UC09

- [ ] API list lịch hiện có vẫn hoạt động; quyền member/PT không bị mở rộng nhầm.
- [ ] QR payload không thể giả mạo/chỉnh appointmentId, hết hạn theo server, chỉ dùng đúng appointment/trainer.
- [ ] Hai hội viên khác nhau, hai lịch khác nhau và PT không sở hữu lịch đều bị kiểm tra đúng.
- [ ] Double request cùng requestId trả kết quả ổn định; request khác cạnh tranh không tạo hai accrual.
- [ ] Appointment transition, `ptSessionState`, challenge consumption và accrual nhất quán sau commit/rollback.
- [ ] Mức 50.000 VND được snapshot; CANCELLED/NO_SHOW không phát sinh accrual.
- [ ] Có migration, fixture hai role, hướng dẫn thử mã hợp lệ/hết hạn/dùng lại và ví dụ lỗi cho Liệu/Trí.

## Tham chiếu bàn giao — UC12 Catalog bài tập (owner hiện tại: Quang)

> Nội dung bên dưới được giữ làm ghi chú thiết kế từ phân công trước. UC12 đã chuyển sang Quang để cùng owner với UC14/18/19; đây không phải deliverable hiện tại của Hợp. Spec công việc hiện hành nằm trong [Quang-Backend.md](./Quang-Backend.md).

### 5.1 Thiết kế domain và API

Hiện chưa có Exercise catalog. Thêm model có mã ổn định và dữ liệu cấu trúc, tối thiểu:

| Dữ liệu | Quy tắc |
|---|---|
| Exercise | `id` UUID, `code` unique, `name`, nội dung hướng dẫn, trạng thái active/archived, timestamps. Seed với mã ổn định, không dùng tên làm ID. |
| Nhóm cơ | Nhóm cơ chính và 0..n nhóm phụ qua mã chuẩn; label tiếng Việt là dữ liệu hiển thị, API filter truyền code. |
| Dụng cụ | Mã/label chuẩn và liên kết N:N với bài. Tách “loại dụng cụ cần” khỏi record thiết bị vật lý trong UC10. |
| Movement type | Mã/label chuẩn để lọc; enum/code phải thống nhất shared contract và UC19. |
| Media | Loại IMAGE/GIF/VIDEO, URL, thumbnail, alt text/thứ tự; lỗi tải media không làm hỏng ExerciseDto. Nguồn lưu trữ và quyền URL phải được chốt. |

Endpoints theo [contract UC12](./api-contracts/UC12-exercise-library.md):

- `GET /api/exercises?query=&muscleGroup=&equipmentCode=&movementType=&page=1&pageSize=20` — MEMBER/TRAINER, tìm/lọc/phân trang, query rỗng hợp lệ; pageSize mặc định 20, tối đa 100.
- `GET /api/exercises/filters` — option codes/labels từ catalog thật, không hardcode enum riêng trong frontend.
- `GET /api/exercises/:id` — thông tin chi tiết/media/safety/equipment state; `memberHistory` chỉ thuộc chính hội viên gọi API, Trainer nhận null.

Validate query, normalize search, sort ổn định (ví dụ name + id) để phân trang không nhảy; response list phải trả `total/page/pageSize`. Archive bài không làm đứt log lịch sử; ID đã được log vẫn resolve được hoặc trả trạng thái archived rõ ràng.

### 5.2 Trạng thái thiết bị và lịch sử cá nhân

- Chốt nghĩa `equipmentState` trước khi code. Không thể suy từ yêu cầu “cần dumbbell” thành “còn dumbbell ở phòng” nếu Exercise–equipment type chưa map đến các thiết bị UC10. Contract cần thống nhất trạng thái như `AVAILABLE`, `PARTIAL`, `UNAVAILABLE`, `UNKNOWN` và nguồn đếm.
- `memberHistory` lấy từ workout log của user hiện tại; không nhận memberId từ query. Không có log trả `null`, không bịa 0 kg/reps. Trainer/public view không trả lịch sử cá nhân.
- Lỗi media có thể trả URL hỏng; backend vẫn trả metadata và các trường hướng dẫn còn lại.

### 5.3 Tích hợp với UC13 workout log và UC14/18/19

Hiện `WorkoutExercise` lưu tên và key tự do, không có FK. Migration/transition phải:

1. Thêm `exerciseId` nullable, FK tới Exercise; giữ `exerciseName` làm snapshot hiển thị và giữ nguyên logs cũ.
2. Backfill chỉ khi key/tên chuẩn hóa khớp **duy nhất** với một catalog item. Tên trùng/không khớp để `exerciseId=null`; không suy đoán nhóm cơ.
3. Với log mới từ UC12, API contract yêu cầu `exerciseId` hợp lệ và lưu snapshot name/code; trong giai đoạn tương thích, không làm hỏng client cũ chỉ gửi `exerciseName` cho đến khi frontend/UC13 owner cập nhật.
4. Rà unique `(sessionId, exerciseKey)`/PR key logic để hai tên alias của cùng Exercise không tạo bản ghi trùng hoặc làm mất PR. Việc đổi key PR phải preserve record hiện tại và có kiểm chứng migration.
5. Chia sẻ DTO/code với Quang trước khi Quang làm UC18/19; AI chỉ tham chiếu exerciseId/code được catalog trả về, không tạo tên bài tự do trong response.

### 5.4 Acceptance UC12

- [ ] Catalog seed có code ổn định, filters trả đúng option; query sai bị validation rõ.
- [ ] Member/Trainer xem được catalog; member không xem lịch sử của người khác; tài khoản sai role bị từ chối.
- [ ] Pagination ổn định, total đúng, pageSize được giới hạn; bài archived không xuất hiện trong tìm kiếm mặc định.
- [ ] Mất media không làm 500 endpoint detail; URL/metadata không lộ storage secret.
- [ ] Log cũ vẫn đọc/ghi được; backfill không gán nhầm log ambiguous; PR hiện có được bảo toàn.
- [ ] Exercise IDs và enums đã chia sẻ cho Quyền/Quang/Trí; có bộ dữ liệu seed để test status dụng cụ và member history.

## Tham chiếu bàn giao — UC14 Progress/Recovery (owner hiện tại: Quang)

> Nội dung bên dưới được giữ làm ghi chú thiết kế từ phân công trước. Quang hiện sở hữu UC14 cùng UC12/18/19; Hợp không triển khai endpoint progress/recovery trong PA5.

### 6.1 API và quyền dữ liệu

Thêm `GET /api/progress/my?from=YYYY-MM-DD&to=YYYY-MM-DD` (MEMBER-only), trả `period`, `asOf`, `sourceUpdatedAt`, `freshness`, `exerciseProgress[]`, `muscleRecovery[]` như [contract UC14](./api-contracts/UC14-progress-recovery.md). Profile lấy từ bearer session; không chấp nhận memberId. Giữ `GET /api/workouts/my/records` hiện có và không thay đổi output cũ để tránh regression UC13.

Validate date-only thật, `from <= to`, giới hạn khoảng truy vấn sau khi nhóm chốt; chuyển biên ngày `Asia/Ho_Chi_Minh` thành khoảng timestamp nhất quán. Bảo đảm query chỉ lấy data member sở hữu và endpoint không cache response giữa các member (`Cache-Control: no-store`).

### 6.2 Quy tắc tính toán

- PR/1RM dùng hàm hiện có `calculateEpley1RM`: chỉ set type `R` có external load hợp lệ; `W`, `D`, `F`, bodyweight/weight không hợp lệ không được tạo estimated 1RM theo luật UC13. Tôn trọng cách PersonalRecord đánh dấu baseline/PR; không viết công thức song song khác.
- Progress history được gom theo `exerciseId` ổn định, sắp theo ngày thực hiện rồi thứ tự set; trả `currentPRKg` từ record hiện có/logic rebuild. Không gộp hai bài khác nhau chỉ vì tên tương tự.
- Recovery: hard set là `R`, `D`, `F`; `W` bị bỏ qua. Tính `hardSetsLast72h` theo member + Exercise muscle mapping, không lấy dữ liệu của user khác.
- Trạng thái theo last hard set: `<48h = RED`, `48h đến <72h = YELLOW`, `>=72h = GREEN`; thiếu workout, thiếu exerciseId/muscle mapping hoặc dữ liệu giờ không đáng tin thì `NO_DATA`. Backend tính; UI chỉ render.
- `asOf` là timestamp server; `sourceUpdatedAt` là thời điểm nguồn mới nhất dùng để tổng hợp; nếu dùng snapshot cũ trả `STALE` và thời điểm của snapshot, không giả `CURRENT`.
- Empty range hợp lệ trả `exerciseProgress=[]`, nhóm cơ có thể hiện `NO_DATA` theo cách DTO được chốt. Không trả 0 PR/green khi thực tế không có dữ liệu.

### 6.3 Blocker dữ liệu thời gian và phạm vi BMI/TDEE

Schema hiện tại của `WorkoutSession` có `performedOn` kiểu DATE, không có `performedAt`; `createdAt` là lúc ghi log, không chứng minh buổi tập diễn ra lúc đó. Vì vậy không thể phân loại ngưỡng 48/72 **giờ** chính xác từ dữ liệu cũ. Quang cần nhóm chốt một trong hai hướng trước khi công bố metric:

1. Thêm `performedAt`/thời điểm tập thực tế cho log mới, quy định timezone/độ chính xác và xử lý log cũ là `NO_DATA` nếu không có thời gian đáng tin; hoặc
2. Sửa UCSpec và contract thành phân loại theo ngày tập nếu bài tập PA5 không cần giờ chính xác.

Không dùng `createdAt` thay `performedAt` và không bịa giờ 12:00. Ghi rõ migration/response behavior cho lịch sử PA4.

TIEN_DO_CHUC_NANG ghi UC14 có BMI/TDEE, trong khi API contract/đề xuất D04 đang bám UCSpec hiện được mô tả là recovery/1RM/PR và tạm hoãn BMI/TDEE. **Đây là mâu thuẫn phải được nhóm xác nhận** trước khi Quang thêm schema. Nếu nhóm giữ BMI/TDEE, cần bổ sung đặc tả về đo chiều cao/cân nặng, lịch sử đo, nguồn/đơn vị, tuổi/giới tính/hoạt động nếu công thức cần, làm tròn, giới hạn y tế và privacy. Không tự thêm fields theo suy đoán.

### 6.4 Acceptance UC14

- [ ] Chỉ MEMBER truy cập dữ liệu chính mình; không thể đổi ID để đọc member khác.
- [ ] 1RM/PR khớp luật UC13 và dữ liệu nguồn; set W/D/F không đóng góp vào 1RM theo luật hiện tại.
- [ ] Heatmap sử dụng mapping catalog; R/D/F tính là hard set, W không tính; ngưỡng 48/72 không lệch biên.
- [ ] Log cũ thiếu mapping/thời điểm không bị gán nhóm cơ/giờ giả; thể hiện `NO_DATA`/freshness đúng.
- [ ] Date range, timezone, empty và stale được kiểm tra; response không cache nhầm member.
- [ ] BMI/TDEE chỉ xuất hiện sau khi UCSpec/decision được chốt và có schema/data source đầy đủ.

## UC11 — Báo cáo sự cố thiết bị (owner: Hợp)

Hợp tiếp nhận backend UC11 để giữ nhóm phụ thuộc Exercise/AI cho Quang. Chi tiết contract ở [UC11](./api-contracts/UC11-equipment-incident.md); mọi mục còn là đề xuất phải được chốt trước khi triển khai.

### Nhiệm vụ backend

- Tạo luồng tra thiết bị theo QR hoặc mã thủ công cho MEMBER/TRAINER; chỉ nhận đúng một loại định danh và chỉ trả summary an toàn. Mã thiết bị đã retired phải có lỗi riêng; không trả payload QR quản trị hoặc trường nội bộ.
- Tạo phiếu sự cố với reporter lấy từ session, không tin ID/role từ request. Validate `incidentType`; `OTHER` bắt buộc mô tả; severity do server suy ra theo mapping được nhóm duyệt.
- Bổ sung upload ảnh theo contract nhóm chốt. Tối đa 3 ảnh theo UCSpec; xác thực chủ sở hữu file, MIME/dung lượng/expiry và quyền đọc. Không nhận base64 trong JSON, không expose key Storage. Nếu storage adapter chưa có, ghi rõ mock/blocked.
- Lưu incident, transition trạng thái thiết bị, history và yêu cầu thông báo nhất quán. Lỗi notification không được rollback phiếu đã lưu; Admin vẫn đọc phiếu qua Web Admin. Push hiện mô phỏng, không khẳng định FCM thật.
- Xử lý rate limit, incident OPEN đã tồn tại, bổ sung phiếu, retry cùng `requestId`, requestId reuse với payload khác và hai request đồng thời theo contract chốt. Không tạo incident/history/notification trùng.
- Cung cấp danh sách phân trang/lọc OPEN và chi tiết cho ADMIN; kiểm tra reporter chỉ đọc/bổ sung phiếu của mình. Không thay quy trình resolve/retire thiết bị UC10.

### Bàn giao và kiểm chứng UC11

- Route/DTO/error codes và shared types; migration tương thích model Equipment/EquipmentIncident/EquipmentHistory; seed cho thiết bị AVAILABLE, OUT_OF_ORDER, RETIRED và phiếu OPEN.
- Kiểm tra role/ownership, validation, transaction, idempotency, race condition, ảnh hợp lệ/không hợp lệ, thông báo lỗi và tương thích API admin UC10.
- Bàn giao cho Liệu và Trí endpoint thực tế, mẫu request/response, cách tạo fixture, trạng thái notification (mock/real), giới hạn upload và blocker còn lại.

## UC17 — Báo cáo vận hành cho Admin

### 7.1 Endpoint và quyền

Tạo endpoint riêng `GET /api/reports/operations?from=YYYY-MM-DD&to=YYYY-MM-DD&bucket=DAY|MONTH|YEAR`; không mở rộng `GET /api/dashboard` bằng các field không tương thích. Contract tham chiếu [UC17](./api-contracts/UC17-operations-report.md).

- Chỉ role/capability được duyệt xem báo cáo; role hiện tại mới có ADMIN/TRAINER/MEMBER. Dòng D05 đề xuất capability `REPORTS_VIEW`, nhưng cần ghi nhận đã duyệt trước khi thêm guard/seed. Đến khi chốt, không mở doanh thu cho mọi role hoặc dùng frontend hiding làm access control.
- `from`/`to` là ngày địa phương inclusive theo `Asia/Ho_Chi_Minh`; server chuyển thành `startOf(from)` đến `startOf(dayAfter(to))` dạng half-open interval. Kiểm tra `from <= to`, bucket hợp lệ và giới hạn range theo quyết định nhóm.
- Response trả `period`, `asOf`, `dataStatus` theo nguồn và metric. Dữ liệu metric thiếu không trả 0 giả; dùng `null`/reason đã chốt.
- Tính toán trong query/transaction nhất quán (ưu tiên repeatable-read cho một report) và tránh N+1. Metric lớn có index theo timestamp/status/foreign key phù hợp.

### 7.2 Định nghĩa metric phải giữ thống nhất

| Metric | Nguồn/cách tính | Điều kiện không được suy diễn |
|---|---|---|
| Collected | Payment `CONFIRMED` theo `confirmedAt` trong kỳ; loại payment/test reference giả như dashboard hiện tại loại `GD-TESTQR-`. | Không đếm pending, invoice, hay cùng payment qua nhiều bảng hai lần. |
| Refunded / net collected | Refund đã được xác nhận trong kỳ; net = collected − refunded. | Schema hiện không có bản ghi refund riêng; Payment `CANCELLED`, thao tác reconciliation `DISMISS` hoặc lời ghi chú không chứng minh tiền đã hoàn. Phải có nguồn/decision trước khi tính; nếu chưa có thì metric unavailable/null, không giả 0. |
| PT utilization | Slot đủ điều kiện mở theo lịch sử / ca đã đặt theo trạng thái contract; completed-with-member-confirmation tách riêng. | `WorkingSlot` chỉ giữ status hiện tại, thiếu lịch sử OPEN/UNAVAILABLE; không thể dựng mẫu số lịch sử từ hiện tại. Cần model history/event hoặc chốt chỉ báo cáo kỳ sau migration. |
| New members | Tài khoản/hồ sơ hội viên được tạo trong kỳ theo timestamp và tiêu chí kích hoạt đã thống nhất. | Không đồng nhất pending verify với active member nếu UCSpec không nói vậy. |
| First-time purchasers | Số member có Payment CONFIRMED đầu tiên trong kỳ, dựa `confirmedAt` toàn lịch sử. | Phân biệt với số hội viên mới tạo; loại test transaction. |
| Churn/retention | Theo định nghĩa UCSpec: cohort đầu kỳ và trạng thái cuối kỳ, có mẫu số/tử số trả minh bạch. | Membership chỉ có trạng thái hiện tại; cần status history hoặc nguồn audit đáng tin. Không dùng status hiện tại áp ngược quá khứ. Nếu kỳ đang chạy thì `provisional=true`. |
| Check-in by time | CheckInRecord được chấp nhận theo `checkedInAt`, nhóm giờ local VN. | Không tính request bị từ chối, QR lỗi hoặc retry trùng; dùng event đã commit. |

Contract v0.1 trả `dataStatus` per source (`CURRENT`, `DELAYED`, `INSUFFICIENT_HISTORY` cần chốt enum) và ví dụ số. Hợp cùng Quyền/Trí phải chốt nullability, dataStatus enum, bucket granularity và semantics `provisional` trước khi UI dùng; bảng ví dụ không phải dữ liệu production.

### 7.3 Acceptance UC17

- [ ] `GET /api/dashboard` và `DashboardDto` hiện tại không đổi hành vi.
- [ ] Role không có capability bị từ chối ở backend với `403 REPORT_FORBIDDEN`; không rò doanh thu qua query khác.
- [ ] Biên ngày/timezone đúng ở ngày đầu/cuối, tháng, năm và khoảng sai.
- [ ] Collected, first-time purchasers và check-ins truy vấn từ nguồn chuẩn, không đếm trùng test rows.
- [ ] Refund, utilization, churn/retention chỉ được công bố khi source history đủ; nếu thiếu thì trả null + lý do/status đã chốt.
- [ ] Report cùng một kỳ trả số có thể tái lập; precision VND integer/Decimal được serialize ổn định; không trả `NaN`/infinity.
- [ ] Dữ liệu partial được đánh dấu theo nguồn, không biến lỗi truy vấn một metric thành số 0 cho toàn report.

## 8. Migration, shared contracts, test và phối hợp

### 8.1 Thay đổi cần bàn giao

- Prisma migrations cho QR challenge/commission và incident/type/history/upload metadata; report history/capability chỉ khi nhóm duyệt.
- Controllers/services/validation/module registration và error codes tương ứng.
- DTO/enums trong `shared/src/index.ts`; update contract Markdown cùng route/field changes.
- Seed thiết bị/incident và ledger báo cáo có thể tính tay; seed không được xóa dữ liệu của DB đang dùng.
- `.env.example` bổ sung tên biến cần có, chỉ dùng placeholder; không commit secret. Cập nhật README chạy migration/seed.
- DB indexes/constraints và kiểm soát unique/idempotent mutations; có hướng rollback migration nếu release bị dừng.

### 8.2 Ma trận phối hợp

| Người | Nội dung cần thống nhất với Hợp |
|---|---|
| Liệu | UC09 endpoints/QR errors/idempotency; UC09 màn PT phát QR cần owner rõ; UC11 lookup/report/upload/list/detail, lỗi và trạng thái phiếu. |
| Quyền | UC17 metric semantics/nullability/permission và trạng thái partial data; UC12/14/19 do Quang phụ trách. |
| Quang | Chỉ rà thay đổi equipment/shared schema có ảnh hưởng; Quang sở hữu toàn bộ catalog/progress/AI UC12/14/18/19 nên không cần bàn giao Exercise từ Hợp. |
| Trí | Fixture cho race/idempotency/ownership, legacy migration, date boundaries, data unavailable, expected response; ghi pass/fail theo DB/build thật. |

### 8.3 Kiểm chứng kỹ thuật và bằng chứng

Với mỗi UC, người làm backend cần bổ sung/duy trì kiểm tra service/controller/DB phù hợp dự án, bao gồm happy path, validation, unauthorized/forbidden, not found, concurrency, duplicate request, migration dữ liệu cũ, null/empty và timezone. Dùng database test tách biệt; không chạy migration phá dữ liệu local dùng chung. Hướng dẫn QA phải ghi lệnh chuẩn bị DB/seed, role và fixture IDs, request ví dụ, expected status/body, cách reset dữ liệu riêng và log không chứa token/QR secret.

Hợp bàn giao cho Trí trước khi gọi “done”: commit/build, migration status, API route/DTO, fixture, expected result cho mỗi case, các blocker còn lại, log test tự động/thủ công và cách tái hiện. Không đưa screenshot/response giả làm bằng chứng tích hợp.

## 9. Thứ tự ưu tiên thực hiện

1. **Chốt contract UC09/11/17:** QR issuer/TTL/giờ đủ buổi; incident type/severity/rate limit/upload; report permission/refund/history.
2. **UC11 thiết bị:** chốt transaction/status/history, upload/push scope và API reporter/Admin để Liệu tích hợp.
3. **UC09 hoàn tất PT:** triển khai migration, idempotency và endpoint để Liệu tích hợp.
4. **UC17 report:** implement metric có nguồn chính xác; nếu thiếu history thì trả null/partial theo contract, không giả số.

## 10. Definition of Done chung cho Hợp

- [ ] Mỗi route có role, ownership, validation, DTO và error code được ghi trong spec.
- [ ] Data writes nhiều bảng atomic; unique/idempotency bảo vệ retry và cạnh tranh.
- [ ] Migration giữ tương thích dữ liệu PA4; backfill có điều kiện; lịch sử mơ hồ không bị tự gán.
- [ ] `@fithub/contracts`, backend implementation, API docs và fixtures khớp cùng một phiên bản.
- [ ] Logic metric dùng một nguồn và timezone rõ; thiếu nguồn trả tình trạng thiếu, không bịa số.
- [ ] Có minh chứng cho build/check kỹ thuật trên DB test; không ghi “đạt” cho phần chỉ mới đề xuất/mock.
- [ ] PR nêu UC, migration, env vars (không lộ giá trị secret), contract thay đổi, lệnh kiểm tra và blocker còn lại.
