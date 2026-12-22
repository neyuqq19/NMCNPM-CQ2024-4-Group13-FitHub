# PA5 — Đặc tả công việc Backend của Trương Minh Quang

**Phiên bản:** 0.3 · **Ngày cập nhật:** 27/11/2026  
**Phụ trách:** Quang · **Frontend phối hợp:** Quyền (UC12/14/19), Liệu (UC18) · **Backend phối hợp:** Hợp (UC09/11/17 khi có thay đổi schema chung), Trí (QA)

## 1. Mục tiêu và ranh giới sở hữu

Quang phụ trách bốn use case backend PA5, được gom thành một chuỗi phụ thuộc dữ liệu:

| UC | Thành phần backend Quang bàn giao | Frontend consumer |
|---|---|---|
| UC12 — Thư viện bài tập | Catalog chuẩn hóa, tìm/lọc/chi tiết, hướng dẫn/media, trạng thái dụng cụ, lịch sử cá nhân và liên kết workout log với `exerciseId`. | Quyền — Mobile; cùng Quang sử dụng trong UC14/18/19. |
| UC14 — Tiến độ và phục hồi | Chuỗi 1RM/PR, heatmap recovery, freshness/stale và quyền riêng tư theo Member dựa trên Exercise catalog. | Quyền — Mobile. |
| UC18 — Tạo kế hoạch tập bằng AI | Validate khảo sát; gọi Gemini qua adapter server; validate đầu ra với Exercise catalog; lưu draft có owner/version/expiry; áp dụng chỉ sau xác nhận. | Liệu — Mobile hội viên. |
| UC19 — Trợ lý hỏi đáp và đổi bài | Chat có guard an toàn; đề xuất thay bài từ cùng catalog UC12 và workout/member context; mutation thay bài kiểm tra ownership/version/idempotency. | Quyền — Mobile hội viên. |

Backend NestJS 11 là ứng dụng chung. Quang không tạo API/server riêng cho từng client và không thay quyền truy cập bằng cách chỉ ẩn nút trên frontend. Quang sở hữu liền mạch catalog → progress/recovery → AI plan/assistant để UC14/18/19 không phải chờ bàn giao từ backend owner khác. Hợp sở hữu UC09/11/17; Quang phối hợp với Hợp khi cần sửa schema dùng chung. AI chỉ trả output đã kiểm định; không để Gemini tự quyết DB mutation.

## 2. Hiện trạng code đã rà và hệ quả

Repository tham chiếu: `D:\DoAnNMCNPM\Group13-FitHub\src`.

Contract tham chiếu: [UC12](./api-contracts/UC12-exercise-library.md), [UC14](./api-contracts/UC14-progress-recovery.md), [UC18](./api-contracts/UC18-ai-training-plan.md), [UC19](./api-contracts/UC19-ai-assistant.md), [các quyết định kỹ thuật PA5](./api-contracts/00-CAC-QUYET-DINH-PA5.md). Các endpoint mới trong đó vẫn là đề xuất cho đến khi owner xác nhận.

| Phần | Hiện có | Hệ quả cần xử lý |
|---|---|---|
| UC11 thiết bị | `modules/equipments` đã có `EquipmentsController/Service`; list/detail/create/update/report/resolve/retire đều kiểm tra ADMIN. `EquipmentIncident` chỉ có description/severity/status/reporter/resolver/timestamps. | Không mở quyền trên `POST /api/equipments/:id/incidents` cho Member. Tạo route báo sự cố người dùng riêng, chia sẻ logic trạng thái với module equipment để không có hai đường cập nhật khác nhau. Cần bổ sung type/ảnh/needsVerification/idempotency theo contract đã duyệt. |
| Thiết bị và QR | `Equipment` có code unique, `qrCodePayload` unique, status OPERATIONAL/OUT_OF_ORDER/RETIRED. Admin API trả DTO thiết bị có payload QR. | Lookup Member chỉ trả summary an toàn; không trả payload QR hoặc dữ liệu quản trị. Mã QR thiết bị là mã tĩnh xác định thiết bị, không tự coi nó là xác nhận thiết bị đang an toàn/đang rảnh. |
| Notification | `modules/notifications` có inbox và `push.adapter.ts`; adapter hiện mô phỏng FCM. | Không ghi “đã push FCM thật”. Phiếu UC11 phải đọc được qua Web Admin kể cả push mô phỏng/thất bại. Tạo notification bền vững hoặc event cùng transaction nếu contract nói QUEUED. |
| Storage | Chưa thấy Storage/Supabase Storage adapter trong backend source. | Upload ảnh UC11 là phần mới. Không cho client gửi base64 vào JSON/nhận storage key; cần chốt adapter, MIME, dung lượng, quyền truy cập URL trước code. |
| AI/Gemini | Chưa thấy AI module, Gemini adapter, model hoặc cấu hình Gemini trong backend source. `configuration.ts` hiện chỉ có port/database/origins/sessionSecret/nodeEnv. | Tạo adapter/config mới có server-only secret, timeout và retry; không để mobile gọi Gemini trực tiếp. Không coi endpoint AI đã tồn tại. |
| Workout | `modules/workouts`; `WorkoutSession`/`WorkoutExercise`/`WorkoutSet`/`PersonalRecord`. WorkoutExercise lưu name/key tự do, không có `exerciseId`; session không có status active/draft; `WorkoutSession.performedOn` là DATE. | UC19 cần ID catalog từ UC12 cùng module owner, version/session ownership và contract ghi buổi chưa hoàn thành. Các set đã lưu hiện được coi là set đã hoàn thành; không thể suy ra exercise nào còn chưa tập. |
| Dữ liệu hội viên | Workout Service lấy member từ session và kiểm tra ownership; đây là mẫu cần giữ. | Mọi plan/conversation/workout thay đổi phải gắn user hiện tại ở server; không nhận memberId có thể giả mạo từ body. |
| Validation/rate limit | Một số controller dùng `class-validator`/`ValidationPipe`; `@nestjs/throttler` xuất hiện trong Auth, không có bằng chứng đã áp dụng toàn cục. | Không mặc định AI/incident routes được rate-limit sẵn. Cấu hình/ràng buộc riêng và trả mã lỗi ổn định. |

