# Phân công cho Nguyễn Trần Minh Trí (`24120461`): UC16 — Nhận thông báo nhắc lịch / nhắc hạn gói tập (`SAD 4.11` & `UCSpec 3.5.2`)

Bạn phụ trách mọi việc liên quan tới **bộ lập lịch nhắc nhở tự động (`ReminderScheduler`)**, **nhắc lịch hẹn PT trước `24 giờ` và `2 giờ` (`BR01`)**, **nhắc sắp hết hạn gói tập trước `7 ngày` và `3 ngày` (tạm dừng khi gói đang bảo lưu `FROZEN` — `BR02, A2`)**, **lưu hộp thư thông báo trong ứng dụng (`In-App Inbox`) độc lập với kết quả FCM Push (`BR04, E1`)** và **giao diện chuông thông báo `🔔` trên Mobile & Web**.

- **Tài khoản thử:**
  - **Mobile App (Expo):** `hoangnam@example.com` (`HV002`), `minhanh@example.com` (`HV001`).
  - **Web Admin / PT (`http://localhost:5173`):** `admin@fithub.vn` (`ADMIN`), `trainer@fithub.vn` (`TRAINER`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Nút chuông thông báo `🔔` ở góc phải trên cùng màn hình `01_HOME` (`src/mobile-client/App.tsx`, dòng 573–580) đã có sẵn nhưng hiện đang chuyển nhầm sang màn `03_QR_CODE`. Việc của bạn là viết API Thông báo & Nhắc lịch theo `SAD Mục 4.11`, nối nút chuông `🔔` đó vào **Hộp thư thông báo (`NotificationInboxPanel.tsx`)** có số lượng thông báo chưa đọc (`unreadCount`), và thêm nút kích hoạt quét lịch nhắc để dễ bấm thử khi demo.

---

## 1. Nghiệp vụ

**a. Hai nhóm lịch nhắc tự động (`Reminder` — `BR01` & `BR02`).**

```text
1. Nhắc lịch hẹn PT (tạo khi đặt lịch thành công ở UC08):
   Lịch hẹn CONFIRMED (giờ bắt đầu = T)
     ├── Mốc 1: T - 24 giờ (`PT_REMINDER_24H`) ──► Gửi cho cả Hội viên và PT phụ trách
     └── Mốc 2: T - 2 giờ  (`PT_REMINDER_2H`)  ──► Gửi cho cả Hội viên và PT phụ trách
   (Nếu lịch hẹn bị hủy trước giờ tập ──► Tự động chuyển các Reminder chưa gửi sang CANCELLED)

2. Nhắc sắp hết hạn gói tập (tạo khi kích hoạt gói ở UC05/UC15):
   Gói tập ACTIVE (ngày hết hạn = E)
     ├── Mốc 1: E - 7 ngày (`PACKAGE_EXPIRY_7D`) ──► Gửi cho Hội viên
     └── Mốc 2: E - 3 ngày (`PACKAGE_EXPIRY_3D`) ──► Gửi cho Hội viên
   (Nếu gói chuyển sang bảo lưu FROZEN ──► Tạm dừng / dịch lùi mốc nhắc theo ngày kết thúc mới - A2)
```

**b. Kiểm tra hiệu lực nguồn trước khi phát thông báo (`BR03`).**
Khi một bản ghi `Reminder` đến hạn (`scheduledAt <= now` và `status === "PENDING"`), trước khi phát thông báo, hệ thống **bắt buộc kiểm tra lại trạng thái của bản ghi gốc**:
1. Với nhắc lịch PT (`APPOINTMENT`): kiểm tra `Appointment` đó có còn ở trạng thái **`CONFIRMED`** hay không. Nếu đã bị hủy (`CANCELLED_*`) hoặc hoàn thành ➔ hủy `Reminder` (`CANCELLED`), không gửi thông báo sai.
2. Với nhắc hạn gói tập (`MEMBERSHIP`): kiểm tra `Membership` có còn đang **`ACTIVE`** và ngày kết thúc có đúng mốc `7 ngày` / `3 ngày` hay không. Nếu hội viên **đã gia hạn gói mới (`SCHEDULED`)** (`A1`) hoặc gói **đang trong thời gian bảo lưu (`FROZEN`)** (`A2`) ➔ bỏ qua / cập nhật lại mốc nhắc, không làm phiền hội viên.

**c. Lưu Hộp thư In-App độc lập với Push Notification (`BR04`, `E1`).**

```text
Reminder đến hạn & nguồn còn hợp lệ (BR03)
  ──► 1. Tạo bản ghi Notification trong bảng hộp thư In-App (isRead = false)  [LUÔN THÀNH CÔNG]
  ──► 2. Gửi thông báo đẩy qua PushAdapter (FCM / Simulated Push) + Lưu DeliveryAttempt
         ├── Nếu thiết bị nhận Push thành công ──► DeliveryAttempt = SENT
         └── Nếu FCM lỗi hoặc người dùng tắt quyền Push (E1) ──► DeliveryAttempt = FAILED
                                                              (Thông báo trong Hộp thư In-App vẫn giữ nguyên để người dùng đọc!)
```

- **Quy tắc độc lập kênh gửi (`BR04`):** Dù gửi Push Notification qua `PushAdapter` thành công hay thất bại (hoặc thiết bị chưa đăng ký `fcmToken`), bản ghi `Notification` trong **Hộp thư ứng dụng (In-App Inbox)** vẫn phải được lưu đầy đủ trong PostgreSQL để hội viên bấm vào biểu tượng chuông `🔔` xem được ngay.

---

## 2. Thẻ chức năng (5 thẻ)

Giao diện nằm ở `src/mobile-client/src/NotificationInboxPanel.tsx` và `src/mobile-client/App.tsx`.

| Mã | Chức năng | Màn hình (Mobile / Web) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **NTF-01** | Hộp thư thông báo (`In-App Inbox`) & Số thông báo chưa đọc | Mobile: Nút `🔔` ở `01_HOME` (`App.tsx` dòng 574) ➔ `NotificationInboxPanel.tsx`<br>Web: Chuông thông báo ở Topbar | Nút `🔔` đang nhảy sang `03_QR_CODE` | API `GET /api/notifications/my`: trả về danh sách thông báo của người dùng hiện tại (`SR01`), số lượng `unreadCount`, lọc theo loại (`PT_REMINDER`, `PACKAGE_EXPIRY`) | `MEMBER` / `TRAINER` / `ADMIN` |
| **NTF-02** | Đánh dấu đã đọc (`markAsRead` / `markAllAsRead`) & Điều hướng ngữ cảnh | Mobile: `NotificationInboxPanel.tsx` | Chưa có | API `PATCH /api/notifications/:id/read` và `POST /api/notifications/read-all`. Bấm vào thông báo nhắc hạn gói ➔ nhảy tới màn `02_MY_PACKAGE`; bấm nhắc lịch PT ➔ nhảy tới màn Lịch hẹn PT | `MEMBER` / `TRAINER` / `ADMIN` |
| **NTF-03** | Đăng ký / Thu hồi lịch nhắc PT (`24h/2h`) & Nhắc hạn gói (`7d/3d`) | Nội bộ Backend (`NotificationsService`) | Chưa có | Viết các hàm service: `scheduleAppointmentReminders`, `scheduleMembershipExpiryReminders`, `pauseRemindersOnFreeze`, `cancelRemindersBySource` để module `4.3` & `4.5` gọi | Internal Service |
| **NTF-04** | Quét & Phát thông báo đến hạn (`processDueReminders` + `PushAdapter`) | Backend Cron / Endpoint kích hoạt chạy thử `POST /api/notifications/dispatch-due` | Chưa có | Kiểm tra các `Reminder` đến hạn (`scheduledAt <= now`), đối chiếu hiệu lực nguồn (`BR03`), tạo `Notification` In-App (`BR04`) và gọi `PushAdapter`, ghi `DeliveryAttempt` | `ADMIN` / Cron |
| **NTF-05** | Đăng ký thiết bị nhận Push (`PushDevice`) | Mobile: `src/api.ts` | Chưa có | API `POST /api/notifications/devices`: lưu `deviceId`, `platform`, `pushToken` của thiết bị Mobile | `MEMBER` / `TRAINER` |

---

## 3. Quy định phải làm đúng

**Mốc thời gian nhắc nhở và Kiểm tra nguồn (`BR01`, `BR02`, `BR03`)**
- **Đúng 2 mốc nhắc lịch PT (`BR01`):** `24 giờ` và `2 giờ` trước `slot.startTime`. Nếu lúc đặt lịch mà thời gian còn lại `< 24 giờ` (ví dụ đặt lịch trước 10 tiếng) thì chỉ tạo mốc `2 giờ` (không tạo mốc `24 giờ` đã qua trong quá khứ).
- **Đúng 2 mốc nhắc hạn gói tập (`BR02`):** `7 ngày` và `3 ngày` trước ngày kết thúc gói.
- **Tạm dừng khi gói đang bảo lưu `FROZEN` (`A2`):** Nếu `Membership.status === "FROZEN"`, trình quét `processDueReminders` tuyệt đối không phát thông báo nhắc hết hạn gói tập.
- **Không gửi trùng thông báo:** Mỗi `Reminder` có khoá duy nhất `@@unique([sourceType, sourceId, reminderType, recipientId])`. Khi đã phát xong thì chuyển `Reminder.status = "SENT"`, không phát lại lần 2.

**Độc lập Hộp thư In-App và Bảo mật (`BR04`, `SR01`)**
- **Bọc `try/catch` quanh `PushAdapter` (`BR04, E1`):** Bản ghi `Notification` phải được `create` vào DB trước khi gọi `PushAdapter.sendPush(...)`. Nếu `PushAdapter` ném lỗi, chỉ ghi nhận `DeliveryAttempt (status = FAILED, errorMessage)` chứ không rollback bản ghi `Notification` trong hộp thư.
- **Quyền riêng tư (`SR01`):** Người dùng chỉ xem và đánh dấu đã đọc các `Notification` có `recipientId === req.user.id`. Truy cập thông báo của người khác trả `403 FORBIDDEN`.

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Nút chuông `🔔` trên màn hình `01_HOME` (`src/mobile-client/App.tsx`, dòng 573–580):**
  - Đổi `onPress={() => setScreen("03_QR_CODE")}` thành mở màn hình Hộp thư thông báo (`setScreen("11_NOTIFICATIONS")`).
  - Hiển thị chấm đỏ / badge số lượng thông báo chưa đọc (`unreadCount > 0`) ngay góc trên nút `🔔`.
- **Màn hình Hộp thư thông báo (`src/mobile-client/src/NotificationInboxPanel.tsx` — tạo mới):**
  - Hiển thị danh sách thông báo sắp xếp mới nhất lên đầu (`createdAt desc`), phân biệt rõ thông báo **Chưa đọc** (viền sáng / chấm xanh) và **Đã đọc**.
  - Có nút **"Đánh dấu tất cả đã đọc"**.
  - Khi bấm vào 1 dòng thông báo: gọi `PATCH /api/notifications/:id/read` và chuyển sang màn hình tương ứng (`02_MY_PACKAGE` nếu là nhắc hạn gói tập, hoặc màn Lịch hẹn PT nếu là nhắc lịch PT).

---

## 5. Cách làm

1. Làm trên nhánh `tri` (cùng nhánh với `UC13`).
2. **Database (`backend/prisma/schema.prisma`):**
   - Thêm các model theo đúng `SAD Mục 4.11`:
     - `Reminder` (`id`, `recipientId`, `sourceType`, `sourceId`, `reminderType`, `scheduledAt`, `status: PENDING | SENT | CANCELLED | SKIPPED`, `sentAt`).
     - `Notification` (`id`, `recipientId`, `type`, `title`, `body`, `targetScreen`, `sourceId`, `isRead`, `readAt`, `createdAt`).
     - `DeliveryAttempt` (`id`, `notificationId`, `channel`, `status: SENT | FAILED`, `errorMessage`, `attemptedAt`).
     - `PushDevice` (`id`, `userId`, `deviceId`, `platform`, `pushToken`, `enabled`).
   - Trong `backend/prisma/seed.ts`: tạo sẵn **4 thông báo mẫu** cho `HV001` (`minhanh@example.com`) và `HV002` (`hoangnam@example.com`) gồm cả thông báo nhắc lịch PT trước 24h, nhắc lịch PT trước 2h, và nhắc sắp hết hạn gói tập trước 7 ngày & 3 ngày (2 thông báo chưa đọc `isRead = false`, 2 thông báo đã đọc `isRead = true`) để mở app lên là thấy ngay badge đỏ trên nút chuông `🔔`!
3. **Backend (`backend/src/modules/notifications/`):**
   - Tạo `NotificationsModule` (`notifications.module.ts`, `notifications.controller.ts`, `notifications.service.ts`, `push.adapter.ts`) và đăng ký vào `backend/src/app.module.ts`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên Mobile App với dữ liệu thật**:

1. Đăng nhập Mobile App bằng `minhanh@example.com` (`HV001`) hoặc `hoangnam@example.com` (`HV002`):
   - Trên góc phải màn hình `01_HOME`, nút chuông `🔔` hiển thị đúng số lượng thông báo chưa đọc (`unreadCount`).
2. Bấm vào nút chuông `🔔`:
   - Mở màn hình **Hộp thư thông báo**, hiển thị đầy đủ các thông báo nhắc lịch hẹn PT (`24h` / `2h`) và nhắc sắp hết hạn gói tập (`7 ngày` / `3 ngày`).
   - Bấm vào 1 thông báo chưa đọc ➔ trạng thái đổi sang đã đọc (`isRead = true`), số badge chưa đọc giảm đi 1 và điều hướng đúng sang màn hình chi tiết gói tập / lịch hẹn PT.
3. Gọi API `POST /api/notifications/dispatch-due` (hoặc tạo lịch hẹn PT / gói tập sắp đến hạn):
   - Hệ thống tự động kiểm tra nguồn (`BR03`), sinh thông báo mới vào Hộp thư In-App ngay cả khi giả lập `PushAdapter` lỗi (`E1`).
   - Nếu gói tập đang `FROZEN` hoặc lịch hẹn đã `CANCELLED` ➔ hệ thống tự động bỏ qua, không phát thông báo rác.
4. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

**Bạn không phải chờ ai để hoàn thành và bấm thử `UC16`.**
- Nhờ có sẵn dữ liệu thông báo & `Reminder` mẫu trong `seed.ts` cùng endpoint `POST /api/notifications/dispatch-due`, bạn chủ động test toàn bộ luồng từ đầu đến cuối.
- Khi Quang (`UC08`) và Hợp (`UC05`) ghép code, hai bạn ấy chỉ việc gọi hàm `scheduleAppointmentReminders` và `scheduleMembershipExpiryReminders` mà bạn đã viết sẵn trong `NotificationsService`.

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema & Seed** | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/seed.ts` | Thêm `Reminder`, `Notification`, `DeliveryAttempt`, `PushDevice`; seed sẵn 4 thông báo mẫu cho `HV001` & `HV002` |
| **Shared Contracts** | `src/shared/src/index.ts` | Thêm `NotificationDto`, `NotificationListResponse`, `RegisterPushDeviceRequest` |
| **Backend** | `src/backend/src/modules/notifications/` *(mới)* | Gồm `notifications.module.ts`, `notifications.controller.ts`, `notifications.service.ts`, `push.adapter.ts` |
| **Mobile Client** | `src/mobile-client/src/NotificationInboxPanel.tsx` *(mới)*<br>`src/mobile-client/App.tsx` (dòng 573–580) | Sửa nút chuông `🔔` mở `NotificationInboxPanel`, hiển thị badge chưa đọc và điều hướng |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/notifications/`) | Mobile (`mobile-client/`) |
| :--- | :--- | :--- | :--- |
| **NTF-01** | `NotificationDto`, `NotificationListResponse` | `GET /api/notifications/my` (`listMyNotifications`) | `App.tsx` (nút `🔔` dòng 574) & `src/NotificationInboxPanel.tsx` |
| **NTF-02** | — | `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` | `src/NotificationInboxPanel.tsx` |
| **NTF-03** | — | `notifications.service.ts` (`scheduleAppointmentReminders`, `scheduleMembershipExpiryReminders`) | — |
| **NTF-04** | — | `POST /api/notifications/dispatch-due` (`processDueReminders` + `push.adapter.ts`) | — |
| **NTF-05** | `RegisterPushDeviceRequest` | `POST /api/notifications/devices` | `src/api.ts` |
