# Kế hoạch Fix Bug & Xử lý Edge Case — Nguyễn Hữu Quyền (`24120424`)

- **Phạm vi sở hữu:**
  - **PA4:** `UC01`, `UC02`, `UC03`, `UC04` + hạ tầng dùng chung & thành phần phụ trợ
  - **PA5 (Frontend):** `UC12`, `UC14`, `UC17`, `UC19`
- **Căn cứ:** `UC_AUDIT.md`, bộ quyết định liên nhóm ngày `05/12/2026`, và **chi tiết chốt thiết kế qua `/grill-me`**.

---

## Quyết định đã chốt

1. **UC01 & UC04 — Reset mật khẩu tại quầy:** Thêm nút **Đặt lại mật khẩu** trên Web `/members/:id`. Hệ thống tự sinh mật khẩu tạm ngẫu nhiên đủ chuẩn mạnh, hiển thị **1 lần** trên modal kèm nút Copy, đồng thời thu hồi session cũ, mở khóa đăng nhập (nếu bị khóa) và kích hoạt `PENDING_VERIFY` -> `ACTIVE`.
2. **UC04 & UC14 — Chỉnh sửa hồ sơ hội viên trên Mobile:** Thêm `GET/PATCH /api/members/me` cho phép hội viên tự xem & sửa **Họ tên, Ngày sinh, Giới tính, Địa chỉ** ngay trên thẻ `"Thông tin cá nhân"` tại màn `09_PROFILE`, kèm nút dẫn nhanh từ `ProgressRecoveryPanel` khi thiếu Ngày sinh/Giới tính.
3. **UC02 & UC17 — Quyền nền tảng & Báo cáo:** Chặn mọi tài khoản không phải `MEMBER` (`TRAINER`, `ADMIN`) khi đăng nhập `platform="MOBILE"` ngay tại `AuthService.login()` (`403 PLATFORM_FORBIDDEN`); trả `capabilities: ["REPORTS_VIEW"]` cho `ADMIN` trong `login` & `/api/auth/me`; Web `/reports/operations` bắt buộc kiểm tra `capabilities` và bổ sung nút **Xuất CSV** (UTF-8 BOM).
4. **UC03 — Mã Check-in thủ công 8 ký tự (60s):** Backend sinh thêm mã ngắn 8 ký tự in hoa không nhầm lẫn (`manualCode`, hiệu lực **60 giây / 1 phút**) song song với QR 20s; Mobile `03_QR_CODE` hiển thị mã kèm đếm ngược; Web `/check-in` hỗ trợ nhập tay mã 8 ký tự (hoặc dán chuỗi QR đầy đủ); làm rõ nhãn `"Lượt check-in tuần"` vs `"Buổi tập đã ghi tháng này"`.
5. **UC19 — `limitationCodes` & Lịch sử chat:** Modal Đổi bài trong `WorkoutLogPanel.tsx` tự điền sẵn `limitationCodes` từ `TrainingPlan` hiện tại (nếu có) và cho phép tick/bỏ tick 5 giới hạn vận động; `AssistantPanel` sẵn sàng nối lịch sử chat khi BE của **Quang** (`GET /api/ai/exercise-assistant/conversations/my`) hoàn tất.
6. **UC02 — Dọn UI & Dead code:** Bỏ chữ cứng `"· Ca Sáng"` trên topbar Web Admin; xóa `useAuth.ts` và `authStore.ts` không còn sử dụng.

> **Quy ước tiêu đề Jira trong file:** `[Tầng] UCxx — Mô tả ngắn` (copy trực tiếp vào Jira, chọn Issue Type `Bug` hoặc `Task`).

---

## Danh sách công việc cụ thể

### P0 — Bug hiển thị / Logic sai trực tiếp

1. **`[FE-Mobile] UC04 — Sửa badge trạng thái gói trên 09_PROFILE`**
   - **Vị trí:** `src/mobile-client/App.tsx`.
   - **Việc cần làm:** Ánh xạ đầy đủ mọi `MembershipStatus` (`ACTIVE`, `EXPIRED`, `FROZEN`, `SCHEDULED`, `PENDING_PAYMENT`, `CANCELLED`, `NONE`).

2. **`[BE + FE-Mobile] UC04 & UC14 — Thêm GET/PATCH /api/members/me & form sửa hồ sơ trên 09_PROFILE`**
   - **Vị trí:** `src/backend/src/modules/members/members.controller.ts` & `members.service.ts`, `src/mobile-client/App.tsx`, `src/mobile-client/src/ProgressRecoveryPanel.tsx`.
   - **Việc cần làm:** Cho phép hội viên tự sửa `displayName`, `dateOfBirth`, `gender`, `address` trên `09_PROFILE` qua `PATCH /api/members/me`; gắn nút mở nhanh sang `09_PROFILE` tại `ProgressRecoveryPanel` khi thiếu thông tin tính BMR/TDEE. *(Ghi chú: thông báo riêng khi `gender === "OTHER"` phối hợp thêm ở `progress.rules.ts` của Quang).*

