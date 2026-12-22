# Giao Task Đợt 1 — Kiểm Thử 12 UC Đã Hoàn Thành & Chuẩn Bị Khung PA5

**Người giao:** Nguyễn Hữu Quyền (Test Lead)  
**Người thực hiện:** Nguyễn Trần Minh Trí (QA — Phụ trách toàn bộ Phần b)  
**Ngày giao:** `01/12/2026` · **Hạn hoàn thành Đợt 1 (Checkpoint):** `05/12/2026`  
**Tài liệu nền tham chiếu:**
- Kế hoạch tổng thể Phần b: [Ke-hoach-Kiem-thu-Phan-b-Tri.md](./Ke-hoach-Kiem-thu-Phan-b-Tri.md)
- Kế hoạch kiểm thử PA5 (Test Plan v2.0): [FitHub-Group13-TestPlan-PA5.docx](../FitHub-Group13-TestPlan-PA5.docx)
- Đặc tả kỹ thuật 7 UC mới của PA5: [Tri-Kiem-thu.md](./Tri-Kiem-thu.md)
- Mẫu Excel chuẩn của môn học:
  - [test-cases template-v1.1.xlsx](../../PA4/test-cases%20template-v1.1.xlsx)
  - [test-report template-v1.1.xlsx](../../PA4/test-report%20template-v1.1.xlsx)

---

## 1. Mục tiêu của Task Đợt 1

Hiện tại **7 UC mới của PA5** (`UC09, UC11, UC12, UC14, UC17, UC18, UC19`) đang được team dev hoàn thiện và ghép FE ↔ BE, trong khi **12 UC nền tảng từ PA4** (`UC01–UC08, UC10, UC13, UC15, UC16`) đã hoàn thành đầy đủ trên mã nguồn.

Để không bị dồn khối lượng vào tuần cuối trước ngày thuyết trình (`19/12/2026`), ở Đợt 1 này Trí thực hiện **4 đầu việc sau**:

1. **Dựng khung file Excel PA5 chuẩn (`PA5-FitHub-Test-Cases.xlsx` & `PA5-FitHub-Test-Report.xlsx`)** và đưa 24 ca cũ (`UC03, UC05, UC08`) vào.
2. **Retest lỗi `BUG-UC05-002`** (vừa được sửa trên backend nhánh `quyen`) và xác nhận bản vá lỗi thiếu trường ở `/api/auth/login`.
3. **Thiết kế mới + chạy thực tế 36 ca cho 9 UC đã hoàn thành của PA4** (`UC01, UC02, UC04, UC06, UC07, UC10, UC13, UC15, UC16` — 4 ca/UC), lưu đầy đủ `Actual Result`, `Status`, `Tester`, `Tested Date` và `evidence/`, đồng thời báo bug ngay nếu phát hiện lỗi mới.
4. **Soạn sẵn khung Test Cases dự thảo (chưa chạy) cho 7 UC PA5**, để sẵn sàng test cuốn chiếu ngay khi dev bàn giao từng UC từ `06/12`.

---

## 2. Hướng dẫn chuẩn bị môi trường & chạy kiểm tra nhanh (Bước 0)

Mọi thao tác chạy tại thư mục `D:\DoAnNMCNPM\Group13-FitHub\src` bằng **PowerShell**.  
*(Lưu ý Windows: nếu PowerShell chặn `npm` do ExecutionPolicy, dùng `npm.cmd` thay cho `npm`.)*

### 2.1. Khởi chạy hệ thống trên database cô lập `fithub_test`
Mở **4 cửa sổ PowerShell** tại `D:\DoAnNMCNPM\Group13-FitHub\src`:

```powershell
# Terminal 1 — Khởi chạy PostgreSQL cục bộ tại 127.0.0.1:55432 (giữ chạy suốt buổi test)
npm.cmd run db:local

# Terminal 2 — Nạp migration + seed và khởi động Backend API (:3000)
# Đảm bảo backend/.env trỏ DATABASE_URL và DIRECT_URL về 127.0.0.1:55432/fithub_test (hoặc dùng DB local tách biệt)
npm.cmd run db:prepare
npm.cmd run dev:api

# Terminal 3 — Khởi chạy Web Admin / PT (http://127.0.0.1:5173)
npm.cmd run dev:web

# Terminal 4 — Khởi chạy Mobile App trên Expo Web (http://localhost:8081)
npm.cmd run dev:mobile   # sau đó nhấn phím w
```

