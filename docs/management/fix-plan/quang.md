# Kế hoạch Fix Bug & Xử lý Edge Case — Trương Minh Quang (`24120415`)

- **Phạm vi sở hữu:**
  - **PA4:** `UC08`, `UC15`
  - **PA5 (Backend):** `UC12`, `UC14`, `UC18`, `UC19`
- **Căn cứ:** `UC_AUDIT.md` và **bộ quyết định thống nhất liên nhóm ngày 05/12/2026**.

---

## Quyết định đã chốt liên nhóm (liên quan phần của Quang)

1. **UC19:** Lưu lịch sử tin nhắn `AiConversation` trong PostgreSQL + mở API tải lại hội thoại + nâng cấp `AssistantService.chat()` lọc bài tập liên quan theo từ khóa câu hỏi thay vì `take: 30` theo chữ cái.
2. **UC14:** Mở rộng `PUT /api/progress/my/body-metrics` cho phép hội viên tự cập nhật `dateOfBirth` và `gender` từ Mobile; nếu `gender === "OTHER"`, trả lý do rõ ràng thay vì xếp vào `missingInputs`.
3. **UC08 & UC15:** Thêm phân trang + bỏ nuốt lỗi log cho `UC08` (hỗ trợ Liệu làm form Admin đặt lịch hộ trên Web); tự xử lý đơn VNPay `PENDING` quá hạn, thêm `returnUrl` cấu hình được cho Mobile, giữ Hóa đơn `SIMULATED` (nhưng đầy đủ thông tin biên nhận) cho `UC15`.
4. **UC16 <-> UC15:** Phối hợp **Trí** gọi `scheduleMembershipExpiryReminders()` sau khi `grant-paid-order.ts` kích hoạt gói qua VNPay thành công.

> **Quy ước tiêu đề Jira trong file:** `[Tầng] UCxx — Mô tả ngắn` (copy trực tiếp vào Jira, chọn Issue Type `Bug` hoặc `Task`).

---

## Danh sách công việc cụ thể

### P1 — Thiếu sót trọng tâm & Edge Case nghiệp vụ

1. **`[BE] UC19 — Lưu lịch sử chat AiConversation & tìm bài tập theo từ khóa (RAG)`**
   - **Vị trí:** `src/backend/prisma/schema.prisma`, `src/backend/src/modules/ai/exercise-assistant/assistant.service.ts` & `assistant.controller.ts`, `src/shared/src/index.ts`.
   - **Việc cần làm:**
     - Tạo migration bổ sung bảng lưu tin nhắn (ví dụ `AiMessage` liên kết `AiConversation`) để lưu cặp `USER`/`ASSISTANT` khi gọi `chat`.
     - Thêm endpoint `GET /api/ai/exercise-assistant/conversations/my` trả về hội thoại/lịch sử gần nhất của hội viên cho **Quyền** hiển thị trên Mobile.
     - Trong `AssistantService.chat()`, tách từ khóa từ câu hỏi (tên bài, nhóm cơ, dụng cụ) để truy vấn các bài tập liên quan trước khi tổng hợp prompt cho Gemini (không chỉ `take: 30` theo `name: "asc"`).

2. **`[BE] UC14 — Cho phép sửa dateOfBirth & gender qua Mobile + chuẩn hóa thông báo gender = OTHER`**
   - **Vị trí:** `src/backend/src/modules/progress/progress.service.ts`, `progress.rules.ts`, `src/shared/src/index.ts`.
   - **Việc cần làm:**
     - Cho phép truyền tùy chọn `dateOfBirth` và `gender` (`MALE` | `FEMALE` | `OTHER`) trong `PUT /api/progress/my/body-metrics` với validation ngày hợp lệ.
     - Trong `progress.rules.ts` (dòng 265), tách `gender === "OTHER"` khỏi `missingInputs` sang thông điệp giải thích rõ công thức Mifflin-St Jeor hiện chỉ hỗ trợ tính BMR/TDEE cho `MALE` và `FEMALE`.