3. **`[FE-Mobile] UC19 — Chọn limitationCodes khi đổi bài & làm rõ điều kiện đổi bài`**
   - **Vị trí:** `src/mobile-client/src/WorkoutLogPanel.tsx`, `src/mobile-client/src/AssistantPanel.tsx`.
   - **Việc cần làm:** Nạp sẵn `limitationCodes` từ lộ trình AI hiện tại (best-effort) + hiển thị danh sách chọn 5 giới hạn vận động trong modal Đổi bài; hiển thị rõ điều kiện khả dụng (buổi `IN_PROGRESS`, bài từ catalog UC12, chưa hoàn thành). Chờ API `conversations/my` từ **Quang** để nối tải lại lịch sử chat cho `AssistantPanel`.

---

### P1 — Thiếu sót nghiệp vụ & phân quyền

4. **`[BE + FE-Web] UC01 & UC04 — Admin đặt lại / cấp mật khẩu tạm ngẫu nhiên trên Web /members/:id`**
   - **Vị trí:** `src/backend/src/modules/members/members.controller.ts` & `members.service.ts`, `src/web-client/src/pages/Members.tsx`.
   - **Ghi chú UC01:** Luồng tự đăng ký trên Mobile đã chuyển sang Họ tên + SĐT 10 số + Email không bắt buộc + mật khẩu mạnh + kích hoạt `ACTIVE` ngay (bỏ OTP).
   - **Việc cần làm:** Thêm `POST /api/members/:id/reset-password` (chỉ `ADMIN`): tự sinh mật khẩu tạm ngẫu nhiên đạt chuẩn `STRONG_PASSWORD_REGEX`, hash lưu DB, thu hồi session cũ, xóa khóa đăng nhập, kích hoạt `PENDING_VERIFY` -> `ACTIVE`, ghi `AuditLog`, và trả mật khẩu tạm **1 lần** lên modal copy tại Web `/members/:id`.

5. **`[BE + FE-Web] UC02 & UC17 — Chặn TRAINER trên Mobile từ backend, trả capabilities & xuất CSV báo cáo`**
   - **Vị trí:** `src/backend/src/modules/auth/auth.service.ts`, `src/shared/src/index.ts`, `src/web-client/src/App.tsx`, `src/web-client/src/pages/OperationsReport.tsx`.
   - **Việc cần làm:** Chặn `user.role !== "MEMBER"` khi `platform === "MOBILE"` tại `AuthService.login()`; trả `capabilities: ["REPORTS_VIEW"]` cho `ADMIN`; kiểm tra bắt buộc tại Web và thêm nút **Xuất CSV** (UTF-8 BOM) cho bảng/chuỗi số liệu báo cáo vận hành.

6. **`[BE + FE-Web + FE-Mobile] UC03 — Mã Check-in thủ công 8 ký tự (60s) trên Web & Mobile + làm rõ nhãn thống kê`**
   - **Vị trí:** `src/backend/prisma/schema.prisma`, `src/backend/src/modules/check-ins/check-ins.service.ts`, `src/web-client/src/pages/CheckIn.tsx`, `src/mobile-client/src/CheckInPanel.tsx`, `src/mobile-client/src/HomePanel.tsx`, `src/mobile-client/App.tsx`.
   - **Việc cần làm:** Sinh `manualCode` 8 ký tự (hiệu lực 60 giây) khi phát QR; hiển thị mã & đếm ngược trên Mobile `03_QR_CODE`; thêm ô nhập tay mã 8 ký tự / chuỗi QR trên Web `/check-in`; đổi nhãn `"Lượt check-in tuần"` vs `"Buổi tập đã ghi tháng này"`; ghi nhận `CHECKIN_SIGNING_SECRET` trong `.env.example`.

---

### P2 — Dọn code thừa & hoàn thiện UI

7. **`[Chore] UC02 — Bỏ hardcode "Ca Sáng", dọn dead code useAuth.ts và authStore.ts`**
   - **Vị trí:** `src/web-client/src/App.tsx`, `src/web-client/src/hooks/`, `src/mobile-client/src/store/`.
   - **Việc cần làm:** Bỏ chữ cứng `"· Ca Sáng"` trên topbar Web Admin; xóa `useAuth.ts` và `authStore.ts` không còn sử dụng.