- **Kiểm tra bộ test tự động hiện có trước khi bắt đầu:**
  ```powershell
  # Chạy 137 test tích hợp API + DB trên fithub_test (tự động deploy migration, không đụng DB ngoài)
  npm.cmd run db:test

  # Kiểm tra nhanh health API
  Invoke-RestMethod http://127.0.0.1:3000/api/health
  ```
- **Ghi nhận thông tin build khi chạy:** chạy `git rev-parse HEAD` tại `D:\DoAnNMCNPM\Group13-FitHub` để ghi đúng commit SHA vào `Remark` và đặt tên thư mục `evidence/<commit-sha>/`.

### 2.2. Tài khoản mẫu dùng chung (Mật khẩu: `FitHubDemo!2026`)

| Vai trò | Email | SĐT | Dùng để test |
|---|---|---|---|
| **ADMIN** | `admin@fithub.vn` | `0900000001` | Đăng nhập Web Admin (`:5173`), quản lý hội viên, gói, thu tiền, thiết bị, check-in quầy |
| **TRAINER (`PT001`)** | `trainer@fithub.vn` | `0900000002` | Đăng nhập Web PT (`:5173`), cập nhật hồ sơ PT (`UC06`), mở/báo bận lịch (`UC07`), hủy lịch (`UC08`) |
| **MEMBER (`HV002`)** | `hoangnam@example.com` | `0902345678` | Hội viên có gói `ACTIVE` & buổi PT mẫu |
| **MEMBER (`HV001`)** | `minhanh@example.com` | `0901234567` | Hội viên chưa có gói (test mua gói/thu tiền, nhật ký tập luyện) |
| **MEMBER (`HV004`)** | `expired@example.com` | `0904567890` | Tài khoản có gói `EXPIRED` |
| **MEMBER (`HV005`)** | `locked@example.com` | `0905678901` | Tài khoản bị khóa `LOCKED` |
| **MEMBER (`HV003`)** | `thuha@example.com` | `0903456789` | Tài khoản `PENDING_VERIFY` (chưa đặt mật khẩu) |

*(Với các ca làm thay đổi dữ liệu hoặc khóa tài khoản như test khóa 15p của `UC02`, test soft-delete của `UC04`, hoặc test rate-limit/đăng ký mới `UC01`, tạo tài khoản/fixture riêng mang tiền tố `qa-pa5-<uc>-...` thay vì làm hỏng 7 tài khoản seed trên.)*

---

## 3. Hướng dẫn chi tiết 4 việc cần làm

### Việc 1 — Tạo 2 file Excel PA5 theo đúng mẫu môn học

1. **Tạo `PA5-FitHub-Test-Cases.xlsx`** bằng cách copy từ [test-cases template-v1.1.xlsx](../../PA4/test-cases%20template-v1.1.xlsx), xóa các dòng ví dụ mẫu cũ (`hailua.com.vn`), rồi điền:
   - **Sheet `Features`:** Dòng 1 ghi `Project: FitHub (NMCNPM-CQ2024-4)`, Dòng 2 ghi `Team: 13`, bảng từ dòng 5 điền đủ **19 dòng (`UC01` → `UC19`)**.
   - **Sheet `Test cases`:** Chia rõ từng nhóm `Function 01: ...` đến `Function 19: ...`. Copy toàn bộ **24 ca PA4** (`UC03` 7 ca, `UC05` 8 ca, `UC08` 9 ca) từ `Nộp bài/PA4-Group13/Kiem_thu/ket-qua/6305e35/*.xlsx` vào đúng vị trí từng UC.
   - Quy ước giá trị cột `Status` trong PA5: chỉ dùng **`Passed`** hoặc **`Failed`** cho các ca đã chạy (bản nộp cuối `22/12` bắt buộc 0 dòng trống và 0 `Not Run`). Riêng ở **checkpoint Đợt 1 (`05/12`)**, 7 UC PA5 chưa có API thật thì tạm để `Not Run`.