### Điểm vào code dự kiến

- UC12: thêm catalog module, đề xuất `backend/src/modules/exercises/`; phối hợp `modules/workouts` để liên kết `exerciseId` mà vẫn giữ log cũ.
- UC14: thêm `backend/src/modules/progress/` hoặc mở rộng workouts sau khi thống nhất boundary; dùng Exercise mapping và workout history.
- UC18/19: đề xuất module `backend/src/modules/ai/` tách `training-plans` và `exercise-assistant`; đăng ký trong `app.module.ts`; adapter Gemini không phụ thuộc Controller.
- Shared DTO: `shared/src/index.ts`; migrations: `backend/prisma/schema.prisma` và migration SQL/Prisma.
- Notification adapter: `backend/src/modules/notifications/`; dùng API nội bộ, không gọi FCM trực tiếp từ feature.

## 3. Quy trình và chuẩn tích hợp

1. Trước khi sửa, ghi `git status` và branch hiện tại. Không xóa/reset các thay đổi local người khác; repository đã có thay đổi chưa commit trong source.
2. Đối chiếu UCSpec v1.5, contract UC12/14/18/19 và schema hiện hữu. Phân loại rõ field/rule nào đã có, đề xuất, hay Quang sẽ implement mới. UC11 đã chuyển ownership sang Hợp.
3. Chốt contract với Quyền/Liệu; rà với Hợp khi migration đụng module thiết bị, thanh toán hoặc report. Chốt route, DTO, enum, nullability, role, ownership, lỗi, timeout/retry và fixture.
4. Dùng `AuthService`/session hiện có; lấy role/profile từ server. Validate input qua DTO; không tin role, reporter, memberId, equipment status hay exercise compatibility do client gửi.
5. Mọi mutation DB nhiều bảng dùng Prisma transaction và unique/locking/idempotency phù hợp. Tác vụ bên ngoài (Gemini/Storage/push) không được giữ transaction DB mở trong lúc chờ mạng.
6. Response AI phải parse/validate bằng schema allowlist trước khi lưu/trả. Không `JSON.parse` rồi tin toàn bộ nội dung model.
7. Thêm migration không phá dữ liệu; có seed QA và cách rollback/kiểm tra. Shared contract và Markdown đổi cùng PR với backend.

Quy ước chung theo [README hợp đồng](./api-contracts/README.md): prefix `/api`, Bearer token, JSON UTF-8, lỗi `{code,message,fieldErrors?}`, UUID, ngày local `YYYY-MM-DD` theo `Asia/Ho_Chi_Minh`, timestamp ISO UTC. Retry mutation cùng `requestId` và payload nhận cùng kết quả; cùng requestId khác payload trả `409 IDEMPOTENCY_KEY_REUSED`.

## Tham chiếu bàn giao — UC11 (owner hiện tại: Hợp)

> UC11 được chuyển sang Hợp; Phần dưới đây chỉ là ghi chú handoff từ phân công trước, không phải deliverable hiện tại của Quang. Contract/implementation owner là Hợp.

### Handoff 1 — Routes/DTO cũ

Chi tiết baseline ở [contract UC11](./api-contracts/UC11-equipment-incident.md). Tách route reporter khỏi API admin UC10:

| Method/route đề xuất | Role | Ý nghĩa |
|---|---|---|
| `POST /api/equipment-incidents/lookup` | MEMBER/TRAINER | Nhận đúng một trong `qrPayload` hoặc `equipmentCode`; xác định thiết bị và trả summary. |
| `POST /api/equipment-incidents/uploads` | MEMBER/TRAINER | Nhận tối đa ba file qua upload contract đã chốt; trả imageIds gắn quyền sở hữu/expiry. |
| `POST /api/equipment-incidents` | MEMBER/TRAINER | Tạo phiếu với `requestId`, `equipmentId`, `incidentType`, `description?`, `imageIds[]`. Severity do server suy ra. |
| `POST /api/equipment-incidents/:id/supplements` | Reporter sở hữu phiếu | Bổ sung nội dung/ảnh vào phiếu OPEN hiện có theo điều kiện đã chốt. |
| `GET /api/equipment-incidents?status=OPEN&page=1&pageSize=20` | ADMIN | Danh sách phân trang cho Web Admin. |
| `GET /api/equipment-incidents/:id` | ADMIN hoặc reporter sở hữu | Chi tiết phiếu và media URLs có quyền. |

Không trả `qrCodePayload`, `notes` nội bộ hoặc thông tin thiết bị không cần thiết cho reporter. Các media URLs phải có thời hạn/quyền phù hợp; private ảnh không được để thành public URL vĩnh viễn nếu D02 được nhóm duyệt.

### Handoff 2 — Validation và domain behavior cũ

- `lookup` yêu cầu đúng một trường; trim/normalize equipmentCode; so khớp QR payload chính xác. `RETIRED` trả `409 EQUIPMENT_RETIRED`. Không tìm thấy trả `404 EQUIPMENT_NOT_FOUND`; response chỉ gồm id/code/name/zone/status.
- Enum incidentType dùng code chuẩn: `CABLE_DAMAGED`, `WEIGHT_STACK_JAMMED`, `PAD_TORN`, `SAFETY_PIN_BROKEN_OR_LOOSE`, `OTHER`. `OTHER` bắt buộc mô tả; chiều dài tối đa và các loại còn lại được validate theo contract chốt. Không cho severity client chọn.
- Backend kiểm tra reporter role MEMBER/TRAINER; ghi `reportedById` bằng `user.id`; verify imageIds thuộc đúng user/phiên upload, đúng MIME/size, chưa gắn phiếu khác hoặc hết hạn.
- Phiếu mới và transition thiết bị phải atomic: lock equipment, kiểm tra status và phiếu OPEN hiện hành, tạo incident, cập nhật thiết bị nếu cần, tạo EquipmentHistory với actor/action/old→new, đánh dấu upload đã gắn. Nếu bước nào lỗi, rollback cả trạng thái/phiếu.
- Nếu thiết bị đã có incident OPEN: không tạo ticket/notification thứ hai. Trả incident hiện hữu hoặc mã `INCIDENT_ALREADY_OPEN` theo contract chốt; nếu trả incident, chỉ reporter được phép bổ sung. Không âm thầm ghi đè description/ảnh phiếu cũ.
- Nếu policy rate limit đánh dấu cần xác minh: vẫn persist report với `needsVerification=true`, nhưng không tự chuyển status thiết bị. Ghi rõ mức giới hạn, phạm vi đếm, khoảng thời gian, xử lý báo cáo an toàn nghiêm trọng và quyền Admin trước khi implement; không dùng ngưỡng tùy ý.
- Severity do server suy ra từ incidentType/rule đã được nhóm duyệt và lưu. Hợp phải bổ sung bảng mapping code → severity/ảnh hưởng thiết bị vào contract; chưa có mapping thì không giả định mọi sự cố đều HIGH hoặc tự cho client gửi.
- Chuyển `OPERATIONAL → OUT_OF_ORDER` chỉ theo policy đã chốt và trong transaction; `RETIRED` không quay lại operational qua UC11. Không sửa luồng resolve/retire của Admin hiện có.

### Handoff 3 — Idempotency, cạnh tranh và thông báo cũ

- Hash canonical request body theo `requestId`; retry cùng body trả cùng incident/result; cùng ID khác body trả `409 IDEMPOTENCY_KEY_REUSED`.
- Hai báo cáo đồng thời cùng thiết bị không được tạo hai OPEN incident hoặc ghi duplicate history. Dùng lock/unique constraint đảm bảo tính đúng ở PostgreSQL; frontend disable nút không đủ.
- Quy tắc notification: phiếu là nguồn dữ liệu chính. Nếu response có `adminNotification: QUEUED`, phải xác định đó là notification row/event được lưu bền vững, không chỉ là gọi push adapter thành công.
- Khuyến nghị ghi incident + Notification/inbox event trong cùng transaction; push delivery thực hiện sau commit. Push lỗi không rollback phiếu; Admin vẫn tra được danh sách. Adapter hiện mô phỏng FCM, vì vậy trạng thái không được ghi “push đã gửi tới điện thoại” nếu chưa dùng FCM thật.
- Nếu notification tạo bởi service ngoài transaction, dùng outbox/durable queue hoặc ghi nhận failure để không mất thông báo khi process dừng sau commit; chọn cách và viết test outage/restart.

### Handoff 4 — Storage/upload cũ

