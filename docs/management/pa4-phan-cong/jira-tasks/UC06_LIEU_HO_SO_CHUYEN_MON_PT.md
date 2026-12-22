# Phân công cho Võ Nhật Liệu (`24120366`): UC06 — Quản lý hồ sơ chuyên môn PT (`SAD 4.5` & `UCSpec 3.3.2`)

Bạn phụ trách mọi việc liên quan tới **hồ sơ chuyên môn của Huấn luyện viên cá nhân (`TrainerProfile`)**, **danh sách chứng chỉ hành nghề (`TrainerCertification`)**, **phân quyền chỉ chính PT sở hữu hồ sơ mới được chỉnh sửa (`UCSpec 6.3.1`)**, **khóa lạc quan (`version`)** và **tra cứu danh sách PT đang `ACTIVE` để Hội viên đặt lịch**.

- **Tài khoản thử:**
  - **Web PT / Admin (`http://localhost:5173`):** `trainer@fithub.vn` (vai trò `TRAINER` — dùng để tự cập nhật hồ sơ chuyên môn của mình) và `admin@fithub.vn` (vai trò `ADMIN` — xem danh sách & chi tiết PT).
  - **Mobile App (Expo):** `hoangnam@example.com` (`HV002` — hội viên xem danh sách & hồ sơ chuyên môn PT trước khi đặt lịch).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Tạo trang quản lý Huấn luyện viên `src/web-client/src/pages/Trainers.tsx` trên Web và mở quyền đăng nhập Web cho vai trò `TRAINER` trong `src/web-client/src/App.tsx` (dòng 63 & 264).

---

## 1. Nghiệp vụ

**a. Hồ sơ chuyên môn PT (`TrainerProfile` — `SAD 4.5` & `UCSpec 3.3.2`).**
Mỗi tài khoản có vai trò `TRAINER` gắn với 01 hồ sơ chuyên môn `TrainerProfile` gồm:
- **Tiểu sử chuyên môn (`bio`):** bắt buộc nhập, tối đa `1000 ký tự` (`BR01`).
- **Danh sách chuyên môn (`specialties`):** bắt buộc có ít nhất 01 chuyên môn (ví dụ: `Tăng cơ - Giảm mỡ`, `Phục hồi chấn thương`, `Powerlifting`, `Pilates / Core`...) (`BR01`).
- **Số năm kinh nghiệm (`experienceYears`):** số nguyên không âm (`experienceYears >= 0`) (`BR02`).
- **Ảnh đại diện (`avatarUrl`):** đường dẫn ảnh chân dung thể thao của PT.
- **Danh sách chứng chỉ hành nghề (`certifications`):** mỗi chứng chỉ gồm Tên chứng chỉ (`name`), Tổ chức cấp (`issuer`), Ngày cấp (`issuedAt` — **không được vượt quá ngày hiện tại** `issuedAt <= today`, `BR02`) và Mã/Link minh chứng (`credentialUrl`).

**b. Quyền chỉnh sửa hồ sơ chuyên môn (`UCSpec 6.3.1` & `SR01`).**

```text
PT đăng nhập (trainer@fithub.vn) ──► Xem hồ sơ chuyên môn của chính mình
                                 ──► Cập nhật bio, specialties, experienceYears, thêm/xóa chứng chỉ (kèm version)
                                 ──► Kiểm tra hợp lệ (BR01, BR02) + Tăng version + Ghi AuditLog

Admin / Hội viên đăng nhập       ──► Xem danh sách PT đang ACTIVE + Xem chi tiết hồ sơ & chứng chỉ của từng PT
                                 ──► (Không được sửa hộ hồ sơ chuyên môn của PT khác — trả lỗi 403 FORBIDDEN)
```

1. **Chỉ chính PT sở hữu hồ sơ mới được chỉnh sửa (`UCSpec 6.3.1`):**
   - Hệ thống kiểm tra `req.user.id === trainerProfile.userId`.
   - Nếu PT này cố sửa hồ sơ của PT khác, hoặc tài khoản không phải chủ sở hữu gọi API cập nhật chuyên môn ➔ từ chối với mã lỗi `403 NOT_PROFILE_OWNER`.