2. **Tạo `PA5-FitHub-Test-Report.xlsx`** bằng cách copy từ [test-report template-v1.1.xlsx](../../PA4/test-report%20template-v1.1.xlsx):
   - **Sheet `Test summary report`:** Thiết kế bảng thống kê tổng hợp **19 dòng (`UC01` → `UC19`)** tự động dùng hàm `COUNTIFS` hoặc liên kết tổng số ca, `Passed`, `Failed` (hiện rõ 4 con số: **Số UC đã test / Tổng số ca / Số ca Passed / Số ca Failed**).
   - **Sheet `Bug report`:** Đưa dòng `BUG-UC05-002` từ PA4 sang để cập nhật trạng thái sau khi retest ở Việc 2.

---

### Việc 2 — Retest `BUG-UC05-002` (Đã sửa!) & Xác nhận lỗi thiếu trường `/api/auth/login`

#### Nội dung đã sửa trên source backend
- **`AllExceptionsFilter`** ([http-exception.filter.ts](../../Group13-FitHub/src/backend/src/common/filters/http-exception.filter.ts)): ánh xạ mặc định các `HttpException` không tự gán `.code` (bao gồm `ValidationPipe`, `ParseUUIDPipe`, JSON lỗi cú pháp) về mã chuẩn (`400 -> VALIDATION_ERROR`, `401 -> UNAUTHORIZED`, `403 -> FORBIDDEN`, `404 -> NOT_FOUND`, `409 -> CONFLICT`, `429 -> TOO_MANY_REQUESTS`), đồng thời tách `fieldErrors` theo từng trường sai.
- **`AuthController` & `RegistrationController`** ([dto-validation.pipe.ts](../../Group13-FitHub/src/backend/src/common/pipes/dto-validation.pipe.ts), [auth.controller.ts](../../Group13-FitHub/src/backend/src/modules/auth/auth.controller.ts), [registration.controller.ts](../../Group13-FitHub/src/backend/src/modules/auth/registration.controller.ts)): gắn `ValidationPipe({ expectedType: ... })` để chế độ dev (`tsx` / `npm run dev:api`) validate `LoginDto`, `RegisterDto`, `ResendOtpDto`, `VerifyEmailDto` giống hệt bản build `tsc` (`node dist/src/main.js`).

