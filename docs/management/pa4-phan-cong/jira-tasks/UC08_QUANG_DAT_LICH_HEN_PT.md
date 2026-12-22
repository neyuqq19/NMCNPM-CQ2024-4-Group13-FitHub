# Phân công cho Trương Minh Quang (`24120415`): UC08 — Đặt lịch hẹn PT 1-1 (`SAD 4.5` & `UCSpec 3.3.4`)

Bạn phụ trách toàn bộ việc **đặt lịch hẹn tập 1-1 với PT (`Appointment`)**, **kiểm tra ca chuẩn 60 phút + 15 phút đệm nghỉ**, **khóa ca chống đặt trùng đồng thời**, **tạm giữ / trừ / hoàn buổi PT (`holdPTSession` / `consumePTSession` / `refundPTSession`)**, **chính sách hủy lịch theo mốc 12h (Hội viên) & 6h (PT đền bù +1 buổi)** và **xác minh vắng mặt (`NO_SHOW`)**.

- **Tài khoản thử:**
  - **Mobile App (Expo):** `hoangnam@example.com` (`HV002` — hội viên đang `ACTIVE`), `minhanh@example.com` (`HV001`).
  - **Web Admin / PT (`http://localhost:5173`):** `admin@fithub.vn` (`ADMIN`) và `trainer@fithub.vn` (`TRAINER`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Tạo trang quản lý lịch hẹn PT `src/web-client/src/pages/PtBookings.tsx` trên Web cho Admin/PT và màn hình đặt lịch PT `src/mobile-client/src/PtBookingPanel.tsx` trên Mobile App cho Hội viên.

---

## 1. Nghiệp vụ

**a. Đặt lịch hẹn PT 1-1 (`bookAppointment`).**
1. **Điều kiện đặt lịch (`BR01`, `BR02`):**
   - Hội viên phải có tài khoản `ACTIVE`, có gói tập còn hạn và còn tối thiểu **01 buổi PT khả dụng (`ptAvailable >= 1`)**.
   - Ca làm việc được chọn (`WorkingSlot` do PT mở ở `UC07` của Liệu) phải đang ở trạng thái **`OPEN`** (`isAvailable = true`), thời lượng chuẩn cố định **60 phút** kèm **15 phút đệm nghỉ** bắt buộc giữa 2 ca liên tiếp (ví dụ `08:00–09:00`, `09:15–10:15`, `10:30–11:30`).
   - Hội viên không được có lịch hẹn `CONFIRMED` nào khác bị trùng khung giờ.
2. **Xử lý nguyên tử trong 1 transaction (`SR02`):**
   - Dùng khóa bi quan (`SELECT ... FOR UPDATE` trên dòng `WorkingSlot`) để nếu 2 hội viên cùng bấm đặt 1 ca của PT cùng lúc thì chỉ 1 người đặt được, người thứ 2 nhận thông báo `409 SLOT_ALREADY_BOOKED` (`E1`).
   - Tạo bản ghi `Appointment` ở trạng thái **`CONFIRMED`**.
   - Chuyển trạng thái `WorkingSlot` sang **`BOOKED`** (`isAvailable = false`).
   - Gọi hàm `holdPTSession(memberId, appointmentId, tx)` (module `4.3`) để tạm giữ **01 buổi PT (`HELD`)**, giảm `ptAvailable` đi 1.
3. **Sau khi commit transaction:**
   - Gọi `NotificationService.registerAppointmentReminders(appointmentId, memberId, trainerId, startTime)` (module `4.11` của Trí) để lên lịch tự động **2 mốc nhắc nhở trước `24 giờ` và `2 giờ`**.

**b. Chính sách Hủy lịch hẹn & Xác minh Vắng mặt (`BR04`, `A1`, `A2`, `A3`).**

```text
Đặt lịch thành công ──► CONFIRMED (WorkingSlot = BOOKED, PTSessionAllocation = HELD)
                          │
                          ├── 1. Hội viên hủy trước >= 12 giờ:
                          │      ──► CANCELLED_BY_MEMBER + Mở lại WorkingSlot (OPEN) + Hoàn lại 1 buổi PT (REFUNDED)
                          │
                          ├── 2. Hội viên hủy muộn < 12 giờ:
                          │      ──► CANCELLED_BY_MEMBER + Mở lại WorkingSlot (OPEN) + Trừ hẳn 1 buổi PT (CONSUMED)
                          │
                          ├── 3. PT hủy trước >= 6 giờ:
                          │      ──► CANCELLED_BY_PT + Hoàn lại 1 buổi PT (REFUNDED) cho hội viên
                          │
                          ├── 4. PT hủy sát giờ < 6 giờ:
                          │      ──► CANCELLED_BY_PT + Hoàn lại 1 buổi PT (REFUNDED) + ĐỀN BÙ THÊM +1 BUỔI PT (compensationGranted = true)
                          │
                          └── 5. Sau giờ kết thúc ca mà hội viên không đến (Admin xác minh):
                                 ──► NO_SHOW + Trừ hẳn 1 buổi PT (CONSUMED)
```

- **Hội viên hủy lịch (`cancelAppointmentByMember` — `A1`):**
  - Tính khoảng thời gian từ thời điểm bấm hủy (`now`) đến giờ bắt đầu ca tập (`slot.startTime`):
    - Nếu **`startTime - now >= 12 giờ`**: Hủy miễn phí, mở lại ca `WorkingSlot` sang `OPEN`, gọi `refundPTSession(appointmentId, false, tx)` hoàn trả 1 buổi PT vào `ptAvailable`.
    - Nếu **`startTime - now < 12 giờ`**: Cảnh báo rõ trên màn hình trước khi xác nhận hủy; sau khi hủy vẫn mở lại ca `WorkingSlot` nhưng gọi `consumePTSession(appointmentId, tx)` **trừ hẳn 1 buổi PT** do hủy muộn.
- **PT hủy lịch (`cancelAppointmentByPT` — `A2`):**
  - Bắt buộc nhập lý do hủy (`reason`).
  - Tính khoảng thời gian từ `now` đến `slot.startTime`:
    - Nếu **`startTime - now >= 6 giờ`**: Gọi `refundPTSession(appointmentId, false, tx)` hoàn lại 1 buổi PT cho hội viên.
    - Nếu **`startTime - now < 6 giờ`**: Gọi `refundPTSession(appointmentId, true, tx)` — vừa **hoàn lại 1 buổi PT đã giữ**, vừa **cộng đền bù thêm +1 buổi PT (`compensationGranted = true`)** vào quỹ buổi PT của hội viên.
- **Xác minh vắng mặt (`verifyNoShow` — `A3`):**
  - Chỉ thực hiện sau khi thời gian ca tập đã kết thúc (`now >= slot.endTime`) mà lịch hẹn vẫn đang ở trạng thái `CONFIRMED`.
  - Admin kiểm tra đối chiếu và xác nhận chuyển lịch hẹn sang **`NO_SHOW`**, đồng thời gọi `consumePTSession(appointmentId, tx)` để **trừ hẳn 1 buổi PT** đã giữ.
- **Thu hồi lịch nhắc (`cancelRemindersBySource`):**
  - Bất cứ khi nào lịch hẹn chuyển sang `CANCELLED_*` hoặc `NO_SHOW`, gọi `NotificationService.cancelRemindersBySource(appointmentId)` để hủy các mốc nhắc lịch 24h/2h chưa gửi.

---

## 2. Thẻ chức năng (5 thẻ)

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **APT-01** | Xem ca trống của PT & Đặt lịch hẹn 60 phút (`bookAppointment`) | Mobile: `PtBookingPanel.tsx` *(mới)*<br>Web: `pages/PtBookings.tsx` *(mới)* | Chưa có | API `POST /api/appointments`: khóa dòng `WorkingSlot`, kiểm tra ca 60p + 15p đệm, không trùng lịch hội viên, gọi `holdPTSession` trong `prisma.$transaction`, đăng ký nhắc lịch 24h/2h | `MEMBER` / `ADMIN` |
| **APT-02** | Danh sách lịch hẹn PT của tôi / Quản trị lịch hẹn | Mobile: `PtBookingPanel.tsx`<br>Web: `pages/PtBookings.tsx` | Chưa có | API `GET /api/appointments` (Admin/PT lọc theo ngày, PT, hội viên, trạng thái) và `GET /api/appointments/my` (Hội viên xem lịch sắp tới & lịch sử) | `MEMBER` / `TRAINER` / `ADMIN` |
| **APT-03** | Hội viên hủy lịch hẹn (Quy tắc mốc 12 giờ) | Mobile: `PtBookingPanel.tsx` (Hộp thoại cảnh báo mốc 12h) | Chưa có | API `POST /api/appointments/:id/cancel-by-member`: tự động tính `hoursBeforeStart`, nếu `>= 12h` hoàn 1 buổi PT, nếu `< 12h` trừ 1 buổi PT, mở lại `WorkingSlot` và hủy reminder | `MEMBER` |
| **APT-04** | PT hủy lịch hẹn (Quy tắc mốc 6 giờ & Đền bù +1 buổi) | Web: `pages/PtBookings.tsx` (Modal PT hủy lịch có cảnh báo mốc 6h) | Chưa có | API `POST /api/appointments/:id/cancel-by-pt`: kiểm tra chính PT phụ trách ca (`SR01`), nếu `>= 6h` hoàn 1 buổi, nếu `< 6h` hoàn 1 buổi + cộng đền bù `+1 buổi PT` (`compensationGranted = true`) | `TRAINER` / `ADMIN` |
| **APT-05** | Admin xác minh vắng mặt (`verifyNoShow`) | Web: `pages/PtBookings.tsx` (Nút Xác minh `NO_SHOW`) | Chưa có | API `POST /api/appointments/:id/verify-no-show`: chỉ cho phép khi `now >= slot.endTime` và trạng thái đang `CONFIRMED`, chuyển sang `NO_SHOW`, trừ 1 buổi PT và ghi `AuditLog` | `ADMIN` |

---

## 3. Quy định phải làm đúng

**Đặt lịch và Khóa đồng thời**
- **Không cho đặt ca ngoài `WorkingSlot` chuẩn (`BR02`):** Mọi lịch hẹn phải gắn với 1 `slotId` hợp lệ (60 phút + 15 phút đệm nghỉ) đang ở trạng thái `OPEN`.
- **Chống đặt trùng ca (`SR02, E1`):** Bắt buộc khóa dòng `WorkingSlot` trong transaction (`SELECT "id" FROM "WorkingSlot" WHERE "id" = ... FOR UPDATE`) hoặc dùng `updateMany({ where: { id: slotId, status: "OPEN" } })` và kiểm tra `count === 1`. Nếu `count === 0` ➔ trả lỗi `409 SLOT_ALREADY_BOOKED`.
- **Kiểm tra số buổi PT khả dụng (`BR01, E2`):** Nếu hội viên có `ptAvailable <= 0` ➔ trả lỗi `400 INSUFFICIENT_PT_SESSIONS` (`"Bạn đã hết số buổi PT khả dụng. Vui lòng mua thêm gói PT."`).

**Hủy lịch và Vắng mặt (`BR04`)**
- **Chính xác công thức mốc giờ:**
  - `diffHours = (slot.startTime.getTime() - Date.now()) / (1000 * 60 * 60)`.
  - Hội viên: `diffHours >= 12` ➔ hoàn buổi (`REFUNDED`); `diffHours < 12` ➔ trừ buổi (`CONSUMED`).
  - PT: `diffHours >= 6` ➔ hoàn buổi (`REFUNDED`); `diffHours < 6` ➔ hoàn buổi + cộng thêm 1 buổi đền bù (`compensationGranted = true`).
- **Quyền sở hữu lịch hẹn (`SR01`):** Hội viên chỉ được hủy lịch hẹn của chính mình; PT chỉ được hủy lịch hẹn do chính mình đứng lớp. Vi phạm trả `403 FORBIDDEN`.
- **Xác minh `NO_SHOW` (`A3`):** Nếu gọi `verifyNoShow` khi ca tập chưa kết thúc (`now < slot.endTime`) ➔ trả lỗi `400 SLOT_NOT_ENDED`.

**Chung**
- Lỗi trả đúng mã HTTP: `400` không đủ buổi PT / chưa hết giờ ca tập, `403` không đúng người sở hữu, `404` không tìm thấy lịch hẹn, `409` ca đã có người đặt hoặc lịch hẹn đã hủy trước đó.

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Web Admin / PT — Trang `web-client/src/pages/PtBookings.tsx` *(tạo mới)*:**
  - Thêm mục **"Lịch hẹn PT"** vào thanh điều hướng bên trái trong `web-client/src/App.tsx`.
  - Hiển thị bảng danh sách lịch hẹn kèm bộ lọc theo ngày, PT, trạng thái (`CONFIRMED`, `CANCELLED_BY_MEMBER`, `CANCELLED_BY_PT`, `NO_SHOW`, `COMPLETED`).
  - Khi bấm **"PT Hủy lịch"**: nếu thời gian còn `< 6 giờ`, hiện hộp thoại cảnh báo đỏ: *"Hủy lịch sát giờ (< 6 tiếng): Hội viên sẽ được hoàn lại buổi tập và được cộng đền bù thêm +1 buổi PT"*.
  - Với các ca `CONFIRMED` đã qua giờ kết thúc, hiện nút **"Xác minh vắng mặt (NO_SHOW)"** cho Admin.
- **Mobile App — Màn `mobile-client/src/PtBookingPanel.tsx` *(tạo mới)*:**
  - Thêm nút **"Đặt lịch PT 1-1"** trên màn hình `01_HOME` và `02_MY_PACKAGE` trong `mobile-client/App.tsx`.
  - Hiển thị số buổi PT còn lại (`ptAvailable`), danh sách PT đang `ACTIVE`, các ca trống 60 phút theo ngày và danh sách lịch hẹn của hội viên.
  - Khi hội viên bấm **"Hủy lịch"**: tự động kiểm tra mốc 12h để hiện thông báo rõ ràng (*"Còn trên 12 giờ: Bạn được hoàn lại 1 buổi PT"* hoặc *"Còn dưới 12 giờ: Bạn sẽ bị trừ 1 buổi PT nếu xác nhận hủy"*).

---

## 5. Cách làm

1. Làm trên nhánh `quang` (cùng nhánh hoặc tách PR sau `UC15`).
2. **Database (`backend/prisma/schema.prisma`):**
   - Phối hợp với Liệu (`UC07` - bảng `WorkingSlot`) và Hợp (`UC05` - bảng `PTSessionAllocation`) để thêm bảng `Appointment` (`id`, `code`, `memberId`, `trainerId`, `slotId`, `status`, `cancelReason`, `cancelledAt`, `compensationGranted`, `verifiedById`, `createdAt`).
   - Thêm dữ liệu mẫu vào `backend/prisma/seed.ts`: cấp sẵn `10 buổi PT` cho hội viên `HV002` (`hoangnam@example.com`) và tạo sẵn 3 lịch hẹn mẫu (1 ca còn `> 12h`, 1 ca còn `< 6h`, 1 ca đã qua giờ kết thúc để thử `NO_SHOW`).
3. **Backend (`backend/src/modules/pt-bookings/`):**
   - Tạo `PtBookingsModule` (`pt-bookings.module.ts`, `pt-bookings.controller.ts`, `pt-bookings.service.ts`) và đăng ký vào `backend/src/app.module.ts`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên cả Mobile App và Web Admin với dữ liệu thật**:

1. Đăng nhập Mobile bằng `hoangnam@example.com` (`HV002`, đang có 10 buổi PT), chọn PT và bấm đặt 1 ca trống 60 phút:
   - Đặt thành công ➔ trạng thái lịch hẹn là `CONFIRMED`, số buổi PT khả dụng giảm từ `10` xuống `9`, ca đó chuyển sang `BOOKED` (người khác không đặt trùng được).
2. Bấm **Hủy lịch** trên Mobile với ca còn `> 12 giờ` ➔ lịch chuyển sang `Đã hủy`, số buổi PT hoàn lại thành `10`, ca của PT mở lại (`OPEN`).
3. Bấm **Hủy lịch** trên Mobile với ca còn `< 12 giờ` ➔ hiện cảnh báo trừ buổi, xác nhận xong số buổi PT bị trừ thật (`CONSUMED`).
4. Đăng nhập Web và bấm **PT Hủy lịch** với ca còn `< 6 giờ` ➔ hội viên vừa được hoàn lại 1 buổi vừa được cộng đền bù thêm `+1 buổi PT` (`ptAvailable` tăng thêm 1).
5. Bấm **Xác minh vắng mặt (`NO_SHOW`)** cho 1 ca đã qua giờ kết thúc ➔ chuyển sang `NO_SHOW` và trừ hẳn buổi PT.
6. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

- **Phối hợp với Liệu (`UC06`, `UC07`):** Cần bảng `TrainerProfile` và `WorkingSlot` (ca 60 phút + 15 phút đệm nghỉ). Hai bạn thống nhất tên bảng `WorkingSlot` trong `schema.prisma` ngay từ đầu để cùng dùng.
- **Phối hợp với Hợp (`UC05`):** Gọi các hàm `holdPTSession`, `consumePTSession`, `refundPTSession` để cập nhật số buổi PT của hội viên.
- **Phối hợp với Trí (`UC16`):** Gọi hàm đăng ký/hủy nhắc lịch 24h & 2h (nếu Trí chưa merge xong thì bọc lời gọi qua interface/mock tạm không làm chặn luồng đặt lịch).
- **Quyền (`UC17` - Báo cáo hiệu suất PT) chờ bạn:** Báo cáo tỷ lệ lấp đầy lịch PT của Quyền tính theo công thức `(CONFIRMED + COMPLETED + NO_SHOW) / Tổng ca mở * 100%` từ bảng `Appointment` của bạn.

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema & Seed** | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/seed.ts` | Thêm model `Appointment` & enum `AppointmentStatus`; seed sẵn buổi PT cho `HV002` và 3 lịch hẹn mẫu |
| **Shared Contracts** | `src/shared/src/index.ts` | Thêm `AppointmentDto`, `BookAppointmentRequest`, `CancelAppointmentRequest` |
| **Backend** | `src/backend/src/modules/pt-bookings/` *(mới)* | Gồm `pt-bookings.module.ts`, `pt-bookings.controller.ts`, `pt-bookings.service.ts`. Đăng ký vào `app.module.ts` |
| **Web & Mobile** | `src/web-client/src/pages/PtBookings.tsx` *(mới)*<br>`src/mobile-client/src/PtBookingPanel.tsx` *(mới)* | Gắn route `/pt-bookings` vào `web-client/src/App.tsx` và gắn màn đặt lịch PT vào `mobile-client/App.tsx` |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/pt-bookings/`) | Web (`web-client/src/`) | Mobile (`mobile-client/`) |
| :--- | :--- | :--- | :--- | :--- |
| **APT-01** | `BookAppointmentRequest`, `AppointmentDto` | `POST /api/appointments` (`bookAppointment`) | `pages/PtBookings.tsx` | `src/PtBookingPanel.tsx` |
| **APT-02** | `AppointmentPageDto` | `GET /api/appointments`, `GET /api/appointments/my` | `pages/PtBookings.tsx` (Bảng lịch hẹn) | `src/PtBookingPanel.tsx` (Lịch của tôi) |
| **APT-03** | `CancelAppointmentRequest` | `POST /api/appointments/:id/cancel-by-member` (mốc 12h) | — | `src/PtBookingPanel.tsx` (Modal hủy lịch) |
| **APT-04** | `CancelAppointmentRequest` | `POST /api/appointments/:id/cancel-by-pt` (mốc 6h + đền bù `+1`) | `pages/PtBookings.tsx` (Modal PT hủy) | — |
| **APT-05** | — | `POST /api/appointments/:id/verify-no-show` | `pages/PtBookings.tsx` (Nút `NO_SHOW`) | — |