Chưa thấy `StorageAdapter` trong source. D02 hiện đề xuất private Supabase Storage, upload qua backend, tối đa 3 ảnh, JPEG/PNG/WebP tối đa 5 MiB mỗi ảnh. Đây vẫn là đề xuất cho tới khi nhóm chốt.

Nếu D02 được duyệt, implementation tối thiểu cần:

1. Interface provider-independent (ví dụ upload/read/delete); module UC11 không gọi Supabase SDK trực tiếp.
2. Giới hạn số file, byte size, MIME thực dựa nội dung file (không chỉ extension/header), tên object random, không lấy path từ client.
3. Metadata DB chứa object key/imageId, owner, content type, size, createdAt, incidentId nullable; chặn gắn ảnh người khác.
4. Upload thất bại không tạo incident; transaction tạo report không giữ mở trong suốt thời gian upload. File upload mồ côi cần expiry/cleanup có giới hạn.
5. Admin/reporter xem ảnh qua signed URL hoặc proxy có authorization; không phát service key.

Nếu nhóm chưa duyệt storage, chốt rõ UC11 bản đầu cho phép gửi không ảnh hay chặn report có ảnh; không giả lưu ảnh ở filesystem local và gọi đó là Supabase Storage.

### Handoff 5 — Acceptance UC11 cũ

- [ ] Member/Trainer lookup được QR/code; Admin API cũ không bị mở quyền nhầm.
- [ ] Reporter/body không thể giả actorId; phiếu lấy `reportedById` từ session.
- [ ] `OTHER` thiếu description, ảnh không thuộc uploader, file sai loại/quá lớn/quá số lượng bị từ chối.
- [ ] Ticket + equipment status + EquipmentHistory nhất quán sau commit/rollback; race cùng thiết bị không tạo duplicate OPEN tickets.
- [ ] Retry idempotent; duplicate open ticket không tạo thêm notification.
- [ ] needsVerification và severity theo policy đã duyệt; không có ngưỡng/mapping ngầm.
- [ ] Notification/push lỗi không mất phiếu; push adapter mô phỏng được thể hiện đúng trạng thái.
- [ ] Web Admin list/detail phân trang và trả ảnh có authorization; không thêm hành động sửa chữa UC10.

## 4. UC12 — Catalog bài tập chuẩn hóa

Quang sở hữu catalog vì đây là nguồn Exercise ID/metadata mà UC14 cần để tổng hợp progress/recovery, UC18 dùng để kiểm định kế hoạch AI và UC19 dùng để đề xuất bài thay thế. Chi tiết API ở [contract UC12](./api-contracts/UC12-exercise-library.md).

### 4.1 Catalog, bộ lọc và chi tiết

- Thiết kế catalog có `id` UUID/code ổn định, tên, trạng thái active/archived, hướng dẫn, lưu ý an toàn, lỗi thường gặp, nhóm cơ chính/phụ, kiểu vận động, dụng cụ và media. Nhóm cơ/dụng cụ/kiểu vận động có code chuẩn; frontend dùng options từ API/shared contract, không tự định nghĩa enum lệch server.
- Cung cấp danh sách `GET /api/exercises` có query, filter và pagination ổn định; query rỗng hợp lệ; pageSize mặc định 20 và max 100 theo contract. Cung cấp `GET /filters` và `GET /:id`; validate sai filter/page và trả `EXERCISE_NOT_FOUND` đúng chuẩn.
- Kiểm tra role MEMBER/TRAINER; endpoint lịch sử cá nhân chỉ trả history của Member hiện tại. Trainer không xem history riêng tư; không nhận memberId từ client để truy vấn người khác.
- `equipmentState`, `operationalCount`, `asOf` phải lấy từ nguồn thiết bị đã thống nhất. Không tuyên bố dụng cụ đang rảnh chỉ vì thiết bị ở trạng thái operational. Nếu mapping chưa đủ, trả trạng thái chưa xác định theo contract.
- Media là dữ liệu tùy chọn: lỗi URL/media không làm hỏng toàn bộ Exercise detail. Quyền URL/private storage phải được chốt; không trả storage key.

### 4.2 Nối Exercise với workout log hiện có

- `WorkoutExercise` hiện lưu `exerciseName`/`exerciseKey` tự do. Đề xuất thêm `exerciseId` nullable để giữ log cũ; log mới từ catalog phải lưu ID chuẩn và giữ tên snapshot để lịch sử không đổi khi catalog rename.
- Backfill chỉ khi exerciseKey/tên chuẩn hóa khớp duy nhất một catalog item; tên trùng/không khớp để null. Không tự gán nhóm cơ cho log không có mapping.
- Phối hợp trực tiếp với Quyền về request khi thêm bài từ thư viện; với Trí về fixture/migration cases; với Hợp nếu migration/shared schema đụng Equipment/incident module. Không cần bàn giao ID/DTO sang backend Quang khác vì cùng owner.
- Catalog phải được seed với ID/code ổn định, gồm bài có/không có media, nhiều nhóm cơ/dụng cụ và dữ liệu cho test lịch sử cá nhân.

