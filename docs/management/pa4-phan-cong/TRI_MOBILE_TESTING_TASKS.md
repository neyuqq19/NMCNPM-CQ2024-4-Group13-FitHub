# Phân công cho Nguyễn Trần Minh Trí (`24120461`): Nhật ký tập luyện (`UC13`) & Thông báo nhắc lịch / nhắc hạn gói tập (`UC16`)

Bạn phụ trách mọi việc liên quan tới **ghi nhật ký tập luyện cá nhân của hội viên, phân loại hiệp `W/R/D/F`, tính tổng Volume, công thức Epley 1RM, xác lập kỷ lục cá nhân `PersonalRecord`, đồng hồ nghỉ `Rest Timer 60–120s` (`UC13 - SAD 4.9`)** và **bộ lập lịch nhắc hẹn PT trước `24h & 2h`, nhắc hạn gói tập trước `7 ngày & 3 ngày`, hộp thư thông báo In-App độc lập với FCM Push (`UC16 - SAD 4.11`)**.

- **Tài khoản thử:**
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002` — đang `ACTIVE`).
  - **Web Admin / PT (`http://localhost:5173`):** `admin@fithub.vn` (`ADMIN`), `trainer@fithub.vn` (`TRAINER`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Nút chuông `🔔` (dòng 574) và thẻ `"Tiến độ tập luyện"` (dòng 681) trên màn hình `01_HOME` trong `src/mobile-client/App.tsx` đã có sẵn. Việc của bạn là viết đầy đủ API Backend cho `UC13` & `UC16`, tạo màn **Nhật ký tập luyện (`src/WorkoutLogPanel.tsx`)** và **Hộp thư thông báo (`src/NotificationInboxPanel.tsx`)** rồi nối vào `App.tsx`.

---

## Danh sách 2 Task trên Jira của Nguyễn Trần Minh Trí (Mỗi UC là 1 Task)

### Task 1: `UC13` — Ghi nhật ký tập luyện
- **Tên task**: `[UC13 - SAD 4.9] Ghi nhật ký tập luyện (Hiệp W/R/D/F, Tổng Volume, Công thức Epley 1RM, Kỷ lục PR & Rest Timer 60-120s)`
- **Description**: Hiện thực chức năng ghi nhật ký tập luyện cá nhân trên Mobile App và Backend theo `SAD Mục 4.9` và `UCSpec 3.4.4 (UC13)`. Hỗ trợ ghi nhận buổi tập (`WorkoutSession`), bài tập (`WorkoutExercise`) và từng hiệp tập (`WorkoutSet`) theo 4 ký hiệu chuẩn `W` (Warm-up), `R` (Working set), `D` (Drop set), `F` (Failure); tự động tính tổng khối lượng `totalVolume = sum(reps * weightKg)` (`BR01`); áp dụng công thức **Epley 1RM** (`weightKg * (1 + reps / 30)` khi `reps > 1`, giữ nguyên `weightKg` khi `reps == 1`) **chỉ trên hiệp chính `R` có sử dụng tạ ngoài** (`BR02, BR03`); lần đầu tập bài đó lưu làm mốc cơ sở (`isPR = false`), các lần sau vượt kỷ lục cũ mới gắn cờ `isPR = true` (`BR04`); tích hợp **Đồng hồ đếm ngược nghỉ giữa hiệp (Rest Timer 60–120 giây)** trên Mobile.
- **File md đi kèm**: [UC13_TRI_NHAT_KY_TAP_LUYEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC13_TRI_NHAT_KY_TAP_LUYEN.md)
- **Ước lượng**: `6 SP (~12 giờ)`

---

### Task 2: `UC16` — Nhận thông báo nhắc lịch / nhắc hạn gói tập
- **Tên task**: `[UC16 - SAD 4.11] Nhận thông báo nhắc lịch PT (24h/2h), Nhắc hạn gói tập (7d/3d), Hộp thư In-App & PushAdapter`
- **Description**: Hiện thực phân hệ lập lịch nhắc nhở tự động và hộp thư thông báo theo `SAD Mục 4.11` và `UCSpec 3.5.2 (UC16)`. Quản lý nhắc lịch hẹn PT trước **24 giờ và 2 giờ** (`BR01`), nhắc sắp hết hạn gói tập trước **7 ngày và 3 ngày** và tự động tạm dừng khi gói đang bảo lưu `FROZEN` (`BR02, A2`); kiểm tra lại hiệu lực của lịch hẹn/gói tập gốc trước khi phát thông báo (`BR03`); lưu thông báo vào **Hộp thư ứng dụng (In-App Inbox)** độc lập với kết quả gửi thông báo đẩy qua `PushAdapter` (`BR04, E1`); hiển thị badge chưa đọc và điều hướng ngữ cảnh khi người dùng mở thông báo.
- **File md đi kèm**: [UC16_TRI_THONG_BAO_NHAC_LICH.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC16_TRI_THONG_BAO_NHAC_LICH.md)
- **Ước lượng**: `5 SP (~10 giờ)`

---

## 1. Nghiệp vụ chi tiết (`UC13` & `UC16`)

**a. Ghi nhật ký tập luyện, Công thức Epley 1RM & Kỷ lục PR (`UC13 — SAD 4.9`).**

