# Phân công cho Võ Nhật Liệu (`24120366`): UC07 — Quản lý lịch làm việc của PT (`SAD 4.5` & `UCSpec 3.3.3`)

Bạn phụ trách mọi việc liên quan tới **đăng ký khung giờ rảnh của PT (`registerAvailability`)**, **thuật toán tự động chia ca chuẩn 60 phút kèm 15 phút đệm nghỉ (`WorkingSlot`)**, **báo bận đột xuất trước tối thiểu 24 giờ (`setUnavailableSlot`)** và **cung cấp danh sách ca trống cho luồng Đặt lịch hẹn PT (`UC08`)**.

- **Tài khoản thử:**
  - **Web PT / Admin (`http://localhost:5173`):** `trainer@fithub.vn` (`TRAINER` — đăng ký lịch làm việc tuần & báo bận) và `admin@fithub.vn` (`ADMIN` — xem tổng quan lịch làm việc của các PT).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Nằm trong trang `src/web-client/src/pages/Trainers.tsx` (tab hoặc màn **Lịch làm việc PT** `/trainers/schedule`).

---

## 1. Nghiệp vụ

**a. Đăng ký khung giờ rảnh & Tự động chia ca 60 phút + 15 phút đệm nghỉ (`BR01`).**

```text
PT chọn ngày + nhập khung giờ rảnh [startTime, endTime] (ví dụ 08:00 – 12:00)
  ──► Hệ thống tự động cắt thành các WorkingSlot chuẩn 60 phút + 15 phút đệm nghỉ ở giữa:
        • Ca 1: 08:00 – 09:00 (OPEN)  +  [09:00 – 09:15: 15p đệm nghỉ]
        • Ca 2: 09:15 – 10:15 (OPEN)  +  [10:15 – 10:30: 15p đệm nghỉ]
        • Ca 3: 10:30 – 11:30 (OPEN)  +  [Phần dư 11:30 – 12:00 = 30p < 60p ➔ Tự động bỏ qua]
```

1. **Quy tắc chia ca chuẩn (`BR01`):**
   - Mỗi `WorkingSlot` có thời lượng cố định **60 phút** (`slotEnd = slotStart + 60 phút`).
   - Giữa 2 ca liên tiếp của cùng một PT trong ngày bắt buộc có **15 phút đệm nghỉ (buffer)** (`nextSlotStart = slotEnd + 15 phút`, tức bước nhảy mỗi ca là `75 phút`).
   - Nếu khoảng thời gian còn lại ở cuối dải giờ **nhỏ hơn 60 phút** (ví dụ từ `11:30` đến `12:00` chỉ còn `30 phút`) thì hệ thống **không tạo thêm ca lẻ** và trả về số phút dư đã bỏ qua để hiển thị thông báo rõ cho PT.
   - Nếu dải giờ nhập vào tổng cộng `< 60 phút` ➔ trả lỗi `400 RANGE_TOO_SHORT` (`"Khung giờ đăng ký phải tối thiểu 60 phút để tạo được ít nhất 1 ca làm việc."`).
2. **Chống trùng lắp ca (`BR02`):**
   - Trước khi lưu các `WorkingSlot` mới, kiểm tra xem trong dải giờ đó PT đã có ca làm việc nào tồn tại chưa (kể cả khoảng 15 phút đệm nghỉ liền kề).
   - Những ca bị trùng với ca đã có sẽ bị bỏ qua hoặc báo xung đột `409 SLOT_OVERLAP`, tuyệt đối không sinh 2 dòng `WorkingSlot` chồng lấn thời gian của cùng 1 PT.
3. **Khung giờ vận hành phòng tập:**
   - Chỉ cho phép mở lịch trong khung giờ mở cửa của phòng tập (`06:00 – 22:00`) và ngày đăng ký không ở trong quá khứ (`date >= today`).

**b. Báo bận đột xuất / Khóa ca làm việc (`setUnavailableSlot` — `BR03`, `BR04`, `A1`, `E2`).**