### 4.3 Acceptance UC12

- [ ] Search/filter/pagination đúng `total`, page và không lặp/mất bản ghi; filter options lấy từ source chuẩn.
- [ ] Role, member ownership, empty/null history và not found được kiểm tra ở backend.
- [ ] Legacy logs được giữ; mapping chỉ backfill khi duy nhất; Exercise IDs dùng chung ở UC14/18/19.
- [ ] Migration, seed, shared DTO, API docs và fixture được bàn giao cho Quyền/Trí.

## 5. UC14 — Tiến độ, PR và recovery

Quang sở hữu UC14 cùng UC12 để không có handoff catalog/mapping giữa backend owners. Theo UCSpec v1.5, phạm vi là lịch sử tiến độ, 1RM/PR và recovery heatmap; BMI/TDEE chưa làm nếu UCSpec chưa bổ sung nguồn số đo/công thức. Chi tiết route ở [contract UC14](./api-contracts/UC14-progress-recovery.md).

### 5.1 API, dữ liệu và quyền riêng tư

- Cung cấp `GET /api/progress/my?from=YYYY-MM-DD&to=YYYY-MM-DD` cho MEMBER; profile lấy từ session, không nhận memberId. Response phân biệt `CURRENT`, `STALE`, dữ liệu rỗng và `NO_DATA`; cache phải scope theo Member.
- Gom workout history theo `exerciseId` catalog; trả chuỗi tiến độ, PR hiện tại, timestamp/source freshness và recovery theo nhóm cơ. Log cũ không map được không được đoán cơ hoặc tính vào recovery.
- Kiểm tra date range, timezone `Asia/Ho_Chi_Minh`, ngày đầu/cuối và khoảng không hợp lệ. Không phá `GET /api/workouts/my/records` hiện tại.

### 5.2 Công thức/ranh giới nghiệp vụ

- Ước tính 1RM theo `kg × (1 + reps/30)` cho loại set được UCSpec cho phép. Bản ghi đầu tiên là baseline, không tự coi là PR; bản ghi tăng mới được đánh dấu theo quy tắc được chốt.
- Hard sets là R/D/F trong cửa sổ 72 giờ; W bị loại. `<48h = RED`, `48h đến <72h = YELLOW`, `>=72h = GREEN`; thiếu exerciseId/mapping hoặc dữ liệu tin cậy trả `NO_DATA`.
- Schema hiện dùng `WorkoutSession.performedOn` DATE, chưa có giờ `performedAt`; không thể khẳng định mốc 48/72 giờ chính xác từ `createdAt`. Chốt với nhóm thêm nguồn timestamp thật hoặc cập nhật UCSpec sang quy tắc ngày trước khi công bố metric.

### 5.3 Acceptance UC14

- [ ] Member chỉ đọc dữ liệu của mình; cache không rò sang account khác.
- [ ] 1RM/PR và hard-set rules có expected values tính tay; tests ranh giới 48/72h chỉ chạy sau khi timestamp contract chốt.
- [ ] `STALE`, `NO_DATA`, empty range và mapping thiếu khác nhau rõ; không bịa giá trị xanh/0.
- [ ] BMI/TDEE không xuất hiện trong API cho đến khi được thêm vào UCSpec.

## 6. UC18 — Kế hoạch tập cá nhân hóa bằng Gemini

### 6.1 Routes

Theo [contract UC18](./api-contracts/UC18-ai-training-plan.md):

- `POST /api/ai/training-plans/preview` — MEMBER; validate khảo sát, tạo draft, trả plan đã kiểm định.
- `POST /api/ai/training-plans/:draftId/apply` — owner MEMBER; cần `requestId` + `expectedVersion`; apply chỉ sau thao tác xác nhận ở client.
- `GET /api/ai/training-plans/my/current` — MEMBER; trả `plan` hoặc `null`.

Profile owner luôn lấy từ session. Preview body chỉ nhận goal, days/week, weekdays, sessionMinutes, equipmentCodes, `healthDisclosure`; không nhận full profile/PII. Chuẩn hóa validation:

- goal đúng `MUSCLE_GAIN|FAT_LOSS|FITNESS`;
- `daysPerWeek` 2..6, số phần tử `availableDays` đúng số ngày và không lặp;
- sessionMinutes là 45/60;
- `equipmentCodes` thuộc catalog/options do UC12 của Quang cung cấp;
- `healthDisclosure.status` phân biệt `ANSWERED_NONE`, `HAS_LIMITATIONS`, `NOT_ANSWERED`; limitation codes phải có allowlist/version.

`NOT_ANSWERED` không đồng nghĩa không có hạn chế. Chốt với Liệu/nhóm xem preview bị block cho tới khi trả lời hay được tạo plan bảo thủ kèm warning; không gửi trạng thái chưa biết như `ANSWERED_NONE`.

### 6.2 Gemini adapter và kiểm định output

