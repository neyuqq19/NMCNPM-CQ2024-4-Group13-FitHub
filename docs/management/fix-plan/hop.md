# Kế hoạch Fix Bug & Xử lý Edge Case — Trịnh Văn Hợp

- **Phạm vi sở hữu:**
  - **PA4:** `UC05`, `UC10`
  - **PA5 (Backend):** `UC09`, `UC11`, `UC17`
- **Căn cứ:** `UC_AUDIT.md` và **bộ quyết định thống nhất liên nhóm ngày 05/12/2026**.

---

## Quyết định đã chốt liên nhóm (liên quan phần của Hợp)

1. **UC05 & UC16:** Sửa bug `accessWindowSnapshot` khi đăng ký gói; nối gọi `scheduleMembershipExpiryReminders()` (khi tạo/kích hoạt gói) và `pauseRemindersOnFreeze()` (khi bảo lưu) cùng **Trí**.
2. **UC09 (Hướng A):** Mở API tra cứu hoa hồng PT `CommissionAccrual` (`GET /api/commissions/my` cho PT và `GET /api/commissions` cho Admin) để **Liệu** làm màn hình xem.
3. **UC10/UC11 (Hướng A):** Mở API từ chối phiếu sự cố (`REJECTED`), phân trang danh sách thiết bị `GET /api/equipments`, và trả đủ thông tin thiết bị trong list/detail sự cố để **Liệu** bỏ fetch N+1 trên `IncidentInbox.tsx`.
4. **UC17:** Giữ `INSUFFICIENT_HISTORY` minh bạch cho 5/9 chỉ số thiếu nguồn lịch sử cũ (không thêm bảng refund/history mới); phối hợp **Quyền** chuẩn hóa `capabilities` (`REPORTS_VIEW`).

> **Quy ước tiêu đề Jira trong file:** `[Tầng] UCxx — Mô tả ngắn` (copy trực tiếp vào Jira, chọn Issue Type `Bug` hoặc `Task`).

---

## Danh sách công việc cụ thể

### P0 — Bug lỗi nghiệp vụ nghiêm trọng

1. **`[BE] UC05 — Sửa lỗi thiếu accessWindowSnapshot khi đăng ký gói tập`**
   - **Vị trí:** `src/backend/src/modules/sales/sales.service.ts` (`SalesService.registerFor()`, dòng 280–296).
   - **Việc cần làm:**
     - Truyền `accessWindowSnapshot: pack.accessWindow` trong `tx.membership.create(...)` (và rà soát đồng bộ cả luồng `grant-paid-order.ts` cùng **Quang**).
     - Viết test chứng minh đăng ký gói `OFF_PEAK` lưu đúng `accessWindowSnapshot === "OFF_PEAK"` và bị chặn check-in ngoài khung giờ.

2. **`[BE] UC05 & UC16 — Gọi scheduleMembershipExpiryReminders & pauseRemindersOnFreeze`**
   - **Vị trí:** `src/backend/src/modules/sales/sales.service.ts`, `src/backend/src/modules/memberships/memberships.service.ts`.
   - **Việc cần làm:**
     - Khi kích hoạt gói thu tiền mặt (`confirm`) tạo gói `ACTIVE` hoặc `SCHEDULED`, gọi `NotificationsService.scheduleMembershipExpiryReminders(membership.id)` (phối hợp **Trí**).
     - Khi gọi `POST /api/memberships/:id/freeze`, gọi `NotificationsService.pauseRemindersOnFreeze(membership.id, newEndDate)` (bắt lỗi bằng `Logger.warn` để không làm rollback bảo lưu nếu reminder lỗi).

---

### P1 — Thiếu sót tính năng & API bàn giao (Hướng A)

3. **`[BE] UC09 — Bổ sung API tra cứu hoa hồng PT (CommissionAccrual) & cảnh báo secret`**
   - **Vị trí:** `src/backend/src/modules/pa5/pa5.module.ts`, `src/backend/src/modules/pa5/completion.service.ts` (hoặc service mới `commissions.service.ts`), `src/shared/src/pa5.ts`.
   - **Việc cần làm:**
     - Tạo `GET /api/commissions/my` (`TRAINER`, có phân trang/lọc theo tháng hoặc khoảng ngày, trả tổng tiền & danh sách buổi) và `GET /api/commissions` (`ADMIN`, lọc thêm theo `trainerId`).
     - In `Logger.warn` rõ ràng khi `PT_COMPLETION_SECRET` dùng fallback ở môi trường dev.

4. **`[BE] UC10 & UC11 — Thêm API từ chối sự cố (REJECTED), phân trang thiết bị & kiểm tra Outbox FCM`**
   - **Vị trí:** `src/backend/src/modules/equipments/equipments.controller.ts` & `equipments.service.ts`, `src/backend/src/modules/pa5/incidents.service.ts`, `src/backend/src/modules/pa5/incident-notices.service.ts`.
   - **Việc cần làm:**
     - Thêm endpoint từ chối phiếu sự cố (`POST /api/incidents/:id/reject` hoặc trên `equipments`), chỉ `ADMIN`, yêu cầu lý do từ chối; nếu thiết bị không còn phiếu `OPEN` nào khác thì khôi phục thiết bị về `OPERATIONAL`, ghi `EquipmentHistory` và `AuditLog`.
     - Thêm phân trang tùy chọn `page`/`pageSize` cho `GET /api/equipments` (giữ tương thích dữ liệu mặc định) và đảm bảo `GET /api/incidents` trả sẵn `equipmentCode` + `equipmentName` để `IncidentInbox.tsx` không phải gọi N+1.
     - Thống nhất tạo `IncidentNotice` khi Admin báo hỏng qua `POST /api/equipments/:id/incidents` (nếu phù hợp) hoặc ghi rõ quy tắc phân biệt.
     - Chạy thử outbox với `INCIDENT_OUTBOX_ENABLED=true` và `FIREBASE_SERVICE_ACCOUNT_PATH` để kiểm chứng gửi FCM thật cho tài khoản `ADMIN` có `PushDevice`.

5. **`[BE] UC17 — Kiểm soát quyền REPORTS_VIEW server-side & giữ minh bạch INSUFFICIENT_HISTORY`**
   - **Vị trí:** `src/backend/src/modules/pa5/reports.service.ts`, `pa5.module.ts`.
   - **Việc cần làm:**
     - Bảo đảm `GET /api/reports/operations` kiểm tra quyền tương ứng capability `REPORTS_VIEW` (phối hợp **Quyền** gắn `capabilities` vào session).
     - Giữ nguyên 5/9 chỉ số thiếu nguồn lịch sử (`refundedVnd`, `netCollectedVnd`, `ptUtilization`, `churn`, `retention`) ở trạng thái `INSUFFICIENT_HISTORY` kèm lý do rõ ràng, không suy diễn dữ liệu.

---

## Phối hợp liên thành viên
- **Với Trí (UC05/UC16):** Nối hàm lập/dời lịch nhắc hạn gói trong `SalesService` và `MembershipsService`.
- **Với Liệu (UC09/UC10/UC11):** Bàn giao DTO/API cho màn hình hoa hồng PT, nút từ chối phiếu `REJECTED` và payload thiết bị trong `GET /api/incidents`.
- **Với Quyền (UC17):** Thống nhất capability `REPORTS_VIEW`.
