# Báo cáo & Checklist Kiểm thử PA5 Backend — Quang (UC12, UC14, UC18, UC19)

**Phạm vi:** UC12 (Thư viện bài tập), UC14 (Tiến độ, PR & Phục hồi), UC18 (Kế hoạch tập luyện AI), UC19 (Trợ lý tập luyện & Đổi bài).  
**Ghi chú sở hữu:** UC11 đã chuyển sang Hợp theo `Quang-Backend.md`.  
**Ngày tổng hợp:** 02/12/2026

---

## 1. Kiểm thử tự động (Typecheck, Unit Test & Integration Test)

| STT | Nội dung & Lệnh test | Ý nghĩa ngắn gọn | Kết quả mong muốn | Trạng thái |
|---|---|---|---|---|
| 1 | `npm run typecheck` | Kiểm tra toàn bộ kiểu TypeScript trong `@fithub/api` và `@fithub/contracts`. | 0 lỗi biên dịch (`tsc --noEmit` exit 0). | Đã đạt |
| 2 | `npx prisma generate && npx prisma migrate deploy` | Sinh Prisma Client và áp dụng 4 migration PA5 (`202612020001`–`202612020004`). | Áp dụng thành công, không mất dữ liệu PA4 cũ. | Đã đạt |
| 3 | `SEED_PASSWORD='FitHubDemo!2026' npm run db:seed` | Nạp 11 bài `ACTIVE` + 1 `ARCHIVED`, backfill duy nhất theo `normalizedName`, seed buổi tập `performedAt` & `IN_PROGRESS`. | Seed idempotent hoàn tất, không trùng bản ghi. | Đã đạt |
| 4 | `npx tsx --test test/uc12-uc14-uc18-uc19-rules.test.ts` | 11 unit test: validation UC12, công thức 1RM/48–72h/loại `W`/loại `isCompleted=false` UC14, allowlist UC18, guard UC19, hồi quy 6 lỗi review (kể cả `JSON.parse` lỗi trả `422` không retry 3 lần). | `11/11` test pass. | Đã đạt |
| 5 | `TEST_DATABASE_URL="$DATABASE_URL" npx tsx --test test/uc12-uc14-uc18-uc19.test.ts` | 4 integration test HTTP + PostgreSQL thật cho cả 4 UC (pagination, `q`+`muscle`, `MEMBER`/`TRAINER`/`ADMIN`, `IN_PROGRESS`, `DRAFT_VERSION_CONFLICT`, `SESSION_CHANGED`, `IDEMPOTENCY_KEY_REUSED`). | `4/4` test pass. | Đã đạt |

---

## 2. UC12 — Thư viện bài tập chuẩn hóa (`/api/exercises*`)

| STT | Nội dung & Lệnh test | Ý nghĩa ngắn gọn | Kết quả mong muốn | Trạng thái |
|---|---|---|---|---|
| 1 | `GET /api/exercises/filters` (`MEMBER`, `TRAINER`, `ADMIN`) | Kiểm tra options chuẩn từ `@fithub/contracts` và phân quyền role. | `MEMBER`/`TRAINER` nhận `200`; `ADMIN` nhận `403 ROLE_FORBIDDEN`. | Đã đạt |
| 2 | `GET /api/exercises?q=bench&muscle=CHEST` | Kiểm tra tìm kiếm kết hợp `q` và lọc `muscle` (dùng `AND`, không ghi đè `OR`). | Chỉ trả bài có chữ `bench` thuộc nhóm `CHEST` (`Bench Press`, `total: 1`). | Đã đạt |
| 3 | `GET /api/exercises?q=` | Kiểm tra query tìm kiếm rỗng hợp lệ. | Trả `200` với `total: 11` (chỉ bài `ACTIVE`, ẩn `ARCHIVED`). | Đã đạt |
| 4 | `GET /api/exercises?muscle=INVALID&pageSize=101` | Kiểm tra validate enum bộ lọc và giới hạn `pageSize` (max 100). | Trả `400 VALIDATION_ERROR` kèm `fieldErrors`. | Đã đạt |
| 5 | Gọi `GET /api/exercises?page=1..3&pageSize=4` | Kiểm tra phân trang xác định trên 11 bài `ACTIVE`. | Số lượng `[4, 4, 3]`, `total: 11`, `unique: 11` (không trùng/mất). | Đã đạt |
| 6 | `GET /api/exercises/11111111-1111-4111-8111-111111111101` | Kiểm tra chi tiết bài tập và trạng thái dụng cụ từ `Equipment`. | `200`, có `equipmentStatus` (`operationalCount`, ghi chú không phản ánh trạng thái rảnh), không lộ `qrCodePayload`. | Đã đạt |
| 7 | `GET /api/exercises/11111111-1111-4111-8111-111111111102` | Kiểm tra bài tập không có media (`media: []`). | `200`, chi tiết hiển thị bình thường, không lỗi khi thiếu media. | Đã đạt |
| 8 | `GET /api/exercises/11111111-1111-4111-8111-111111111112` | Kiểm tra bài tập `ARCHIVED` hoặc ID không tồn tại. | Trả `404 EXERCISE_NOT_FOUND`. | Đã đạt |
| 9 | `GET /api/exercises/.../history` (`TRAINER`, `MEMBER_A`, `MEMBER_B`) | Kiểm tra quyền riêng tư lịch sử cá nhân (chặn `TRAINER`, cô lập giữa 2 Member, lịch sử rỗng). | `TRAINER` nhận `403 ROLE_FORBIDDEN`; `MEMBER_B` hoặc bài chưa tập trả `[]`; `MEMBER_A` thấy đúng lịch sử đã backfill. | Đã đạt |
| 10 | `POST /api/workouts` với `exerciseId` lạ và hợp lệ / không truyền `exerciseId` | Kiểm tra nối `exerciseId` vào UC13 và bảo toàn log chữ tự do cũ. | `exerciseId` lạ trả `404 EXERCISE_NOT_FOUND`; hợp lệ trả `201`; log không map giữ `exerciseId: null`. | Đã đạt |