```text
WorkingSlot đang OPEN (chưa có hội viên đặt)
  ├── Nếu startTime - now >= 24 giờ ──(PT bấm Báo bận + nhập lý do)──► UNAVAILABLE (Khóa ca, không nhận lịch đặt mới)
  └── Nếu startTime - now < 24 giờ  ──► Chặn 400 NOTICE_TOO_LATE ("Phải báo bận trước tối thiểu 24 giờ")

WorkingSlot đang BOOKED (đã có lịch hẹn CONFIRMED của hội viên)
  └── PT bấm Báo bận ──► Chặn 409 SLOT_ALREADY_BOOKED ("Ca đã có hội viên đặt lịch, vui lòng dùng chức năng Hủy lịch hẹn PT ở UC08")
```

- **Điều kiện báo bận trước 24 giờ (`BR03`):**
  - PT chỉ được tự chuyển một `WorkingSlot` từ `OPEN` sang `UNAVAILABLE` (hoặc mở lại từ `UNAVAILABLE` sang `OPEN`) khi thời điểm bắt đầu ca đó còn cách thời điểm hiện tại **tối thiểu 24 giờ** (`slot.startTime - now >= 24h`).
- **Bảo vệ ca đã có hội viên đặt (`BR04, E2`):**
  - Nếu ca làm việc đang ở trạng thái **`BOOKED`** (đã có lịch hẹn `CONFIRMED`), hệ thống **không cho phép khóa/xóa trực tiếp ở màn Lịch làm việc**, mà yêu cầu chuyển sang xử lý theo chính sách Hủy lịch hẹn của PT ở `UC08` (để đảm bảo hoàn buổi hoặc đền bù `+1 buổi` cho hội viên).

---

## 2. Thẻ chức năng (4 thẻ)

Giao diện nằm ở `src/web-client/src/pages/Trainers.tsx` (Màn Lịch làm việc PT).

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SLT-01** | Đăng ký khung giờ rảnh & Tự động chia ca 60p + 15p đệm (`registerAvailability`) | Web: `pages/Trainers.tsx` (Form đăng ký giờ rảnh + Xem trước danh sách ca sẽ tạo) | Chưa có | API `POST /api/trainers/me/availability`: nhận `date` (hoặc danh sách ngày trong tuần), `startTime`, `endTime`; chạy thuật toán chia ca `60p + 15p buffer`, kiểm tra không trùng lặp, lưu bảng `WorkingSlot` | `TRAINER` |
| **SLT-02** | Xem lưới lịch làm việc tuần của PT (`WorkingSlot`) | Web: `pages/Trainers.tsx` (Lưới lịch tuần của PT & Admin) | Chưa có | API `GET /api/trainers/:id/slots` và `GET /api/trainers/me/slots?from=...&to=...`: trả về toàn bộ ca trong tuần (`OPEN`, `BOOKED`, `UNAVAILABLE`) kèm thông tin hội viên nếu ca đã `BOOKED` | `TRAINER` / `ADMIN` |
| **SLT-03** | Báo bận đột xuất trước 24h (`setUnavailableSlot`) & Mở lại ca | Web: `pages/Trainers.tsx` (Nút Báo bận / Mở lại trên từng ca) | Chưa có | API `PATCH /api/trainers/me/slots/:slotId/availability`: kiểm tra chính chủ PT, kiểm tra ca chưa `BOOKED` (`BR04`) và còn `>= 24 giờ` trước giờ bắt đầu (`BR03`), đổi giữa `OPEN` và `UNAVAILABLE` | `TRAINER` |
| **SLT-04** | Tra cứu danh sách ca trống `OPEN` để Hội viên đặt lịch (`getAvailableSlots`) | Mobile: `PtBookingPanel.tsx`<br>Web: `pages/PtBookings.tsx` | Chưa có | API `GET /api/trainers/:id/available-slots?date=YYYY-MM-DD`: chỉ trả về các ca đang `OPEN` và có `startTime > now` của PT đang `ACTIVE` để Quang (`UC08`) hiển thị cho Hội viên chọn | `MEMBER` / `ADMIN` / `TRAINER` |

---

## 3. Quy định phải làm đúng