2. **Khóa lạc quan (`version` — Optimistic Locking):**
   - Mỗi lần lưu hồ sơ phải gửi kèm `version` hiện tại. Nếu `version` dưới DB đã thay đổi (do mở 2 tab cùng sửa) ➔ trả lỗi `409 VERSION_CONFLICT` yêu cầu tải lại dữ liệu mới.

**c. Hiển thị danh sách PT phục vụ đặt lịch (`BR03`).**
- Khi Hội viên hoặc hệ thống đặt lịch (`UC08`) gọi danh sách PT (`GET /api/trainers`), **chỉ trả về các PT có tài khoản đang ở trạng thái `ACTIVE`** và đã hoàn thiện hồ sơ chuyên môn (`bio` và `specialties` hợp lệ).
- Nếu tài khoản PT bị khóa (`LOCKED`) hoặc ngưng hoạt động (`DEACTIVATED`), tự động ẩn PT đó khỏi danh sách nhận lịch hẹn mới (`BR03`).

---

## 2. Thẻ chức năng (4 thẻ)

Giao diện Web nằm ở `src/web-client/src/pages/Trainers.tsx`. Giao diện Mobile nằm ở `src/mobile-client/src/PtBookingPanel.tsx` (hoặc màn chi tiết PT).

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TRN-01** | Danh sách PT đang `ACTIVE` & Bộ lọc theo chuyên môn | Web: `pages/Trainers.tsx` (`TrainerList`)<br>Mobile: Danh sách chọn PT | Chưa có | API `GET /api/trainers`: lọc theo từ khóa tên PT, chuyên môn (`specialty`), chỉ lấy PT có `user.status = ACTIVE` khi Hội viên tra cứu (`BR03`) | `ADMIN` / `TRAINER` / `MEMBER` |
| **TRN-02** | Xem chi tiết hồ sơ chuyên môn & Chứng chỉ của PT | Web: `pages/Trainers.tsx` (`TrainerDetail`)<br>Mobile: Modal chi tiết PT | Chưa có | API `GET /api/trainers/:id` và `GET /api/trainers/me`: trả về thông tin PT, `bio`, `specialties`, `experienceYears`, danh sách `certifications` và `version` | `ADMIN` / `TRAINER` / `MEMBER` |
| **TRN-03** | PT cập nhật hồ sơ chuyên môn cá nhân (`updateProfile`) | Web: `pages/Trainers.tsx` (`TrainerProfileForm` khi đăng nhập `trainer@fithub.vn`) | Chưa có | API `PUT /api/trainers/me/profile`: kiểm tra chính chủ (`user.id === trainer.userId`), kiểm tra `bio` & `specialties` bắt buộc (`BR01`), `experienceYears >= 0` (`BR02`), khóa lạc quan `version`, ghi `AuditLog` | `TRAINER` (chính chủ) |
| **TRN-04** | Quản lý danh sách chứng chỉ hành nghề (`TrainerCertification`) | Web: `pages/Trainers.tsx` (Thêm / Xóa chứng chỉ trong hồ sơ PT) | Chưa có | API `POST /api/trainers/me/certifications` và `DELETE /api/trainers/me/certifications/:certId`: kiểm tra ngày cấp `issuedAt <= today` (`BR02`), ghi `AuditLog` | `TRAINER` (chính chủ) |

---

## 3. Quy định phải làm đúng

**Hồ sơ chuyên môn và Chứng chỉ**
- **Bắt buộc có `bio` và `specialties` (`BR01`):**
  - `bio` sau khi `.trim()` không được rỗng và tối đa `1000 ký tự`.
  - `specialties` phải là mảng có ít nhất `1` phần tử không rỗng (tối đa `10` chuyên môn).
  - Vi phạm trả lỗi `400 INVALID_TRAINER_PROFILE` kèm `fieldErrors`.
- **Kiểm tra số năm kinh nghiệm và ngày cấp chứng chỉ (`BR02`):**
  - `experienceYears` phải là số nguyên `>= 0` và `<= 50`.
  - `issuedAt` của chứng chỉ không được lớn hơn ngày hiện tại (`issuedAt > today` ➔ trả lỗi `400 FUTURE_ISSUE_DATE` với thông báo `"Ngày cấp chứng chỉ không được vượt quá ngày hiện tại."`).