- Tạo interface `TrainingPlanGenerator`/provider adapter để controller/service không gắn trực tiếp Gemini. Chỉ adapter biết Gemini endpoint/model; gọi từ server với key trong env/config.
- `GEMINI_API_KEY` (placeholder trong `.env.example`), model name, timeout và retry limit là config server; không commit credential, không đưa key/prompt vào response/log/client bundle.
- Chỉ gửi dữ liệu tối thiểu đã chuẩn hóa: mục tiêu, số ngày, thời lượng, equipment codes, health limitation codes cần thiết. Không gửi tên/email/số điện thoại hoặc nguyên hồ sơ member.
- Prompt/model output là untrusted. Parse strict JSON/schema: ngày hợp lệ/không lặp; exerciseId phải tồn tại, active và được catalog UC12 trả; nhóm cơ/dụng cụ/hạn chế hợp lệ; sets/reps/rest nằm trong range nhóm chốt; thời lượng từng buổi không vượt cấu hình; không có text/HTML/URL không được phép.
- Validate safety/quality trước khi lưu hoặc trả; nếu output hỏng/ngoài catalog trả `422 AI_OUTPUT_REJECTED`; cần đánh giá chuyên môn trả `422 SAFETY_REVIEW_REQUIRED`, không có bypass.
- Theo UCSpec, retry Gemini tối đa hai lần bổ sung cho lỗi transient (tối đa 3 lần gọi); không retry validation error, safety block, hay lỗi 4xx permanent. Timeout/mất provider cuối cùng trả `503 AI_UNAVAILABLE` và không lưu draft giả.
- Không ghi raw prompt/raw response trong DB hoặc logs. Chỉ lưu input normalized tối thiểu và plan đã sanitize nếu D07 được duyệt.

### 6.3 Draft, version và apply

Đề xuất model `TrainingPlanDraft`: id, memberId, `requestId`/payload hash unique, version, status, normalized inputs cần để preview lại, sanitized days, validationWarnings, generatedAt, expiresAt, appliedAt. TTL 24 giờ là D07 đề xuất, cần duyệt.

- Retry cùng member + requestId + payload trả cùng draft/result; cùng requestId payload khác trả 409.
- Version tăng theo quy tắc đã chốt; preview mới không cho response cũ ghi đè current draft. Mọi apply phải đối chiếu owner, expiry, status READY, `expectedVersion` và chưa apply.
- Apply + tạo/đánh dấu plan current + đánh dấu draft APPLIED trong một DB transaction. Double apply cùng requestId trả kết quả cũ; apply với version stale trả `409 DRAFT_VERSION_CONFLICT`.
- Giữ lịch sử plan đã áp dụng; không sửa workout log đã tồn tại, không xóa plan cũ nếu UCSpec cần lịch sử. `GET current` trả `null` nếu chưa có plan.
- Cleanup draft hết hạn không xóa plan đã apply; cleanup an toàn khi đang xử lý apply (lock/status check).

### 6.4 Acceptance UC18

- [ ] Invalid survey/duplicate weekday/unknown equipment code trả 400 `VALIDATION_ERROR` và không gọi Gemini.
- [ ] Request payload không có PII; key chỉ có trên server; log đã redact.
- [ ] Provider timeout/retry theo giới hạn; AI unavailable không để draft READY giả.
- [ ] Output sai JSON, Exercise ID lạ, constraint violation hoặc unsafe bị từ chối, không persist plan có lỗi.
- [ ] Draft owner isolation, TTL/version/idempotency đều được kiểm tra; member khác không xem/apply được draft.
- [ ] Preview không mutate current plan; apply chỉ sau xác nhận, atomic và idempotent.
- [ ] `GET current` phân biệt null với lỗi; plan cũ/Workout history không bị ghi đè.

## 7. UC19 — Trợ lý tập luyện và đổi bài

### 7.1 Hỏi đáp chat

`POST /api/ai/exercise-assistant/chat` (MEMBER), body `requestId`, `conversationId?`, `message`; response `conversationId`, `answer`, `safetyNotice`, `generatedAt`.

- Validate message không rỗng, giới hạn ký tự/tần suất đã thống nhất; xử lý Unicode, strip control characters, không cho prompt tràn ngân sách.
- Chat không tạo/cập nhật workout, plan, membership hoặc database nghiệp vụ. Nếu cần hội thoại nhiều lượt, conversationId phải thuộc member hiện tại; user khác không được tiếp tục conversation đó.
- Guard an toàn trước/sau provider: nội dung đau cấp tính/chấn thương hoặc yêu cầu chẩn đoán trả `422 SAFETY_REVIEW_REQUIRED`/safetyNotice; không đưa lời khuyên điều trị hay đảm bảo kết quả y tế.
- Dùng nguồn nội bộ được duyệt (Exercise catalog/hướng dẫn) khi trả chỉ dẫn cụ thể; nếu thiếu căn cứ nói rõ giới hạn, không bịa bài/tính năng thiết bị.
- Conversation retention/endpoint history chưa chốt. Mặc định không lưu raw transcript lâu dài ngoài dữ liệu tối thiểu cần cho một request; nếu nhóm cần lưu lịch sử phải có retention, quyền xóa và policy trước khi release.