**Thuật toán chia ca `60 phút + 15 phút đệm nghỉ` (`BR01`)**
- Viết hàm thuần (pure function) `generateWorkingSlots(dateStr, startHHmm, endHHmm)` có unit test kiểm tra:
  - Chuyển `startHHmm` và `endHHmm` sang số phút trong ngày (`startMin`, `endMin`).
  - Lặp với `cursor = startMin`: khi `cursor + 60 <= endMin`, tạo 1 slot `[cursor, cursor + 60]`, sau đó tăng `cursor += 75` (`60 phút tập + 15 phút nghỉ`).
  - Ví dụ bắt buộc phải chạy đúng:
    - Input `08:00` – `12:00` (`240 phút`) ➔ sinh đúng **3 ca**: `08:00–09:00`, `09:15–10:15`, `10:30–11:30` (dư `30 phút` cuối bỏ qua).
    - Input `14:00` – `16:15` (`135 phút`) ➔ sinh đúng **2 ca**: `14:00–15:00`, `15:15–16:15` (dư `0 phút`).
    - Input `08:00` – `08:45` (`45 phút`) ➔ trả lỗi `400 RANGE_TOO_SHORT`.

**Báo bận và Khóa ca (`BR03`, `BR04`)**
- **Không cho báo bận ca đã `BOOKED`:** Nếu `slot.status === "BOOKED"` ➔ trả lỗi `409 SLOT_ALREADY_BOOKED` (`"Ca này đã có hội viên đặt lịch. Vui lòng hủy lịch hẹn theo quy định nếu không thể đứng lớp."`).
- **Kiểm tra mốc 24 giờ (`BR03`):** Nếu `(slot.startTime.getTime() - Date.now()) < 24 * 3600 * 1000` ➔ trả lỗi `400 NOTICE_TOO_LATE` (`"Chỉ được báo bận hoặc thay đổi ca làm việc trước giờ bắt đầu tối thiểu 24 giờ."`).

**Chung**
- Lỗi trả đúng mã HTTP: `400` khung giờ `< 60 phút` hoặc báo bận `< 24h`, `403` không phải PT sở hữu lịch, `404` không tìm thấy ca, `409` trùng ca hoặc ca đã có hội viên đặt.
- Ghi `AuditLog` khi PT đăng ký lịch làm việc hoặc báo bận.

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Web PT / Admin — Màn Lịch làm việc PT (`src/web-client/src/pages/Trainers.tsx`):**
  - **Form Đăng ký khung giờ rảnh:** Khi PT chọn ngày và nhập `Từ giờ` (vd `08:00`) – `Đến giờ` (vd `12:00`), hiển thị ngay **bản xem trước (Preview)** trên giao diện danh sách các ca 60 phút + 15 phút đệm sẽ được tạo (`08:00–09:00`, `09:15–10:15`, `10:30–11:30`) trước khi PT bấm nút **"Lưu lịch làm việc"**.
  - **Bảng / Lưới lịch tuần:** Hiển thị rõ màu sắc 3 trạng thái của từng `WorkingSlot`:
    - `OPEN` (Trống — màu xanh lá, có nút **"Báo bận"** nếu còn `>= 24h`);
    - `BOOKED` (Đã có hội viên đặt — màu tím/vàng, hiển thị tên & mã hội viên);
    - `UNAVAILABLE` (Đã báo bận — màu xám, có nút **"Mở lại ca"** nếu còn `>= 24h`).

---

## 5. Cách làm

1. Làm trên nhánh `lieu` (cùng module `trainers/` với `UC06`).
2. **Database (`backend/prisma/schema.prisma`):**
   - Thêm enum `WorkingSlotStatus` (`OPEN`, `BOOKED`, `UNAVAILABLE`).
   - Thêm model `WorkingSlot`:
     - `id String @id @default(uuid()) @db.Uuid`
     - `trainerId String @db.Uuid` (liên kết `TrainerProfile`)
     - `workDate DateTime @db.Date`
     - `startTime DateTime @db.Timestamptz(3)`
     - `endTime DateTime @db.Timestamptz(3)`
     - `status WorkingSlotStatus @default(OPEN)`
     - `unavailableReason String?`
     - `@@unique([trainerId, startTime])`
   - Trong `backend/prisma/seed.ts`: tạo sẵn các `WorkingSlot` mẫu cho `trainer@fithub.vn` (`PT001`) ở ngày mai và 3 ngày tới (`08:00–09:00`, `09:15–10:15`, `10:30–11:30`...) để cả bạn, Quang (`UC08`) và Quyền (`UC17`) có sẵn ca làm việc để test ngay.
