# Kế hoạch Fix Bug & Xử lý Edge Case — Nguyễn Trần Minh Trí (`24120461`)

- **Phạm vi sở hữu:**
  - **PA4:** `UC13`, `UC16` + UI Mobile xem/bảo lưu gói (`02_MY_PACKAGE`) & Trang chủ
  - **QA / Kiểm thử chéo (PA4 & PA5):** Kiểm thử toàn diện & tổng hợp báo cáo nghiệm thu
- **Căn cứ:** `UC_AUDIT.md` và **bộ quyết định thống nhất liên nhóm ngày 05/12/2026**.

---

## Quyết định đã chốt liên nhóm (liên quan phần của Trí)

1. **UC05 & UC16:** Kích hoạt đầy đủ luồng nhắc hạn gói `7d/3d` (`scheduleMembershipExpiryReminders` khi mua/gia hạn gói ở **Hợp** & **Quang**; `pauseRemindersOnFreeze` khi bảo lưu); thêm **scheduler nền tự chạy `processDueReminders()`** (bật qua biến env); mở giao diện Mobile chọn bảo lưu **7–30 ngày** + xem lịch sử `/freezes`.
2. **UC13 -> UC14:** Sửa `WorkoutLogPanel.tsx` luôn gửi `performedAt` hợp lệ khi buổi tập `COMPLETED` để heatmap phục hồi cơ UC14 hoạt động chính xác.
3. **UC18 -> UC13:** Tiếp nhận dữ liệu ngày tập từ `TrainingPlanPanel.tsx` (**Liệu**) để khởi tạo nhanh buổi tập trong `WorkoutLogPanel.tsx`.

> **Quy ước tiêu đề Jira trong file:** `[Tầng] UCxx — Mô tả ngắn` (copy trực tiếp vào Jira, chọn Issue Type `Bug` hoặc `Task`).

---

## Danh sách công việc cụ thể

### P0 — Bug lỗi nghiệp vụ nghiêm trọng

1. **`[BE] UC16 — Khôi phục nhắc hạn gói 7d/3d & thêm scheduler tự chạy processDueReminders()`**
   - **Vị trí:** `src/backend/src/modules/notifications/notifications.service.ts`, `notifications.module.ts`, `src/backend/.env.example`.
   - **Việc cần làm:**
     - Phối hợp với **Hợp** (`SalesService`, `MembershipsService`) và **Quang** (`grant-paid-order.ts`) để gọi `scheduleMembershipExpiryReminders(membershipId)` khi kích hoạt/tạo gói và `pauseRemindersOnFreeze(membershipId, newEndDate)` khi bảo lưu.
     - Bổ sung scheduler interval tự chạy `processDueReminders()` (`OnModuleInit`/`OnModuleDestroy`, điều khiển bằng biến môi trường ví dụ `REMINDER_DISPATCH_ENABLED=false` mặc định để không ảnh hưởng test unit/integration, bật `true` khi chạy dev/demo).
     - Viết test tích hợp đầu-cuối kiểm chứng: kích hoạt gói -> tự sinh reminder `7d/3d` -> bảo lưu -> dời ngày nhắc lịch -> đến hạn tự đẩy notification.

2. **`[FE-Mobile] UC13 — Sửa lỗi gửi performedAt: null trong WorkoutLogPanel.tsx`**
   - **Vị trí:** `src/mobile-client/src/WorkoutLogPanel.tsx` (khoảng dòng 544–550).
   - **Việc cần làm:** Khi lưu buổi tập với `status === "COMPLETED"`, luôn gán `performedAt` chuẩn ISO theo ngày `performedOn` (nếu là hôm nay lấy giờ hiện tại; nếu ghi bù ngày trước lấy giờ hợp lệ trong ngày đó theo múi giờ `+07:00`, hoặc cho chọn giờ). Test chéo với `ProgressRecoveryPanel` (UC14) để xác nhận heatmap hiển thị đúng `RED`/`YELLOW`/`GREEN`.

---

