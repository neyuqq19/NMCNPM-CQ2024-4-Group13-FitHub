# Kế hoạch Fix Bug & Xử lý Edge Case — Võ Nhật Liệu (`24120366`)

- **Phạm vi sở hữu:**
  - **PA4:** `UC06`, `UC07`
  - **PA5 (Frontend):** `UC09`, `UC11`, `UC18` *(và bổ sung UI Web `UC08` Admin đặt lịch hộ)*
- **Căn cứ:** `UC_AUDIT.md` và **bộ quyết định thống nhất liên nhóm ngày 05/12/2026**.

---

## Quyết định đã chốt liên nhóm (liên quan phần của Liệu)

1. **UC09 (Hướng A):** **Hợp** mở API đọc hoa hồng PT (`CommissionAccrual`); **Liệu** thêm giao diện xem thống kê/lịch sử hoa hồng buổi tập trên Web.
2. **UC10/UC11 (Hướng A):** Sửa triệt để lỗi gọi API N+1 trên `IncidentInbox.tsx`, thêm thao tác xử lý/từ chối phiếu (`REJECTED` do **Hợp** mở API) và mục theo dõi/gửi thông báo sự cố Admin (`INCIDENT_NOTICE`).
3. **UC08:** Thêm form **Admin đặt lịch PT hộ hội viên** trên trang `/pt-bookings` (dùng API `POST /api/appointments` của **Quang**).
4. **UC18 -> UC13:** Thêm nút tạo nhanh buổi tập từ một ngày trong `TrainingPlanPanel` sang `WorkoutLogPanel` (phối hợp **Trí**).

> **Quy ước tiêu đề Jira trong file:** `[Tầng] UCxx — Mô tả ngắn` (copy trực tiếp vào Jira, chọn Issue Type `Bug` hoặc `Task`).

---

## Danh sách công việc cụ thể

### P1 — Lỗi UX, N+1 API & tính năng cần hoàn thiện (Hướng A)

1. **`[FE-Web] UC11 — Khắc phục N+1 trên IncidentInbox.tsx & thêm thao tác xử lý / từ chối / thông báo`**
   - **Vị trí:** `src/web-client/src/pages/IncidentInbox.tsx`, `src/web-client/src/services/api.service.ts`.
   - **Việc cần làm:**
     - Bỏ vòng lặp gọi `apiService.getEquipment(id)` cho từng phiếu sự cố; dùng trực tiếp thông tin thiết bị từ API list `GET /api/incidents` (phối hợp **Hợp**) hoặc cache theo `equipmentId`.
     - Trong trang/chi tiết phiếu sự cố, thêm nút chuyển nhanh sang xử lý bảo trì hoặc nút **Từ chối phiếu (`REJECTED`)** gọi API mới của **Hợp** kèm nhập lý do.
     - Kết nối 2 endpoint `/api/incidents/notifications` và `/api/incidents/notifications/dispatch` để Admin xem trạng thái gửi thông báo sự cố và bấm dispatch thủ công khi cần.

2. **`[FE-Web + FE-Mobile] UC09 — Hiển thị rõ điều kiện phát/xác nhận QR & thêm màn hình xem hoa hồng PT`**
   - **Vị trí:** `src/web-client/src/pages/PtBookings.tsx` (`TrainerCompletionQr`), `src/mobile-client/src/PtBookingPanel.tsx` (`CompletionCode`), `src/web-client/src/pages/Trainers.tsx` (hoặc tab hoa hồng trên `/pt-bookings`).
   - **Việc cần làm:**
     - Hiển thị rõ lý do/mốc giờ đủ điều kiện phát QR (`slot.endTime <= now`, đủ 60 phút) ngay trên thẻ lịch hẹn thay vì chỉ báo lỗi khi bấm.
     - Tích hợp API `GET /api/commissions/my` (cho PT xem thu nhập buổi dạy) và `GET /api/commissions` (cho Admin xem tổng hợp hoa hồng các PT).

3. **`[BE + FE-Web] UC06 — Giữ dữ liệu khi VERSION_CONFLICT, preview ảnh & tạo tài khoản PT từ Web Admin`**
   - **Vị trí:** `src/web-client/src/pages/Trainers.tsx`, `src/backend/src/modules/trainers/trainers.controller.ts` & `trainers.service.ts`.
   - **Việc cần làm:**
     - Khi xảy ra `VERSION_CONFLICT`, giữ nguyên các trường người dùng đang sửa trong state tạm/cho phép đối chiếu trước khi ghi đè bằng dữ liệu tải lại, không khóa trắng form làm mất công nhập.
     - Thêm preview ảnh cho `avatarUrl` / `credentialUrl` kèm fallback khi ảnh lỗi.
     - Bổ sung modal + API cho `ADMIN` tạo tài khoản PT mới (`role: "TRAINER"` + `TrainerProfile`) ngay trên Web `/trainers`.

4. **`[BE + FE-Web] UC07 — Cảnh báo ON_LEAVE trên lịch tuần & cho Admin sửa lịch hộ PT`**
   - **Vị trí:** `src/web-client/src/pages/TrainerSchedule.tsx`, `src/backend/src/modules/trainers/working-slots.service.ts`.
   - **Việc cần làm:**
     - Hiển thị banner/nhãn cảnh báo rõ trên `/trainers/schedule` khi PT có `workStatus === "ON_LEAVE"` rằng các ca `OPEN` hiện có đang tạm khóa đặt mới.
     - Cho phép `ADMIN` tạo mới / đóng / xóa ca hộ PT trên `/trainers/schedule` khi PT nghỉ đột xuất.

5. **`[FE-Web] UC08 — Bổ sung form Admin đặt lịch PT hộ hội viên trên Web`**
   - **Vị trí:** `src/web-client/src/pages/PtBookings.tsx`.
   - **Việc cần làm:** Thêm nút/modal `"Đặt lịch hộ hội viên"` trên `/pt-bookings` (chọn hội viên -> chọn PT -> chọn `WorkingSlot` trống -> gọi `POST /api/appointments`), cập nhật bảng lịch theo API phân trang mới của **Quang**.

---

### P2 — Liên kết trải nghiệm Mobile AI <-> Nhật ký tập

6. **`[FE-Mobile] UC18 — Thêm nút bắt đầu buổi tập từ ngày trong lộ trình AI`**
   - **Vị trí:** `src/mobile-client/src/TrainingPlanPanel.tsx`, `src/mobile-client/App.tsx`.
   - **Việc cần làm:** Thêm nút `"Tập theo ngày này"` trên từng ngày trong `TrainingPlan` đã áp dụng, chuyển sang màn `10_WORKOUT_LOG` (`WorkoutLogPanel.tsx`) và điền sẵn danh sách bài tập của ngày đó (phối hợp **Trí**).

---

## Phối hợp liên thành viên
- **Với Hợp (UC09, UC10/UC11):** Nhận API `GET /api/commissions*`, API `REJECTED`, và field thiết bị trong `GET /api/incidents`.
- **Với Quang (UC08):** Nhận API `GET /api/appointments` phân trang và payload `ADMIN` đặt lịch hộ.
- **Với Trí (UC18 <-> UC13):** Thống nhất định dạng dữ liệu truyền từ `TrainingPlanPanel` sang `WorkoutLogPanel`.