```text
Lưu hiệp tập (WorkoutSet: W / R / D / F)
  ├── 1. Tính Volume hiệp = reps * weightKg ──► Cộng vào totalVolume của buổi tập (BR01)
  ├── 2. Bật Đồng hồ nghỉ giữa hiệp (Rest Timer 60s – 120s) trên Mobile App
  └── 3. Chỉ khi setType === "R" VÀ có tạ ngoài (weightKg > 0) mới tính Epley 1RM (BR02, BR03):
         ├── reps == 1 ──► 1RM = weightKg
         └── reps > 1  ──► 1RM = weightKg * (1 + reps / 30)
                ├── Lần đầu tập bài này ──► Lưu làm mốc cơ sở (Baseline), isPR = false (BR04)
                └── Đã có kỷ lục cũ & 1RM mới > 1RM cũ ──► Cập nhật PersonalRecord + Gắn cờ isPR = true 🏆
```

**b. Nhắc lịch hẹn PT (`24h/2h`), Nhắc hạn gói tập (`7d/3d`) & Hộp thư In-App (`UC16 — SAD 4.11`).**

```text
Reminder đến hạn (PT: trước 24h & 2h | Gói tập: trước 7 ngày & 3 ngày)
  ──► Kiểm tra hiệu lực nguồn (BR03):
        • Lịch hẹn PT phải còn CONFIRMED (nếu đã hủy ──► bỏ qua)
        • Gói tập phải còn ACTIVE (nếu đã gia hạn SCHEDULED hoặc đang FROZEN ──► bỏ qua / tạm dừng)
  ──► 1. Tạo bản ghi Notification trong Hộp thư In-App (isRead = false) [Độc lập 100% - BR04]
  ──► 2. Gửi thông báo đẩy qua PushAdapter + Ghi nhận DeliveryAttempt (SENT / FAILED - E1)
```

---

## 2. Thẻ chức năng (10 thẻ)

| Mã | Chức năng | Màn hình (Mobile / Web) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **WKO-01** | Tạo buổi tập (`WorkoutSession`), hiệp `W/R/D/F`, tính Volume & Epley 1RM | Mobile: `WorkoutLogPanel.tsx` *(mới)* | Chưa có | `POST /api/workouts`: tính `totalVolume` (`BR01`), Epley 1RM cho hiệp `R` (`BR02, BR03`), xét PR (`BR04`) | `MEMBER` |
| **WKO-02** | Sửa / Xóa buổi tập & Tính lại Kỷ lục PR (`A1, A2`) | Mobile: `WorkoutLogPanel.tsx` | Chưa có | `PUT /api/workouts/:id` & `DELETE /api/workouts/:id`: kiểm tra chính chủ (`SR01`), cập nhật lại `PersonalRecord` | `MEMBER` |
| **WKO-03** | Lịch sử buổi tập & Cập nhật số buổi tập trong tháng | Mobile: `WorkoutLogPanel.tsx` & `App.tsx` (`01_HOME`, `02_MY_PACKAGE`) | Số cứng `12` ở `App.tsx` (dòng 789) | `GET /api/workouts/my` và nối số buổi tập thật vào thẻ `"Tiến độ tập luyện"` | `MEMBER` |
| **WKO-04** | Bảng kỷ lục cá nhân (`PersonalRecord` & Huy hiệu PR) | Mobile: `WorkoutLogPanel.tsx` | Chưa có | `GET /api/workouts/my/records`: hiển thị kỷ lục 1RM từng bài tập và huy hiệu `🏆 PR MỚI` | `MEMBER` |
| **WKO-05** | Đồng hồ đếm ngược nghỉ giữa hiệp (`Rest Timer 60–120s`) | Mobile: `WorkoutLogPanel.tsx` | Chưa có | Thanh đếm ngược `60s / 90s / 120s` tự chạy sau mỗi hiệp tập | Client UI |
| **NTF-01** | Hộp thư thông báo (`In-App Inbox`) & Badge chưa đọc | Mobile: Nút `🔔` ở `01_HOME` (dòng 574) ➔ `NotificationInboxPanel.tsx` | Nút `🔔` đang nhảy sang `03_QR_CODE` | `GET /api/notifications/my`: trả về danh sách thông báo & `unreadCount` (`SR01`) | `MEMBER` / `TRAINER` / `ADMIN` |
| **NTF-02** | Đánh dấu đã đọc (`markAsRead`) & Điều hướng ngữ cảnh | Mobile: `NotificationInboxPanel.tsx` | Chưa có | `PATCH /api/notifications/:id/read` và `POST /api/notifications/read-all`; bấm vào thông báo nhảy tới màn tương ứng | `MEMBER` / `TRAINER` / `ADMIN` |
| **NTF-03** | Hàm đăng ký / tạm dừng / thu hồi lịch nhắc (`24h/2h` & `7d/3d`) | Backend `NotificationsService` | Chưa có | `scheduleAppointmentReminders`, `scheduleMembershipExpiryReminders`, `pauseRemindersOnFreeze`, `cancelRemindersBySource` | Internal |
| **NTF-04** | Quét & Phát thông báo đến hạn (`processDueReminders`) | Backend `POST /api/notifications/dispatch-due` | Chưa có | Kiểm tra nguồn (`BR03`), tạo `Notification` In-App độc lập với `PushAdapter` (`BR04, E1`) | `ADMIN` / Cron |
| **NTF-05** | Đăng ký thiết bị nhận Push (`PushDevice`) | Mobile: `src/api.ts` | Chưa có | `POST /api/notifications/devices` | `MEMBER` / `TRAINER` |

---

## 3. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên Mobile App với dữ liệu thật trong PostgreSQL** (xem chi tiết từng bước bấm thử, quy định bắt buộc và vị trí file code trong [UC13_TRI_NHAT_KY_TAP_LUYEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC13_TRI_NHAT_KY_TAP_LUYEN.md) và [UC16_TRI_THONG_BAO_NHAC_LICH.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC16_TRI_THONG_BAO_NHAC_LICH.md)).
