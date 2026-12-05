# Tổng hợp Sửa lỗi & Hoàn thiện Backend — Trương Minh Quang (`24120420`)

- **Phạm vi:** PA4 (`UC08`, `UC15`) & PA5 Backend (`UC12`, `UC14`, `UC18`, `UC19`) theo kế hoạch `quang.md`.
- **Trạng thái kiểm thử:** Đã pass `typecheck`, `build`, toàn bộ suite `npm test`, `vnpay.crypto.test.ts`, và `uc15-payments.test.ts` (`18/18` pass).

---

## 1. Các hạng mục đã sửa & mục đích

| Hạng mục | Nội dung đã sửa | Mục đích | File liên quan |
|---|---|---|---|
| **UC19** (P1) | • Tạo bảng `AiMessage` + enum `AiMessageRole` (`USER` \| `ASSISTANT`) và migration `202612050001_uc19_ai_messages`.<br>• Nâng cấp `AssistantService.chat()` lọc top 30 bài tập `ACTIVE` theo từ khóa câu hỏi (tên, mã, nhóm cơ, dụng cụ tiếng Việt/Anh).<br>• Lưu cặp tin nhắn `USER`/`ASSISTANT`, kiểm tra idempotency theo `(memberId, requestId)` (kèm khóa `MemberProfile ... FOR UPDATE` chống ghi đúp khi gửi đồng thời; khác nội dung trả `409 IDEMPOTENCY_KEY_REUSED`).<br>• Thêm `GET /api/ai/exercise-assistant/conversations/my`. | Lưu lịch sử hội thoại bền vững trong PostgreSQL, chống retry/race-condition tạo tin nhắn trùng, giúp Mobile tải lại đoạn chat và AI trả lời đúng bài tập liên quan. | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/migrations/202612050001_uc19_ai_messages/migration.sql`<br>`src/backend/src/modules/ai/exercise-assistant/assistant.service.ts`<br>`assistant.controller.ts`<br>`src/shared/src/index.ts` |
| **UC14** (P1) | • Cho phép truyền tùy chọn `dateOfBirth` (`YYYY-MM-DD`) và `gender` (`MALE` \| `FEMALE` \| `OTHER`) trong `PUT /api/progress/my/body-metrics` với validation ngày hợp lệ.<br>• Tách `gender === "OTHER"` khỏi `missingInputs`, trả về `bmrUnavailableReason` giải thích công thức Mifflin-St Jeor chỉ hỗ trợ `MALE`/`FEMALE`. | Hội viên tự cập nhật ngày sinh & giới tính ngay trên Mobile để tính BMR/TDEE; xử lý `OTHER` minh bạch, không báo nhầm là thiếu dữ liệu. | `src/backend/src/modules/progress/progress.validation.ts`<br>`progress.rules.ts`<br>`progress.service.ts`<br>`src/shared/src/index.ts` |
| **UC08** (P1) | • Thêm phân trang (`page`, `pageSize`, `total`) cho `GET /api/appointments` và `GET /api/appointments/my`, kèm filter `overdueOnly=true`.<br>• Thay `try/catch {}` nuốt lỗi reminder bằng `this.logger.warn(...)`.<br>• Mở rộng `GET /api/appointments/booking-preview` cho `ADMIN` truyền `memberId` khi đặt lịch hộ.<br>• Thêm `POST /api/appointments/auto-no-show` (`ADMIN`) với `graceMinutes` (mặc định `30` phút), `dryRun`, và bỏ qua nếu hội viên đã có `CheckInRecord` trong ngày (`skippedWithCheckIn`). | Hỗ trợ phân trang trên Web/Mobile, không mất dấu lỗi reminder, hỗ trợ Admin đặt lịch hộ, và chốt `NO_SHOW` hàng loạt an toàn (tránh trừ oan buổi PT của người đã đến tập). | `src/backend/src/modules/pt-bookings/pt-bookings.controller.ts`<br>`pt-bookings.service.ts`<br>`src/shared/src/index.ts` |
| **UC15 & UC16** (P1) | • Thêm `expireOverdueVNPayForUser()` tự đóng đơn VNPay `PENDING` quá hạn `vnpExpiresAt <= now` sang `FAILED` và hủy `Membership` chờ (`CANCELLED`) khi mở danh sách/chi tiết hoặc tạo thanh toán mới.<br>• Thêm `returnTarget=WEB\|MOBILE` cho `POST /api/payments/:id/vnpay-url` (đọc `VNPAY_MOBILE_RETURN_URL`, fallback `fithub://payment-result`).<br>• Giữ `InvoiceAdapter` chế độ `SIMULATED` (`pdfUrl: null`) với đủ thông tin biên nhận.<br>• Import `NotificationsModule` vào `PaymentsModule` và gọi `NotificationsService.scheduleMembershipExpiryReminders(membershipId)` sau khi IPN thành công hoặc đối soát `GRANT` (bọc `try/catch` log `warn`). Giữ nguyên `accessWindowSnapshot` trong `grantPaidOrder`. | Tránh kẹt đơn VNPay quá hạn gây lỗi `MEMBERSHIP_OVERLAP`, hỗ trợ Mobile quay lại app sau thanh toán VNPay, và tự động lên lịch nhắc hết hạn gói tập (UC16). | `src/backend/src/modules/payments/payments.module.ts`<br>`payments.controller.ts`<br>`payments.service.ts`<br>`vnpay.adapter.ts`<br>`vnpay.crypto.ts`<br>`src/shared/src/index.ts` |
| **UC18** (P2) | • Dọn draft hết hạn (`READY` → `EXPIRED`) bằng lazy throttled cleanup (5 phút/lần) trên `preview()`/`getMyCurrent()`, đồng thời dọn ngay draft hết hạn của chính hội viên trong `getMyCurrent()`.<br>• Gia cố `AiRateLimiter`: thêm TTL `60s` cho `inFlight`, dọn `windows` tránh rò rỉ bộ nhớ, ghi rõ phạm vi single-instance. | Ngăn tích tụ draft hết hạn trong DB và chống treo khóa `inFlight` trên tiến trình Node. | `src/backend/src/modules/ai/training-plans/training-plans.service.ts`<br>`src/backend/src/modules/ai/ai-rate-limiter.ts` |
| **UC12** (P2) | • Bổ sung 7 bài tập chuẩn vào `seed-uc12.ts` (tổng `18` bài `ACTIVE` + `1` bài `ARCHIVED`), phủ đủ các nhóm cơ (`SHOULDERS`, `BICEPS`, `TRICEPS`, `HAMSTRINGS`, `GLUTES`, `CALVES`) và dụng cụ (`KETTLEBELL`, `BENCH`).<br>• Bổ sung CRUD quản trị bài tập cho `ADMIN`: `POST /api/exercises`, `PATCH /api/exercises/:id`, `POST /api/exercises/:id/archive`. | Đảm bảo thư viện bài tập đủ đa dạng cho UC12/UC18/UC19 và Admin có API quản trị danh mục bài tập. | `src/backend/prisma/seed-uc12.ts`<br>`src/backend/src/modules/exercises/exercises.controller.ts`<br>`exercises.service.ts`<br>`exercises.validation.ts` |
| **Tests** | • Cập nhật và bổ sung đầy đủ unit + integration tests cho tất cả hành vi mới ở trên (bao gồm concurrent chat, check-in guard của `auto-no-show`, `returnTarget`, đóng đơn quá hạn, `Reminder` UC16). | Đảm bảo mọi nhánh nghiệp vụ đều có bằng chứng kiểm thử tự động. | `src/backend/test/uc12-uc14-uc18-uc19-rules.test.ts`<br>`uc12-uc14-uc18-uc19.test.ts`<br>`pt-bookings.test.ts`<br>`uc15-payments.test.ts` |