### P1 — Lỗi nuốt lỗi UI, hardcode & UX Mobile

3. **`[FE-Mobile] UC16 — Không nuốt lỗi ở HomePanel.tsx & NotificationInboxPanel.tsx`**
   - **Vị trí:** `src/mobile-client/src/HomePanel.tsx` (dòng 79–81), `src/mobile-client/src/NotificationInboxPanel.tsx` (dòng 87–89).
   - **Việc cần làm:**
     - Khi `markNotificationRead` lỗi, hiển thị banner/alert lỗi rõ ràng và hoàn lại trạng thái chưa đọc của thông báo đó.
     - Trên `HomePanel.tsx`, tránh gán badge thông báo về `0` khi API lỗi; giữ giá trị hoặc đánh dấu chưa tải được để thử lại khi focus màn hình.

4. **`[FE-Mobile] UC05 — Bỏ hardcode bảo lưu 7 ngày, chọn 7–30 ngày & hiển thị lịch sử bảo lưu`**
   - **Vị trí:** `src/mobile-client/App.tsx` (dòng 349, 393–395, 839–848).
   - **Việc cần làm:**
     - Thay nút bấm cố định `days: 7` bằng modal/form cho hội viên chọn số ngày bảo lưu (`7–30` ngày), chọn ngày bắt đầu (`startsOn`) và nhập lý do.
     - Gọi `GET /api/memberships/:id/freezes` để hiển thị lịch sử các đợt bảo lưu của gói hiện tại.
     - Bỏ `catch {}` nuốt lỗi im lặng ở `loadMyPackageData` và `getMyWorkouts` — hiển thị thông báo lỗi + nút `"Thử lại"`.

5. **`[FE-Mobile] UC13 — Thay ô nhập ngày tập dạng text & nhận bài từ Lộ trình AI (UC18)`**
   - **Vị trí:** `src/mobile-client/src/WorkoutLogPanel.tsx`.
   - **Việc cần làm:**
     - Thêm preset chọn nhanh (`Hôm nay`, `Hôm qua`) / bộ chọn ngày thay vì bắt người dùng gõ tay `YYYY-MM-DD`.
     - Nhận prop danh sách bài tập khởi tạo từ `TrainingPlanPanel.tsx` (**Liệu**) để mở nhanh buổi tập `IN_PROGRESS` theo lộ trình AI.

---

### P2 — QA & Nghiệm thu thực tế toàn hệ thống

6. **`[QA] Toàn dự án — Kiểm thử Push FCM thật trên APK Android & chạy hồi quy toàn repo`**
   - **Việc cần làm:**
     - Test bắn Push Notification thật (UC16 & UC11) qua `fithub-firebase-adminsdk.json` lên APK build EAS (`vn.fithub.mobile`): xác minh nhận thông báo khi app mở/tắt và nhấn vào thông báo mở đúng màn hình (`02_MY_PACKAGE`, `10_TRAINERS`, `11_NOTIFICATIONS`).
     - Test toàn bộ các thay đổi mới sau khi các thành viên fix xong: UC01 đăng ký bằng SĐT mới (không OTP), UC05 gói `OFF_PEAK`, UC09 hoa hồng, UC10/11 từ chối sự cố, UC14 tự sửa ngày sinh/giới tính, UC19 lưu lịch sử chat AI.
     - Chạy lại trọn bộ lệnh kiểm thử (`typecheck`, `build`, `db:test`, `test:e2e`, `test:mobile`) và lập báo cáo kiểm thử cuối kỳ.

---

## Phối hợp liên thành viên
- **Với Hợp (UC05/UC16):** Chốt điểm gọi `scheduleMembershipExpiryReminders` và `pauseRemindersOnFreeze`.
- **Với Quang (UC15/UC16 & UC13/UC14):** Chốt gọi nhắc hạn gói sau VNPay thành công và format `performedAt` khi ghi bù ngày.
- **Với Liệu (UC13 <-> UC18):** Nhận danh sách bài tập từ `TrainingPlanPanel` sang `WorkoutLogPanel`.