### 7.2 Sinh gợi ý thay bài

`POST /api/ai/exercise-assistant/swap-suggestions` (MEMBER) nhận `requestId`, `workoutSessionId`, `workoutExerciseId`, `reason`, `occupiedEquipmentIds`, `discomfortReported`.

Backend phải:

1. Lấy member từ token; xác nhận session và exercise thuộc member, target nằm trong session và phiên còn ở trạng thái được đổi.
2. Xác thực reason enum; equipment IDs phải tồn tại/thuộc gym; client không tự khẳng định equipment status ngoài dữ liệu server.
3. Truy vấn Exercise catalog UC12 của cùng owner; lọc active alternatives tương thích nhóm cơ/movement pattern, dụng cụ, member limitations và thiết bị nghi hỏng/đang bận đã khai báo.
4. Gọi adapter AI để xếp hạng/giải thích candidate; model không thể thêm exerciseId ngoài candidate set. Validate output và trả tối đa 3 options.
5. Nếu discomfortReported hoặc cần đánh giá chuyên môn, dừng thay bài an toàn và trả `422 SAFETY_REVIEW_REQUIRED`; nếu hết candidate trả `422 NO_SAFE_ALTERNATIVE`.
6. Lưu suggestion owner + source workout version + option IDs + expiry cần chốt; khi confirm, server kiểm tra suggestion không hết hạn/không của user khác.

`OPERATIONAL` không có nghĩa dụng cụ đang rảnh. Không trả replacement cần thiết bị đang bị báo lỗi; nếu nguồn dữ liệu chỉ biết status hoạt động, ghi rõ không đảm bảo availability theo thời gian thực.

### 7.3 Mutation thay bài và blocker mô hình session

Contract đề xuất `POST /api/workouts/:sessionId/exercises/:workoutExerciseId/replace` với `requestId`, `suggestionId`, `replacementExerciseId`, `expectedSessionUpdatedAt`.

Schema hiện tại của UC13 lưu WorkoutSession và các set đã được đánh dấu hoàn tất khi gửi; không có `IN_PROGRESS` status, `completed` trên WorkoutExercise, hoặc “planned but not done” exercise riêng. Do đó yêu cầu “chỉ thay phần chưa tập, giữ nguyên hiệp đã lưu” chưa có trạng thái dữ liệu đủ rõ.

Trước khi triển khai mutation, Quang phải cùng Trí/Quyền chốt một trong hai cách:

1. Thêm state/session draft và phân biệt exercise/set đã hoàn tất với chưa tập; endpoint chỉ thay exercise chưa bắt đầu, giữ nguyên set đã hoàn tất; hoặc
2. Sửa UCSpec/contract thành thao tác thay bài trên workout log đã lưu với quy tắc chỉnh sửa cụ thể, không gọi đó là “phần chưa tập”.

Không thay bài trong session đã lưu bằng cách xóa WorkoutExercise và tạo lại nếu điều đó làm mất set, PR, record hoặc lịch sử. Không cho AI tự ghi thay thế khi mới tạo suggestion.

Khi logic được chốt, mutation phải atomically validate owner + suggestion + expected `updatedAt`, giữ workout history, update target exercise và ghi audit/replacement record; optimistic conflict trả `409 SESSION_CHANGED`. Retry cùng requestId trả kết quả gốc, request khác sau thay thế trả lỗi conflict thích hợp.

### 7.4 Acceptance UC19

- [ ] Chat chỉ MEMBER; conversation owner check; no mutation; answer/safetyNotice theo schema và không lộ prompt/key.
- [ ] Unsafe query/AI output bị block; invalid input không gọi provider.
- [ ] Swap chỉ trả exercise IDs đang có trong catalog và tối đa ba; tương thích hạn chế/dụng cụ theo dữ liệu nguồn.
- [ ] Session/user/target ownership, status và version được kiểm tra ở server.
- [ ] Suggestion không đổi workout; chỉ endpoint replace sau confirm mới mutate.
- [ ] Thay bài atomic; completed sets/PR không mất; stale session trả 409; retry không thay hai lần.
- [ ] Chưa có state `IN_PROGRESS` thì endpoint replace chưa được nghiệm thu end-to-end; phải chốt schema/UCSpec trước.

## 8. Bảo mật, chi phí, retry và logging cho AI