- **Quyền sở hữu hồ sơ (`UCSpec 6.3.1` & `SR01`):**
  - Chỉ chính PT sở hữu hồ sơ (`role === "TRAINER"` và `userId` khớp) mới được sửa hồ sơ chuyên môn và chứng chỉ của mình. Admin hoặc PT khác gọi sửa sẽ nhận `403 FORBIDDEN`.
- **Khóa lạc quan (`version`):**
  - Dùng `updateMany({ where: { id, version: input.version }, data: { ..., version: { increment: 1 } } })`. Nếu `count !== 1` ➔ trả lỗi `409 VERSION_CONFLICT`.
- **Ẩn PT không còn hoạt động khi đặt lịch (`BR03`):**
  - Khi `MEMBER` gọi `GET /api/trainers`, luôn lọc `user: { status: "ACTIVE" }`.

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Mở đăng nhập Web cho vai trò `TRAINER` (`web-client/src/App.tsx`, dòng 63 và 264):**
  - Hiện tại `App.tsx` đang chặn `if (result.user.role !== "ADMIN")`. Bạn cần sửa thành `if (!["ADMIN", "TRAINER"].includes(result.user.role))` ở cả hàm `submit` (dòng 63) và hàm `check` (dòng 264) để tài khoản `trainer@fithub.vn` đăng nhập được vào Web Portal!
  - Ở thanh điều hướng bên trái (`Sidebar` trong `App.tsx`, dòng 206–227):
    - Nếu `user.role === "ADMIN"`: hiện thêm mục **"Huấn luyện viên (`To="/trainers"`)"**.
    - Nếu `user.role === "TRAINER"`: hiện mục **"Hồ sơ chuyên môn (`To="/trainers/me"`)"** và **"Lịch làm việc PT (`To="/trainers/schedule"`)"** (ẩn các menu thu ngân/quản lý hội viên chỉ dành cho Admin).
- **Trang Huấn luyện viên (`web-client/src/pages/Trainers.tsx` — tạo mới):**
  - Màn danh sách PT (`TrainerList`): hiển thị thẻ/bảng các PT gồm tên, email/SĐT, số năm kinh nghiệm, các tag chuyên môn (`specialties`), số chứng chỉ và trạng thái tài khoản.
  - Màn hồ sơ cá nhân của PT (`TrainerProfileForm`): cho phép PT sửa `bio`, thêm/bớt tag `specialties`, sửa `experienceYears`, và bảng thêm/xóa chứng chỉ hành nghề.

---

## 5. Cách làm

1. Làm trên nhánh `lieu` (hoặc `feature/uc06-uc07-trainers`). Trước khi bắt đầu chạy `git checkout main && git pull origin main`.
2. **Database (`backend/prisma/schema.prisma`):**
   - Thêm model `TrainerProfile` (`id`, `userId @unique`, `trainerCode @unique`, `bio`, `specialties String[]`, `experienceYears Int @default(0)`, `avatarUrl String?`, `version Int @default(0)`, `createdAt`, `updatedAt`).
   - Thêm model `TrainerCertification` (`id`, `trainerId`, `name`, `issuer`, `issuedAt @db.Date`, `credentialUrl String?`, `createdAt`).
   - Cập nhật `backend/prisma/seed.ts`: tạo sẵn `TrainerProfile` (`PT001`) kèm 2 chứng chỉ mẫu cho tài khoản `trainer@fithub.vn` và thêm 1 tài khoản PT thứ hai (`trainer2@fithub.vn` — `PT002`) để danh sách PT phong phú khi bấm thử.
3. **Backend (`backend/src/modules/trainers/`):**
   - Tạo `TrainersModule` (`trainers.module.ts`, `trainers.controller.ts`, `trainers.service.ts`) và đăng ký vào `backend/src/app.module.ts`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện Web với cả tài khoản `trainer@fithub.vn` và `admin@fithub.vn`**:

1. Đăng nhập Web (`http://localhost:5173`) bằng tài khoản PT `trainer@fithub.vn` (mật khẩu `FitHubDemo!2026`):
   - Mở màn **Hồ sơ chuyên môn**, sửa tiểu sử `bio`, số năm kinh nghiệm, thêm chuyên môn mới ➔ lưu thành công, `version` tăng lên 1.
   - Thử xóa trắng `bio` hoặc nhập `experienceYears = -1` ➔ hệ thống hiện thông báo lỗi `400` trên màn hình, không cho lưu.
   - Thêm 1 chứng chỉ có ngày cấp ở tương lai (ví dụ năm `2028`) ➔ hệ thống chặn và báo lỗi `"Ngày cấp chứng chỉ không được vượt quá ngày hiện tại"`.
   - Thêm chứng chỉ hợp lệ (`NASM CPT`, ngày cấp `2024-05-10`) ➔ hiển thị ngay trong danh sách chứng chỉ.
2. Đăng nhập bằng `admin@fithub.vn`, vào mục **Huấn luyện viên**:
   - Thấy ngay thông tin chuyên môn và chứng chỉ vừa cập nhật của `trainer@fithub.vn`, nhưng Admin chỉ ở chế độ xem (không sửa hộ hồ sơ chuyên môn của PT theo `UCSpec 6.3.1`).
3. Tải lại trang (F5) vẫn thấy đầy đủ dữ liệu từ PostgreSQL.
4. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

**Bạn không phải chờ ai.** Ngược lại, **Quang (`UC08` - Đặt lịch hẹn PT) đang chờ bạn**:
- Quang cần bảng `TrainerProfile` và API `GET /api/trainers` của bạn để Hội viên chọn PT khi đặt lịch hẹn 1-1.

**Dữ liệu có sẵn và cần bổ sung trong `backend/prisma/seed.ts`:**

| Tài khoản PT | Mã PT | Chuyên môn mẫu (`specialties`) | Kinh nghiệm | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `trainer@fithub.vn` (đã có trong `seed.ts`) | `PT001` | `["Tăng cơ - Giảm mỡ", "Phục hồi chấn thương"]` | `5 năm` | `ACTIVE` |
| `trainer2@fithub.vn` *(thêm vào `seed.ts`)* | `PT002` | `["Strength & Conditioning", "Calisthenics"]` | `3 năm` | `ACTIVE` |

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema & Seed** | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/seed.ts` | Thêm `TrainerProfile`, `TrainerCertification` và seed hồ sơ cho `trainer@fithub.vn` |
| **Shared Contracts** | `src/shared/src/index.ts` | Thêm `TrainerProfileDto`, `UpdateTrainerProfileRequest`, `TrainerCertificationDto`, `CreateCertificationRequest` |
| **Backend** | `src/backend/src/modules/trainers/` *(mới)* | Gồm `trainers.module.ts`, `trainers.controller.ts`, `trainers.service.ts`. Đăng ký vào `app.module.ts` |
| **Web Client** | `src/web-client/src/App.tsx` (dòng 63, 206, 264)<br>`src/web-client/src/pages/Trainers.tsx` *(mới)* | Cho phép `TRAINER` đăng nhập Web; tạo màn danh sách PT, chi tiết PT và form chỉnh sửa hồ sơ chuyên môn |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/trainers/`) | Web (`web-client/src/`) |
| :--- | :--- | :--- | :--- |
| **TRN-01** | `TrainerSummaryDto`, `TrainerListResponse` | `GET /api/trainers` (`listTrainers`) | `pages/Trainers.tsx` (`TrainerList`) |
| **TRN-02** | `TrainerProfileDto` | `GET /api/trainers/:id`, `GET /api/trainers/me` | `pages/Trainers.tsx` (`TrainerDetail`) |
| **TRN-03** | `UpdateTrainerProfileRequest` | `PUT /api/trainers/me/profile` (`updateMyProfile`) | `pages/Trainers.tsx` (`TrainerProfileForm`) |
| **TRN-04** | `CreateCertificationRequest`, `TrainerCertificationDto` | `POST /api/trainers/me/certifications`, `DELETE .../:certId` | `pages/Trainers.tsx` (Bảng Chứng chỉ) |