3. **Backend (`backend/src/modules/trainers/`):**
   - Viết các endpoint quản lý `WorkingSlot` trong `trainers.controller.ts` và `trainers.service.ts`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện Web với dữ liệu thật**:

1. Đăng nhập Web (`http://localhost:5173`) bằng tài khoản `trainer@fithub.vn`:
   - Chọn ngày (cách hôm nay `>= 2 ngày`), nhập khung giờ `08:00 – 12:00` ➔ màn hình Preview hiện đúng 3 ca (`08:00–09:00`, `09:15–10:15`, `10:30–11:30`) và thông báo bỏ qua 30 phút dư cuối.
   - Bấm **Lưu lịch làm việc** ➔ 3 ca xuất hiện trên lưới lịch tuần ở trạng thái `OPEN`.
   - Thử đăng ký tiếp `08:30 – 10:00` cùng ngày ➔ hệ thống chặn trùng lắp ca (`409`).
   - Bấm **Báo bận** vào 1 ca `OPEN` còn `> 24 giờ` (nhập lý do *"Bận họp chuyên môn"*) ➔ ca chuyển sang `UNAVAILABLE`.
   - Thử bấm **Báo bận** vào 1 ca cách hiện tại `< 24 giờ` hoặc ca đang `BOOKED` ➔ hệ thống hiện thông báo lỗi chặn đúng quy định.
2. Tải lại trang (F5) vẫn thấy đúng danh sách ca làm việc trong PostgreSQL.
3. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

**Bạn không phải chờ ai.** Ngược lại, **Quang (`UC08` - Đặt lịch hẹn PT) và Quyền (`UC17` - Báo cáo hiệu suất PT) đang chờ bạn**:
- Quang cần bảng `WorkingSlot` và API `GET /api/trainers/:id/available-slots` để Hội viên đặt lịch PT.
- Quyền cần tổng số `WorkingSlot` đã mở (`openedSlots`) để tính tỷ lệ lấp đầy lịch PT trong báo cáo `UC17`.
- Vì vậy bạn nên tạo bảng `WorkingSlot` trong `schema.prisma` và seed dữ liệu mẫu sớm nhất có thể.

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema & Seed** | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/seed.ts` | Thêm model `WorkingSlot` & enum `WorkingSlotStatus`; seed sẵn 6–9 ca mẫu cho `PT001` |
| **Shared Contracts** | `src/shared/src/index.ts` | Thêm `WorkingSlotDto`, `RegisterAvailabilityRequest`, `RegisterAvailabilityResponse`, `SetSlotAvailabilityRequest` |
| **Backend** | `src/backend/src/modules/trainers/` | Thêm các hàm chia ca 60p+15p và quản lý slot vào `trainers.controller.ts` & `trainers.service.ts` |
| **Web Client** | `src/web-client/src/pages/Trainers.tsx` | Form đăng ký khung giờ rảnh (có preview ca 60p+15p) + Lưới lịch tuần + Modal báo bận |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/trainers/`) | Web (`web-client/src/pages/Trainers.tsx`) |
| :--- | :--- | :--- | :--- |
| **SLT-01** | `RegisterAvailabilityRequest`, `RegisterAvailabilityResponse` | `POST /api/trainers/me/availability` (`registerAvailability` + `generateWorkingSlots`) | Form đăng ký giờ rảnh + Preview ca |
| **SLT-02** | `WorkingSlotDto` | `GET /api/trainers/me/slots`, `GET /api/trainers/:id/slots` | Lưới lịch làm việc tuần của PT |
| **SLT-03** | `SetSlotAvailabilityRequest` | `PATCH /api/trainers/me/slots/:slotId/availability` (`setUnavailableSlot`) | Nút Báo bận trước 24h / Mở lại ca |
| **SLT-04** | `WorkingSlotDto[]` | `GET /api/trainers/:id/available-slots` (`getAvailableSlots`) | Dùng cho màn Đặt lịch PT (`UC08`) |