- Tạo `AiProvider` boundary để test service bằng fake provider; production adapter giữ key ở server. Cấu hình provider/model/timeouts qua env, kiểm tra config lúc startup. Không có secret thì endpoint trả cấu hình unavailable rõ thay vì fallback sinh nội dung giả.
- Thiết lập request timeout, giới hạn concurrent calls và rate limit per authenticated member/route; ngưỡng cụ thể cần ghi contract/config. Trả `429 AI_RATE_LIMITED` nếu được duyệt; không để client làm retry storm.
- Retry chỉ cho network/429/5xx transient và theo giới hạn; backoff có trần; không retry quá số UCSpec. Provider timeout không giữ transaction DB lock.
- Redact message/profile/limitation khỏi logs. Log requestId, route, duration, provider status, validation outcome, không log prompt, model raw output, ảnh private, secret hoặc token.
- Đặt quota/cost guard cấu hình; dừng generation khi request quá dài hoặc vượt giới hạn. Không trả raw stack/provider error ra frontend.
- AI-generated content là dữ liệu không tin cậy; escape text, không render HTML, URL allowlist nếu media; không cho model gọi tool hoặc DB.
- Gemini được gọi qua server adapter; không expose API key hoặc prompt templates cho client.

## 9. Migration, shared contract và phối hợp liên module

### 9.1 Thay đổi dự kiến

- UC12/14 migrations: Exercise catalog/muscle/equipment/media relations; nullable `WorkoutExercise.exerciseId`; workout timestamp/history needed for recovery; index/constraints and controlled legacy mapping.
- UC18/19 migrations: training plan/draft/version; idempotency/suggestion/conversation data có TTL nếu cần; replacement history/session state chỉ sau khi blocker UC19 được chốt.
- Shared contracts trong `shared/src/index.ts`: request/response DTOs, error code unions, enums, nullability và limits; không để riêng shared types của Quang khác frontend.
- `configuration.ts`/`.env.example`: AI key/model/timeout/retry/rate limit và storage provider config khi được duyệt; placeholder duy nhất, không commit `.env`.
- Register modules trong `app.module.ts`, update API docs và seed QA an toàn.

### 9.2 Phối hợp frontend/QA và shared schema

| Phối hợp | Nội dung cần chốt |
|---|---|
| Liệu — UC18 | Survey/preview/apply DTO, safety/warning semantics, version/error codes, loading/error/retry behavior và fixture. |
| Quyền — UC19 | Chat/swap DTO, safetyNotice, limit/rate errors, suggestion lifecycle, expectedSessionUpdatedAt và response session sau replace. |
| Hợp — UC09/11/17 | Rà migration/shared types nếu Exercise/workout/progress changes touch appointment, equipment or report modules; Hợp owns these independent UCs, no Exercise catalog handoff. |
| Trí — QA | Case catalog filters/legacy mapping, progress formula/time boundaries, ownership, AI safety/idempotency, provider outage, draft expiry/version and stale session. |

## 10. Thứ tự triển khai đề xuất

1. **Chốt contract/schema UC12:** Exercise IDs, groups, equipment/movement codes, media, `exerciseId` migration và legacy mapping.
2. **Dựng catalog UC12 và fixture**; bàn giao Quyền/API sớm và sử dụng ngay trong cùng codebase cho UC14/18/19.
3. **Làm UC14 progress/recovery** sau khi chốt nguồn timestamp; không dùng `createdAt` thay thời gian tập.
4. **Dựng AI provider boundary/config** rồi làm UC18 preview/draft/apply và UC19 chat/swap generation; không sinh exercise ngoài catalog.
5. **UC19 replacement mutation** sau khi trạng thái session/version và dữ liệu workout đã đủ an toàn.
6. Handoff endpoint từng UC cho frontend/QA khi sẵn sàng; không chờ toàn bộ chuỗi mới tích hợp.

## 11. Definition of Done của Quang

- [ ] Mỗi route có auth/role/ownership, validation, response/error code và idempotency semantics được ghi.
- [ ] UC12 catalog, enums, Exercise IDs, media/equipment state và shared contracts có một nguồn chuẩn.
- [ ] UC14 progress/recovery dùng dữ liệu đúng member, timestamp đáng tin, công thức/ngưỡng đã duyệt và phân biệt `STALE`/`NO_DATA`.
- [ ] AI chỉ trả/áp dụng output đã kiểm định với catalog/safety allowlist; không có secret/PII/raw output lộ ra.
- [ ] Gemini adapter có timeout, lỗi provider rõ và config server-only; provider mock được ghi rõ là mô phỏng.
- [ ] Draft/suggestion owner, expiry, version, retry và apply/replace transaction được xử lý.
- [ ] Workout replacement không phá completed sets/PR; nếu schema chưa biểu diễn state thì blocker được ghi, không merge endpoint gây mất dữ liệu.
- [ ] Migration/seed/shared DTO/API docs đồng bộ; dữ liệu PA4 cũ được giữ hoặc có backfill kiểm soát.
- [ ] Có hướng dẫn QA với env var names, DB fixture, request mẫu, expected response và cách mô phỏng Gemini/storage outage; không đính kèm secret.
- [ ] PR nêu UC, migration, contract version, kiểm tra đã chạy và blocker còn lại; không ghi “tích hợp thật” nếu chỉ dùng fake adapter.