---

## 3. UC14 — Tiến độ, PR và phục hồi (`/api/progress/my`)

| STT | Nội dung & Lệnh test | Ý nghĩa ngắn gọn | Kết quả mong muốn | Trạng thái |
|---|---|---|---|---|
| 1 | `GET /api/progress/my?from=2026-11-01&to=$TODAY_VN` | Kiểm tra chuỗi 1RM (`kg * (1 + reps/30)`), PR, và heatmap 48h/72h. | `CHEST` (`<48h`) = `RED`, `BACK` (`48–72h`) = `YELLOW`, `QUADS` (`>=72h`) = `GREEN`, chưa tập = `NO_DATA`, không có BMI/TDEE. | Đã đạt |
| 2 | `GET /api/progress/my?from=2026-11-10&to=$TODAY_VN` | Kiểm tra `priorBest1RM`: lọc khoảng ngày sau buổi đầu tiên không bị gắn nhầm `isBaseline: true`. | Điểm `Bench Press` sau `2026-11-10` có `isBaseline: false`, khớp với `currentRecord.isBaseline`. | Đã đạt |
| 3 | Log cũ chỉ có `performedOn` (`DATE_ONLY`) & buổi `IN_PROGRESS` / `isCompleted: false` | Kiểm tra không suy diễn 48h/72h từ `createdAt` và loại trừ bài chưa tập xong. | Log `DATE_ONLY` trả `timestampSource: "DATE_ONLY"`, `freshness: "STALE"`, `status: "NO_DATA"`; bài `IN_PROGRESS` bị loại khỏi heatmap & 1RM. | Đã đạt |
| 4 | `GET /api/progress/my?from=2025-01-01&to=2025-01-31` | Kiểm tra khoảng ngày không có dữ liệu (empty range). | Trả `200`, `exerciseSeries: []`. | Đã đạt |
| 5 | `GET /api/progress/my?from=$TODAY_VN&to=2026-11-01` | Kiểm tra validation khoảng ngày `from > to`. | Trả `400 VALIDATION_ERROR`. | Đã đạt |
| 6 | Gọi `/api/progress/my` bằng `TRAINER_TOKEN` và `MEMBER_B_TOKEN` | Kiểm tra phân quyền role và cô lập dữ liệu/cache (`Cache-Control: no-store`). | `TRAINER` nhận `403 ROLE_FORBIDDEN`; `MEMBER_B` nhận `NO_DATA`, không rò dữ liệu `MEMBER_A`. | Đã đạt |

---

## 4. UC18 — Kế hoạch tập cá nhân hóa bằng AI (`/api/ai/training-plans/*`)