#### Các bước Trí cần retest & ghi bằng chứng
1. Tạo 1 khoản thanh toán `PENDING` bất kỳ (hoặc dùng bước đăng ký gói ở `TC-UC05-001`), đăng nhập Admin lấy token.
2. Gửi request tái hiện đúng lỗi cũ của `BUG-UC05-002`:
   ```powershell
   # Thay <PAYMENT_ID> và <ADMIN_TOKEN> bằng giá trị test
   curl.exe -i -X POST "http://127.0.0.1:3000/api/payments/<PAYMENT_ID>/confirm" `
     -H "Authorization: Bearer <ADMIN_TOKEN>" `
     -H "Content-Type: application/json" `
     -d "{\"method\":\"CASH\"}"
   ```
3. **Kiểm tra kết quả mong đợi:**
   - HTTP Status: **`400`**
   - Body có **`"code": "VALIDATION_ERROR"`** (không còn `"INTERNAL_ERROR"`), **`fieldErrors.idempotencyKey`** và **`fieldErrors.amount`** rõ ràng.
   - Kiểm tra DB `Payment` vẫn `PENDING`, không sinh `Invoice`.
4. **Kiểm tra thêm 2 case `/api/auth/login` từng ghi ở mục Quan sát ngoài PA4** (khi chạy bằng `npm.cmd run dev:api` — `tsx`):
   - Gửi `{"identifier":"admin@fithub.vn","password":"FitHubDemo!2026"}` (thiếu `platform/deviceId/requestId`) → phải trả **`400 VALIDATION_ERROR`** (không còn `500`).
   - Gửi `deviceId: "not-a-uuid"` → phải trả **`400 VALIDATION_ERROR`** (không còn `200`).
5. Lưu JSON phản hồi (che token!) vào `evidence/<commit-sha>/UC05/retest-BUG-UC05-002.json` và chuyển `Status` của **`BUG-UC05-002`** trong `Bug report` sang **`Closed`** (ghi rõ commit/ngày retest ở cột `Comment`).
6. Chạy lại nhanh **24 ca của `UC03, UC05, UC08`** trên build hiện tại (có thể tái sử dụng script Playwright/API PA4 của Trí) để điền `Actual Result` và `Tested Date` mới của đợt PA5.

---

### Việc 3 — Thiết kế mới & Chạy thực tế 9 UC đã hoàn thành của PA4 (36 ca)

Dưới đây là hướng dẫn **điểm chạm UI + API + quy tắc cần kiểm tra** cho từng UC trong 9 UC cần bổ sung (mỗi UC viết tối thiểu **4 ca**, gắn mã `TC-UCxx-001` → `004`).

#### 1) `UC01` — Đăng ký tài khoản & Xác thực OTP (`Mobile :8081` + API `/api/auth/*`)
- **Điểm chạm:** Màn hình Đăng nhập → chuyển sang **Đăng ký tài khoản**; API `POST /api/auth/register`, `POST /api/auth/resend-email-otp`, `POST /api/auth/verify-email`.
- **Mẹo kiểm thử OTP ở môi trường local:** Mặc định `RESEND_API_KEY` trong `.env` để trống để không gửi email thật ra ngoài. Có 2 cách lấy OTP để test UI/API: (a) xem unit/integration test mẫu trong `backend/test/auth-registration.test.ts` (stub `OtpMailer.send`), hoặc (b) nếu test API/UI với Resend sandbox, điền `RESEND_API_KEY` test cục bộ (tuyệt đối không chụp key vào evidence). Nếu môi trường Đợt 1 chưa gắn Resend key thì test UI/API nhánh lỗi + validation trước, và kiểm tra luồng verify end-to-end qua `auth-registration.test.ts` (ghi rõ trong `Remark` nếu dùng `OtpMailer` test stub).
- **4 ca cần làm:**
  - `TC-UC01-001`: Đăng ký email + mật khẩu hợp lệ → tạo user `PENDING_VERIFY` → nhập đúng OTP 6 số còn hạn → chuyển `ACTIVE` và đăng nhập được.
  - `TC-UC01-002`: Đăng ký bằng email đã tồn tại (`hoangnam@example.com`) hoặc mật khẩu không khớp `confirmPassword` / sai định dạng → bị chặn (`409 EMAIL_ALREADY_REGISTERED` / `400 VALIDATION_ERROR` / `PASSWORD_MISMATCH`), không tạo user trùng.
  - `TC-UC01-003`: Nhập OTP sai 5 lần liên tiếp hoặc OTP hết hạn 5 phút → khóa OTP 15 phút (`429 OTP_LOCKED`) / từ chối xác thực, tài khoản vẫn `PENDING_VERIFY`.
  - `TC-UC01-004`: Bấm gửi lại OTP khi chưa qua 60 giây → bị chặn cooldown (`429 OTP_RESEND_TOO_SOON` kèm `retryAt`); sau 60 giây gửi lại thành công và mã cũ mất hiệu lực.

#### 2) `UC02` — Đăng nhập đa vai trò, Khóa tạm 15p & Single Active Session (`Web :5173` + `Mobile :8081`)
- **Điểm chạm:** Form đăng nhập Web Admin/PT (`http://127.0.0.1:5173/login`), form đăng nhập Mobile (`00_LOGIN`); API `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- **4 ca cần làm:**
  - `TC-UC02-001`: Đăng nhập đúng tài khoản cho cả 3 vai trò: `ADMIN` (`admin@fithub.vn`) vào `/`, `TRAINER` (`trainer@fithub.vn`) vào `/trainers/me`, `MEMBER` (`hoangnam@example.com`) vào `01_HOME` trên Mobile.
  - `TC-UC02-002`: Đăng nhập bằng tài khoản `LOCKED` (`locked@example.com`), `PENDING_VERIFY` (`thuha@example.com`) hoặc sai mật khẩu → trả `403`/`401` đúng mã (`ACCOUNT_LOCKED`, `ACCOUNT_PENDING_VERIFY`, `INVALID_CREDENTIALS`), không cấp token.
  - `TC-UC02-003`: Dùng 1 user `MEMBER` fixture riêng (`qa-pa5-uc02-...`), nhập sai mật khẩu 5 lần → lần thứ 6 dù nhập **đúng mật khẩu** vẫn bị chặn `403 LOGIN_TEMPORARILY_LOCKED` trong 15 phút.
  - `TC-UC02-004`: Đăng nhập cùng tài khoản `MEMBER` trên 2 thiết bị (`deviceId` khác nhau) → phiên cũ gọi `GET /api/auth/me` bị `401` (Single Active Session); đồng thời xác minh token `MEMBER` gọi endpoint Admin (`GET /api/members`) trả `403`.

#### 3) `UC04` — Quản lý hồ sơ hội viên (`Web Admin :5173/members`)
- **Điểm chạm:** Web Admin → menu **Hội viên** (`/members`, `/members/new`, `/members/:id`); API `GET/POST /api/members`, `PATCH /api/members/:id`, `POST /api/members/:id/deactivate`.
- **4 ca cần làm:**
  - `TC-UC04-001`: Admin tạo mới hội viên hợp lệ → server cấp mã `HV...`, tìm kiếm theo tên/SĐT hiển thị đúng trên danh sách và DB (`MemberProfile` + `User`).
  - `TC-UC04-002`: Nhập thiếu họ tên / SĐT sai định dạng / trùng email của tài khoản Admin hoặc hội viên khác → trả `400 VALIDATION_ERROR` (kèm `fieldErrors`) hoặc `409 MEMBER_EXISTS` / `CONTACT_ROLE_CONFLICT`, giao diện báo lỗi đúng trường.
  - `TC-UC04-003`: **Khóa lạc quan `version`:** mở/lấy cùng hồ sơ hội viên ở `version = v`; gửi `PATCH /api/members/:id` lần 1 thành công (lên `v+1`); gửi lần 2 với `version = v` cũ → trả `409 VERSION_CONFLICT`, không ghi đè dữ liệu lần 1.
  - `TC-UC04-004`: Admin thực hiện **Ngừng sử dụng** (`POST /api/members/:id/deactivate` kèm `version` và `reason`) trên fixture riêng → hồ sơ giữ nguyên trong DB với trạng thái `DEACTIVATED`, ghi `AuditLog`, thu hồi toàn bộ session của user đó (không xóa cứng).

#### 4) `UC06` — Quản lý hồ sơ chuyên môn PT (`Web PT :5173/trainers/me` & `Web Admin :5173/trainers`)
- **Điểm chạm:** Đăng nhập `trainer@fithub.vn` vào **Hồ sơ chuyên môn** (`/trainers/me`), hoặc Admin vào **Huấn luyện viên** (`/trainers`); API `GET /api/trainers/me`, `PUT /api/trainers/:target/profile`, `POST/PATCH/DELETE /api/trainers/:target/certifications`.
- **4 ca cần làm:**
  - `TC-UC06-001`: PT đăng nhập tự cập nhật `bio`, `specialties`, `experienceYears` và thêm 1 chứng chỉ hợp lệ → reload trang vẫn giữ dữ liệu mới, `version` tăng và Mobile danh sách PT hiển thị khớp.
  - `TC-UC06-002`: Nhập `bio` rỗng / `experienceYears` âm / ngày cấp chứng chỉ (`issuedAt`) ở tương lai → trả `400 INVALID_TRAINER_PROFILE` / `FUTURE_ISSUE_DATE`, `version` không đổi.
  - `TC-UC06-003`: Tạo thêm PT B hoặc dùng tài khoản `MEMBER` gọi `PUT /api/trainers/<PT_B_ID>/profile` → bị chặn `403` (`NOT_PROFILE_OWNER` / `FORBIDDEN`), dữ liệu PT B nguyên vẹn.
  - `TC-UC06-004`: PT đổi trạng thái làm việc (`workStatus`) sang `ON_LEAVE` → kiểm tra `GET /api/trainers/:id/available-slots` trả mảng rỗng `[]`, tài khoản vẫn đăng nhập bình thường; đổi lại `ACTIVE` thì các ca `OPEN` tương lai hiển thị trở lại.

#### 5) `UC07` — Quản lý lịch làm việc của PT (`Web PT/Admin :5173/trainers/schedule`)
- **Điểm chạm:** Sidebar **Lịch làm việc PT** (`/trainers/schedule`); API `POST /api/trainers/me/availability`, `GET /api/trainers/me/slots`, `PATCH /api/trainers/me/slots/:slotId/availability`, `DELETE /api/trainers/me/slots/:slotId`.
- **4 ca cần làm:**
  - `TC-UC07-001`: PT tạo khung làm việc tương lai (ví dụ `08:00` → `10:30`) → hệ thống tự chia chuẩn `60 phút + 15 phút đệm` thành 2 ca (`08:00–09:00` và `09:15–10:15`, không tạo ca lẻ cuối) ở trạng thái `OPEN`.
  - `TC-UC07-002`: Tạo khung giờ chồng lấn với ca đã có (hoặc khung ngắn hơn 60p như `08:00–08:45`, hoặc ngày quá khứ) → trả `409 SLOT_OVERLAP` / `400`, không sinh slot lỗi.
  - `TC-UC07-003`: PT chuyển 1 ca `OPEN` cách hiện tại **≥ 24 giờ** sang `UNAVAILABLE` kèm lý do (báo bận) → ca biến mất khỏi `GET /api/trainers/:id/available-slots` của hội viên.
  - `TC-UC07-004`: PT cố báo bận hoặc xóa ca `OPEN` chỉ còn **< 24 giờ** (bị chặn `400 NOTICE_TOO_LATE`), và ca đã có hội viên đặt (`BOOKED`) bị chặn `409 SLOT_ALREADY_BOOKED`.

#### 6) `UC10` — Quản lý thiết bị phòng tập (`Web Admin :5173/equipments`)
- **Điểm chạm:** Sidebar **Thiết bị** (`/equipments`, `/equipments/:id`); API `GET/POST /api/equipments`, `PATCH /api/equipments/:id`, `POST /api/equipments/:id/incidents`, `POST /api/equipments/:id/resolve-maintenance`, `POST /api/equipments/:id/retire`.
- **4 ca cần làm:**
  - `TC-UC10-001`: Admin thêm thiết bị mới (ví dụ nhóm `CARDIO`) → tự sinh mã bất biến `EQ-CARDIO-...` và mã QR tĩnh `FITHUB://EQUIPMENT/EQ-...`, tìm kiếm/lọc trên bảng hiển thị đúng.
  - `TC-UC10-002`: Sửa thiết bị thiếu trường bắt buộc (`name` rỗng / `warrantyUntil < purchasedAt` → `400 VALIDATION_ERROR`) hoặc cố gửi payload sửa trường `code` → bị từ chối `400 IMMUTABLE_FIELD`, mã bất biến giữ nguyên.
  - `TC-UC10-003`: Chuyển thiết bị `AVAILABLE` sang bảo trì (`OUT_OF_ORDER`) bằng luồng ghi nhận sự cố Admin → hoàn tất bảo trì (`resolve-maintenance` kèm `resolutionNote`) → thiết bị về `AVAILABLE` và lưu lịch sử trong `EquipmentHistory`.
  - `TC-UC10-004`: Ngưng sử dụng thiết bị (`retire` kèm lý do) → chuyển `RETIRED`, sau đó thử sửa hoặc báo hỏng trên thiết bị đã `RETIRED` đều bị chặn `409`/`400 EQUIPMENT_RETIRED`; xác minh `MEMBER`/`TRAINER` gọi endpoint tạo/sửa thiết bị bị `403`.

#### 7) `UC13` — Ghi nhật ký tập luyện (`Mobile :8081` — Nhật ký tập luyện)
- **Điểm chạm:** Mobile (đăng nhập `hoangnam@example.com` hoặc `minhanh@example.com`) → mục **Nhật ký tập luyện** (`WorkoutLogPanel`); API `GET /api/workouts/my`, `GET /api/workouts/my/records`, `POST /api/workouts`, `PUT /api/workouts/:id`, `DELETE /api/workouts/:id`.
- **4 ca cần làm:**
  - `TC-UC13-001`: Tạo buổi tập mới với bài tập hợp lệ, gồm 1 hiệp `W` (60kg × 10) và 1 hiệp `R` (80kg × 10) → tổng volume = `1400`, bản ghi đầu tiên là baseline (`Epley 1RM = 80 × (1 + 10/30) = 106.67 kg`), lưu và reload vẫn giữ nguyên.
  - `TC-UC13-002`: Tạo buổi tập tiếp theo có hiệp `R` (90kg × 10 → `120 kg`) → `GET /api/workouts/my/records` cập nhật PR mới; tạo hiệp `W` / `D` / `F` nặng hơn hoặc `weightKg = 0` → không tính làm PR theo quy tắc.
  - `TC-UC13-003`: Gửi buổi tập rỗng (0 bài tập / 0 hiệp → `400 EMPTY_WORKOUT_SESSION`) hoặc nhập `reps = 0` / `weightKg = -5` / ngày tập ở tương lai → trả `400 VALIDATION_ERROR` kèm `fieldErrors`, DB không lưu rác.
  - `TC-UC13-004`: Sửa/xóa buổi tập vừa ghi → `PersonalRecord` và volume tự tính lại đúng; kiểm tra đồng hồ nghỉ (Rest Timer) chạy trên Mobile và hội viên khác gọi `GET /api/workouts/:id` bị `403 FORBIDDEN`.

#### 8) `UC15` — Thanh toán gói tập (`Web Admin :5173/history` & `Mobile :8081`)
- **Điểm chạm:** Mobile **Gói tập của tôi** / Web Admin **Giao dịch** (`/history`, `/payments/:id`); API `POST /api/payments/:id/confirm`, `POST /api/payments/:id/vnpay-url`, `POST /api/payments/:id/vnpay-simulate`, `GET /api/webhooks/vnpay`, `GET /api/payments/:id/invoice`, `POST /api/payments/:id/reconcile`.
- **4 ca cần làm:**
  - `TC-UC15-001`: Hội viên tạo đơn `PENDING` → Admin xác nhận thu bằng `BANK_TRANSFER` kèm mã tham chiếu (`reference`) → đơn chuyển `CONFIRMED`, gói chuyển `ACTIVE`, phát sinh đúng 1 hóa đơn `SIMULATED` (`INV-...`) tra cứu được ở `/api/payments/:id/invoice`.
  - `TC-UC15-002`: Luồng thanh toán VNPay mô phỏng thành công (`POST /api/payments/:id/vnpay-url` → `POST /api/payments/:id/vnpay-simulate` với `result: "SUCCESS"`) → đơn `CONFIRMED` với `method: "VNPAY"`, `confirmedBy: null`, gói `ACTIVE` và có hóa đơn `ISSUED`.
  - `TC-UC15-003`: Bảo mật VNPay: gửi `vnpay-simulate` với `result: "BAD_SIGNATURE"` hoặc callback `/api/webhooks/vnpay` bị sửa `vnp_SecureHash` / sai `vnp_Amount` → trả `400 INVALID_SIGNATURE` / `AMOUNT_MISMATCH`, đơn giữ nguyên `PENDING`, gói không kích hoạt.
  - `TC-UC15-004`: Chống thu tiền 2 lần / xung đột VNPay: khi phiên VNPay đang còn hạn thử bấm thu tại quầy trả `409 ONLINE_PAYMENT_IN_PROGRESS`; đơn đã `CONFIRMED` gọi confirm lại với `idempotencyKey` cũ trả kết quả gốc, khác key trả `409 PAYMENT_ALREADY_PROCESSED`.

#### 9) `UC16` — Thông báo nhắc lịch PT, nhắc hạn gói & In-App Inbox (`Mobile :8081`)
- **Điểm chạm:** Mobile mục **Thông báo** (`NotificationInboxPanel`); API `GET /api/notifications/my`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`, `POST /api/notifications/dispatch-due`, `POST /api/notifications/devices`.
- **4 ca cần làm:**
  - `TC-UC16-001`: Hội viên mở Inbox xem danh sách thông báo xếp mới nhất trước và chỉ số `unreadCount` → bấm đọc 1 thông báo (`PATCH /:id/read`) → trạng thái chuyển đã đọc và `unreadCount` giảm 1 (giữ sau reload); thử "Đọc tất cả" (`read-all`) → `unreadCount = 0`.
  - `TC-UC16-002`: Tạo lịch PT `CONFIRMED` cách mốc chạy `24h` và `2h` (hoặc gọi `POST /api/notifications/dispatch-due` bằng Admin với đồng hồ test) → sinh đúng thông báo nhắc lịch PT trong Inbox cho đúng hội viên/PT.
  - `TC-UC16-003`: Tạo gói `ACTIVE` sắp hết hạn còn `7 ngày` / `3 ngày` và gọi `dispatch-due` **2 lần liên tiếp** → lần 1 sinh đúng 1 thông báo nhắc hạn, lần 2 **không tạo thông báo trùng lặp**.
  - `TC-UC16-004`: Hội viên A cố gọi `PATCH /api/notifications/<ID_CUA_HOI_VIEN_B>/read` → bị từ chối `403 FORBIDDEN` (hoặc `404`), trạng thái chưa đọc của hội viên B không đổi; kiểm tra validate `POST /api/notifications/devices` với `platform` không hợp lệ trả `400 VALIDATION_ERROR`.

---

### Việc 4 — Soạn trước khung Test Cases cho 7 UC mới của PA5 (Chưa chạy)

Trong thời gian chờ team dev bàn giao các UC mới (`06–14/12`), Trí mở [Tri-Kiem-thu.md](./Tri-Kiem-thu.md) (mục 4.1 → 4.7) và viết sẵn **tên ca, `Test step` và `Expected Result`** vào `PA5-FitHub-Test-Cases.xlsx` cho:
- `UC09` (6 ca) · `UC11` (6 ca) · `UC12` (5 ca) · `UC14` (5–6 ca) · `UC17` (5 ca) · `UC18` (5 ca) · `UC19` (5 ca).
- Gắn nhãn ghi chú nếu trường nào đang phụ thuộc quyết định `D01–D08` (ví dụ `D04` BMI/TDEE ở UC14) để đến `06–09/12` cả nhóm họp chốt 1 lần rồi chạy ngay.

---

## 4. Quy chuẩn lưu Evidence & Gửi báo cáo Đợt 1

### 4.1. Cấu trúc lưu minh chứng Đợt 1
```text
PA5/Kiem_thu/ (hoặc thư mục làm việc QA của Trí)
├─ PA5-FitHub-Test-Cases.xlsx
├─ PA5-FitHub-Test-Report.xlsx
└─ evidence/
   └─ <commit-sha-hien-tai>/
      ├─ smoke/                  # Ảnh/JSON: health 200, login 3 role (Admin/PT/Member)
      ├─ UC01/TC-UC01-001/       # Mỗi ca tối thiểu: 01-ui.png (nếu có UI) + api-db.json
      ├─ ...
      ├─ UC05/retest-BUG-UC05-002.json
      └─ UC16/TC-UC16-004/
```
- **Lưu ý bảo mật:** Luôn xóa/che `accessToken`, `password`, `SESSION_SECRET`, `RESEND_API_KEY` (thay bằng `"***"`) trước khi lưu JSON hoặc chụp ảnh màn hình.

### 4.2. Đầu ra Trí gửi lại khi xong Task Đợt 1 (trước hết ngày `05/12/2026`)
1. File `PA5-FitHub-Test-Cases.xlsx`:
   - Sheet `Features`: đủ 19 dòng `UC01` → `UC19`.
   - Sheet `Test cases`: **60 ca của 12 UC PA4 (`UC01–08, 10, 13, 15, 16`) đã chạy thật 100%** (đầy đủ `Actual Result`, `Status = Passed/Failed`, `Tester`, `Tested Date`, `Remark` gắn commit SHA & link evidence); **~35–38 ca của 7 UC PA5** đã viết sẵn `Test step` & `Expected Result` (tạm để `Not Run`).
2. File `PA5-FitHub-Test-Report.xlsx`:
   - `BUG-UC05-002` đã được retest và cập nhật trạng thái `Closed`.
   - Mọi lỗi mới phát hiện ở 12 UC PA4 (nếu có) đã được mở phiếu `BUG-PA5-UCxx-001` trong `Bug report` để dev xử lý sớm.
3. Thư mục `evidence/<commit-sha>/` đầy đủ cho 12 UC đã chạy.

> **Nhắc trước cho Đợt cuối (`15–17/12/2026`):** Khi team dev hợp nhất xong cả 7 UC PA5 và đóng băng 1 commit SHA cuối cùng cho thuyết trình `19/12`, Trí sẽ chạy thêm 1 lượt **regression nhanh** cho 12 UC PA4 trên đúng commit đóng băng đó để toàn bộ báo cáo cuối cùng của **19/19 UC** nằm thống nhất trên 1 build duy nhất.
