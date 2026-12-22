# Phân công cho Võ Nhật Liệu (`24120366`): Hồ sơ chuyên môn PT (`UC06`) & Lịch làm việc của PT (`UC07`)

Bạn phụ trách mọi việc liên quan tới **hồ sơ chuyên môn Huấn luyện viên cá nhân (`TrainerProfile`), chứng chỉ hành nghề, phân quyền chỉ chính PT sở hữu mới được chỉnh sửa (`UC06 - SAD 4.5`)** và **đăng ký khung giờ rảnh, tự động chia ca chuẩn 60 phút kèm 15 phút đệm nghỉ (`WorkingSlot`), báo bận đột xuất trước 24 giờ (`UC07 - SAD 4.5`)**.

- **Tài khoản thử:**
  - **Web PT / Admin (`http://localhost:5173`):** `trainer@fithub.vn` (vai trò `TRAINER` — tự cập nhật hồ sơ chuyên môn & đăng ký lịch làm việc) và `admin@fithub.vn` (vai trò `ADMIN` — xem danh sách PT & lịch làm việc).
  - **Mobile App (Expo):** `hoangnam@example.com` (`HV002` — hội viên xem danh sách & hồ sơ PT đang `ACTIVE`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Tạo trang `src/web-client/src/pages/Trainers.tsx` trên Web, đồng thời mở quyền đăng nhập Web cho vai trò `TRAINER` tại `src/web-client/src/App.tsx` (dòng 63 & 264).

---

## Danh sách 2 Task trên Jira của Võ Nhật Liệu (Mỗi UC là 1 Task)

### Task 1: `UC06` — Quản lý hồ sơ chuyên môn PT
- **Tên task**: `[UC06 - SAD 4.5] Quản lý hồ sơ chuyên môn PT (TrainerProfile, Chứng chỉ hành nghề, Quyền sở hữu PT & Khóa version)`
- **Description**: Hiện thực chức năng quản lý hồ sơ chuyên môn Huấn luyện viên cá nhân theo `SAD Mục 4.5` và `UCSpec 3.3.2 (UC06)`. Quản lý `TrainerProfile` (`bio` và `specialties` là bắt buộc — `BR01`; `experienceYears >= 0` và ngày cấp chứng chỉ `issuedAt <= today` — `BR02`); đảm bảo **chỉ chính PT sở hữu hồ sơ mới có quyền chỉnh sửa** thông tin chuyên môn và chứng chỉ của mình (`UCSpec 6.3.1`), kiểm soát `version` (Optimistic Locking) chống ghi đè đồng thời; khi tìm kiếm danh sách PT để đặt lịch chỉ trả về các PT có tài khoản đang `ACTIVE` (`BR03`).
- **File md đi kèm**: [UC06_LIEU_HO_SO_CHUYEN_MON_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC06_LIEU_HO_SO_CHUYEN_MON_PT.md)
- **Ước lượng**: `5 SP (~10 giờ)`

---

### Task 2: `UC07` — Quản lý lịch làm việc của PT
- **Tên task**: `[UC07 - SAD 4.5] Quản lý lịch làm việc của PT (Tự động chia WorkingSlot 60 phút + 15 phút đệm nghỉ & Báo bận trước 24h)`
- **Description**: Hiện thực chức năng đăng ký và quản lý lịch làm việc của PT theo `SAD Mục 4.5` và `UCSpec 3.3.3 (UC07)`. Hệ thống tự động chia khung giờ rảnh đăng ký của PT thành các ca làm việc chuẩn **60 phút** kèm **15 phút đệm nghỉ (buffer)** bắt buộc giữa 2 ca liên tiếp (`BR01` — ví dụ `08:00–12:00` tự sinh 3 ca `08:00–09:00`, `09:15–10:15`, `10:30–11:30`, bỏ qua phần dư `< 60 phút`); chặn trùng lắp ca (`BR02`); xử lý báo bận đột xuất (`setUnavailableSlot`) yêu cầu thực hiện **trước tối thiểu 24 giờ** và chỉ khóa các ca chưa có lịch hẹn `CONFIRMED` (`BR03, BR04`).
- **File md đi kèm**: [UC07_LIEU_LICH_LAM_VIEC_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC07_LIEU_LICH_LAM_VIEC_PT.md)
- **Ước lượng**: `6 SP (~12 giờ)`

---

## 1. Nghiệp vụ chi tiết (`UC06` & `UC07`)

**a. Hồ sơ chuyên môn PT & Quyền sở hữu (`UC06 — SAD 4.5 & UCSpec 3.3.2`).**

```text
PT đăng nhập (trainer@fithub.vn) ──► Xem & Cập nhật hồ sơ chuyên môn của chính mình (bio, specialties, experienceYears, chứng chỉ)
                                 ──► Kiểm tra hợp lệ (BR01, BR02) + Kiểm tra version + Ghi AuditLog

Admin / Hội viên đăng nhập       ──► Xem danh sách PT đang ACTIVE (BR03) & Chi tiết hồ sơ chuyên môn
                                 ──► Không được sửa hộ hồ sơ chuyên môn của PT khác (403 FORBIDDEN - UCSpec 6.3.1)
```

**b. Tự động chia ca 60 phút + 15 phút đệm nghỉ & Báo bận trước 24h (`UC07 — SAD 4.5 & UCSpec 3.3.3`).**

```text
PT chọn ngày + nhập khung giờ rảnh [startTime, endTime] (ví dụ 08:00 – 12:00)
  ──► Tự động cắt thành các WorkingSlot chuẩn 60 phút + 15 phút đệm nghỉ ở giữa:
        • Ca 1: 08:00 – 09:00 (OPEN)  +  [09:00 – 09:15: 15p đệm nghỉ]
        • Ca 2: 09:15 – 10:15 (OPEN)  +  [10:15 – 10:30: 15p đệm nghỉ]
        • Ca 3: 10:30 – 11:30 (OPEN)  +  [Phần dư 11:30 – 12:00 = 30p < 60p ➔ Tự động bỏ qua]

Báo bận đột xuất trên ca đang OPEN:
  ├── Nếu startTime - now >= 24 giờ ──► Chuyển sang UNAVAILABLE (Khóa ca)
  └── Nếu startTime - now < 24 giờ  ──► Chặn 400 NOTICE_TOO_LATE ("Phải báo bận trước tối thiểu 24 giờ")
```

---

## 2. Thẻ chức năng (8 thẻ)

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TRN-01** | Danh sách PT đang `ACTIVE` & Bộ lọc chuyên môn | Web: `pages/Trainers.tsx`<br>Mobile: Danh sách chọn PT | Chưa có | `GET /api/trainers`: lọc theo tên, chuyên môn; chỉ trả về PT có `user.status = ACTIVE` khi Hội viên tra cứu (`BR03`) | `ADMIN` / `TRAINER` / `MEMBER` |
| **TRN-02** | Chi tiết hồ sơ chuyên môn & Chứng chỉ PT | Web: `pages/Trainers.tsx` | Chưa có | `GET /api/trainers/:id` và `GET /api/trainers/me` | `ADMIN` / `TRAINER` / `MEMBER` |
| **TRN-03** | PT cập nhật hồ sơ chuyên môn cá nhân | Web: `pages/Trainers.tsx` | Chưa có | `PUT /api/trainers/me/profile`: kiểm tra chính chủ (`6.3.1`), `bio` & `specialties` bắt buộc (`BR01`), `experienceYears >= 0` (`BR02`), khóa `version` | `TRAINER` (chính chủ) |
| **TRN-04** | Thêm / Xóa chứng chỉ hành nghề | Web: `pages/Trainers.tsx` | Chưa có | `POST /api/trainers/me/certifications` & `DELETE .../:certId` (kiểm tra `issuedAt <= today` - `BR02`) | `TRAINER` (chính chủ) |
| **SLT-01** | Đăng ký giờ rảnh & Chia ca 60p + 15p đệm | Web: `pages/Trainers.tsx` | Chưa có | `POST /api/trainers/me/availability`: chạy thuật toán chia ca `60p + 15p buffer` (`BR01`), chống trùng lắp (`BR02`) | `TRAINER` |
| **SLT-02** | Xem lưới lịch làm việc tuần của PT | Web: `pages/Trainers.tsx` | Chưa có | `GET /api/trainers/me/slots` và `GET /api/trainers/:id/slots` (`OPEN`, `BOOKED`, `UNAVAILABLE`) | `TRAINER` / `ADMIN` |
| **SLT-03** | Báo bận đột xuất trước 24h & Mở lại ca | Web: `pages/Trainers.tsx` | Chưa có | `PATCH /api/trainers/me/slots/:slotId/availability`: kiểm tra ca chưa `BOOKED` (`BR04`) và còn `>= 24h` (`BR03`) | `TRAINER` |
| **SLT-04** | Tra cứu ca trống `OPEN` để Hội viên đặt lịch | Mobile & Web (`UC08`) | Chưa có | `GET /api/trainers/:id/available-slots?date=YYYY-MM-DD` phục vụ trực tiếp cho `UC08` của Quang | `MEMBER` / `ADMIN` / `TRAINER` |

---

## 3. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện Web với cả tài khoản `trainer@fithub.vn` và `admin@fithub.vn`** (xem chi tiết từng bước bấm thử, quy định bắt buộc và vị trí file code trong [UC06_LIEU_HO_SO_CHUYEN_MON_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC06_LIEU_HO_SO_CHUYEN_MON_PT.md) và [UC07_LIEU_LICH_LAM_VIEC_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC07_LIEU_LICH_LAM_VIEC_PT.md)).