| STT | Nội dung & Lệnh test | Ý nghĩa ngắn gọn | Kết quả mong muốn | Trạng thái |
|---|---|---|---|---|
| 1 | `GET /api/ai/training-plans/my/current` (trước khi apply) | Kiểm tra phân biệt chưa có kế hoạch với lỗi hệ thống. | Trả `200` với `{"plan":null}`. | Đã đạt |
| 2 | `POST .../preview` khi thiếu `GEMINI_API_KEY` (tắt `FAKE`) | Kiểm tra hành vi khi AI không khả dụng / timeout. | Trả `503 AI_UNAVAILABLE`, không lưu draft giả. | Đã đạt |
| 3 | `POST .../preview` với `availableDays` trùng, `daysPerWeek=7`, `sessionMinutes=30`, `equipmentCodes` lạ | Kiểm tra validation đầu vào khảo sát trước khi gọi AI. | Trả `400 VALIDATION_ERROR`, không gọi provider. | Đã đạt |
| 4 | `POST .../preview` với `limitationCodes: ["POST_SURGERY"]` | Kiểm tra safety gate trước provider. | Trả `422 SAFETY_REVIEW_REQUIRED`. | Đã đạt |
| 5 | `POST .../preview` hợp lệ với `NOT_ANSWERED` | Kiểm tra tạo draft hợp lệ từ catalog UC12 và cảnh báo bảo thủ. | Trả `201`, có `draftId`, `version: 1`, `validationWarnings` (chỉ gồm `exerciseId` UC12, không gửi PII). | Đã đạt |
| 6 | Retry `preview` cùng `requestId` khác body | Kiểm tra idempotency conflict trên `preview`. | Trả `409 IDEMPOTENCY_KEY_REUSED`. | Đã đạt |
| 7 | `POST .../:draftId/apply` với `MEMBER_B_TOKEN`, sai `expectedVersion`, hoặc draft cũ khi đã có draft mới | Kiểm tra owner isolation và kiểm soát phiên bản draft. | Member B nhận `403 FORBIDDEN`; sai/stale version nhận `409 DRAFT_VERSION_CONFLICT`. | Đã đạt |
| 8 | `POST .../:draftId/apply` đúng version & double apply cùng `requestId`, sau đó preview mới | Kiểm tra apply atomic, idempotent và preview mới không tự ghi đè `current` plan. | Apply trả `201`; double apply trả lại plan cũ; preview mới không đổi `GET .../my/current`. | Đã đạt |

---

## 5. UC19 — Trợ lý tập luyện & Đổi bài (`/api/ai/exercise-assistant/*`, `/api/workouts/.../replace`)

| STT | Nội dung & Lệnh test | Ý nghĩa ngắn gọn | Kết quả mong muốn | Trạng thái |
|---|---|---|---|---|
| 1 | `POST .../chat` bằng `TRAINER_TOKEN` và với `message` rỗng | Kiểm tra phân quyền `MEMBER` và validate input trước khi gọi AI. | `TRAINER` nhận `403 ROLE_FORBIDDEN`; message rỗng nhận `400 VALIDATION_ERROR`. | Đã đạt |
| 2 | `POST .../chat` với câu hỏi đau cấp tính (`"đau nhói vai"`) và câu hỏi bình thường | Kiểm tra safety guard đầu vào và phản hồi an toàn đầu ra. | Đau cấp tính trả `422 SAFETY_REVIEW_REQUIRED`; câu hỏi hợp lệ trả `201` kèm `conversationId`, `safetyNotice`, không sửa DB workout/plan. | Đã đạt |
| 3 | `POST .../swap-suggestions` với `discomfortReported: true` | Kiểm tra dừng đổi bài an toàn khi hội viên báo đau/khó chịu. | Trả `422 SAFETY_REVIEW_REQUIRED`. | Đã đạt |
| 4 | `POST .../swap-suggestions` với `limitationCodes: ["WRIST_PAIN"]` | Kiểm tra lọc ứng viên từ catalog UC12 (loại bài chống chỉ định `Push-up`), tối đa 3 lựa chọn. | Trả `201`, `options` chỉ gồm bài an toàn (`Seated Chest Press Machine`), không sửa `WorkoutSession`. | Đã đạt |
| 5 | `POST .../replace` bằng `MEMBER_B_TOKEN` trên session của `MEMBER_A` | Kiểm tra quyền sở hữu session và suggestion. | Trả `403 FORBIDDEN`. | Đã đạt |
| 6 | `POST .../replace` với `expectedSessionUpdatedAt` cũ | Kiểm tra optimistic locking khi session đã thay đổi. | Trả `409 SESSION_CHANGED`. | Đã đạt |
| 7 | `POST .../replace` với `expectedSessionUpdatedAt` đúng | Kiểm tra thay bài atomic: đổi bài chưa tập, giữ nguyên hiệp đã tập và PR, ghi `ExerciseReplacementLog`. | Trả `201`, bài mới được cập nhật, bài `Bench Press` (`isCompleted: true`) và các set giữ nguyên. | Đã đạt |
| 8 | Retry `POST .../replace` cùng `requestId` (cùng payload và khác payload) | Kiểm tra idempotency trên mutation thay bài. | Cùng payload trả `201` kết quả cũ (không đổi 2 lần); khác payload trả `409 IDEMPOTENCY_KEY_REUSED`. | Đã đạt |