---

## 2. Hướng dẫn từ bước khởi động đến lúc chạy test

Thực hiện các lệnh tại thư mục `src/` (thay cổng `54329` bằng cổng PostgreSQL thực tế của máy bạn nếu dùng cổng khác).

### Bước 1: Cài đặt & thiết lập biến môi trường

```bash
cd src
npm install

export DATABASE_URL='postgresql://fithub:fithub_local_only@127.0.0.1:54329/fithub_test?schema=public'
export DIRECT_URL="$DATABASE_URL"
export TEST_DATABASE_URL="$DATABASE_URL"
```

*(Nếu chưa có PostgreSQL chạy sẵn, có thể bật Postgres mặc định của repo ở cổng `55432` bằng `npm run db:local` và đổi cổng trong 3 biến trên thành `55432`).*

### Bước 2: Sinh Prisma Client, chạy Migration & Seed

```bash
npm run generate
npm run migrate deploy
npm run seed
```

### Bước 3: Kiểm tra TypeScript & Build toàn workspace

```bash
npm run typecheck
npm run build
```

### Bước 4: Chạy bộ test tự động chính (`21` file trong `test-database.mjs`)

```bash
npm test
```

*(Hoặc chạy riêng các file thuộc phạm vi `quang.md`:)*

```bash
npm run build -w @fithub/contracts && node scripts/test-database.mjs \
  test/uc12-uc14-uc18-uc19-rules.test.ts \
  test/uc12-uc14-uc18-uc19.test.ts \
  test/pt-bookings-rules.test.ts \
  test/pt-bookings.test.ts \
  test/notifications.test.ts
```

### Bước 5: Chạy bộ test UC15 (`vnpay.crypto` & HTTP `uc15-payments`)

1. Chạy unit test chữ ký VNPay:

```bash
npx tsx --test backend/test/vnpay.crypto.test.ts
```

2. Mở **terminal 1** khởi động Backend API (cùng `DATABASE_URL` và `VNPAY_HASH_SECRET`):

```bash
cd src
export DATABASE_URL='postgresql://fithub:fithub_local_only@127.0.0.1:54329/fithub_test?schema=public'
export DIRECT_URL="$DATABASE_URL"
export VNPAY_HASH_SECRET='fithub_local_test_secret_123456'
npm run dev:api
```

3. Mở **terminal 2** chạy integration test `uc15-payments.test.ts` (kỳ vọng `18/18` pass):

```bash
cd src
API_URL=http://127.0.0.1:3000 \
VNPAY_HASH_SECRET='fithub_local_test_secret_123456' \
DATABASE_URL='postgresql://fithub:fithub_local_only@127.0.0.1:54329/fithub_test?schema=public' \
DIRECT_URL='postgresql://fithub:fithub_local_only@127.0.0.1:54329/fithub_test?schema=public' \
npx tsx --test backend/test/uc15-payments.test.ts
```

> **Lưu ý khi test APK với VNPay Sandbox thật:** `returnTarget=MOBILE` mặc định trả về `fithub://payment-result`. Nếu trình duyệt/VNPay Sandbox yêu cầu HTTPS URL, chỉ cần cấu hình `VNPAY_MOBILE_RETURN_URL=https://<web-domain>/payment-return` làm trang cầu nối redirect về app.