3. **`[BE] UC08 — Thêm phân trang list/listMine, ghi log reminder & tự chốt NO_SHOW quá hạn`**
   - **Vị trí:** `src/backend/src/modules/pt-bookings/pt-bookings.service.ts` (dòng 301 & 605), `pt-bookings.controller.ts`.
   - **Việc cần làm:**
     - Bổ sung tham số `page` / `pageSize` (và `total`) cho `GET /api/appointments` và `GET /api/appointments/my` thay cho giới hạn cứng `take: 200` / `100`.
     - Thay `try { ... } catch {}` khi lập/hủy `Reminder` bằng `this.logger.warn(...)` (giữ nguyên không làm rollback giao dịch đặt/hủy lịch).
     - Bổ sung cơ chế/endpoint dọn hoặc đánh dấu các lịch `CONFIRMED` đã quá giờ kết thúc mà chưa xác nhận (hỗ trợ Admin `verify-no-show` thuận tiện hơn) và kiểm tra lại luồng `ADMIN` đặt lịch hộ cho **Liệu** gắn lên Web `/pt-bookings`.

4. **`[BE] UC15 & UC16 — Xử lý đơn VNPay quá hạn PENDING, cấu hình returnUrl & nối nhắc hạn gói`**
   - **Vị trí:** `src/backend/src/modules/payments/payments.service.ts`, `vnpay.adapter.ts`, `src/backend/src/modules/sales/grant-paid-order.ts`.
   - **Việc cần làm:**
     - Tự động xử lý/đóng các đơn VNPay `PENDING` đã quá `vnpExpiresAt <= now` khi hội viên mở danh sách/chi tiết hoặc tạo thanh toán mới để không bị kẹt đơn.
     - Hỗ trợ biến cấu hình `VNPAY_RETURN_URL` / tham số `returnTarget=MOBILE` để Mobile APK mở được link trả về phù hợp sau khi thanh toán.
     - Giữ `InvoiceAdapter` ở mức `SIMULATED` (`pdfUrl: null`) nhưng kiểm tra trả đủ chi tiết biên nhận (số hóa đơn, ngày phát hành, số tiền, tên gói).
     - Phối hợp **Trí** gọi `NotificationsService.scheduleMembershipExpiryReminders(membership.id)` trong `grant-paid-order.ts` khi đơn VNPay được thanh toán thành công (và kiểm tra bảo toàn `accessWindowSnapshot: pack.accessWindow` cùng **Hợp**).

---

### P2 — Bền vững hệ thống & Dọn dẹp

5. **`[BE] UC18 — Dọn TrainingPlanDraft hết hạn & gia cố AiRateLimiter`**
   - **Vị trí:** `src/backend/src/modules/ai/training-plans/training-plans.service.ts`, `src/backend/src/modules/ai/ai-rate-limiter.ts`.
   - **Việc cần làm:** Gọi dọn `cleanupExpiredDrafts()` định kỳ (hoặc lazy cleanup khi tạo draft mới); xem xét lưu đếm rate limit an toàn hoặc ghi rõ phạm vi single-instance.

6. **`[Chore] UC12 — Đảm bảo seed bài tập phong phú (và CRUD quản trị nếu kịp)`**
   - **Vị trí:** `src/backend/prisma/seed-uc12.ts`, `src/backend/src/modules/exercises/`.
   - **Việc cần làm:** Rà soát `seed-uc12.ts` đủ bài tập các nhóm cơ/dụng cụ chuẩn; bổ sung CRUD cho `ADMIN` nếu còn thời gian.

---

## Phối hợp liên thành viên
- **Với Quyền (UC14, UC19):** Chốt DTO cập nhật `dateOfBirth`/`gender` và response `GET /api/ai/exercise-assistant/conversations/my`.
- **Với Trí (UC15/UC16):** Nối `scheduleMembershipExpiryReminders` sau khi thanh toán VNPay thành công.
- **Với Hợp (UC05/UC15):** Rà soát `grant-paid-order.ts` giữ nguyên `accessWindowSnapshot`.
- **Với Liệu (UC08):** Xác nhận payload `POST /api/appointments` cho chế độ Admin đặt lịch hộ.
