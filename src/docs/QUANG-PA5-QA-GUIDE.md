# Hướng dẫn QA & Tích hợp PA5 (UC12, UC14, UC18, UC19) — Backend (Quang)

## 1. Biến môi trường (`backend/.env.example`)
- `DATABASE_URL`, `DIRECT_URL`: PostgreSQL connection string.
- `GEMINI_API_KEY`: API key server-only cho Gemini (tuyệt đối không đưa lên Mobile/Web hoặc log).
- `GEMINI_MODEL`: mặc định `gemini-2.5-flash`.
- `AI_TIMEOUT_MS`: timeout mỗi lần gọi Gemini (mặc định `15000`).
- `AI_MAX_RETRIES`: số lần retry tối đa cho lỗi transient 429/5xx/network (mặc định `2`, tổng tối đa 3 lần gọi).
- `AI_RATE_LIMIT_MAX`, `AI_RATE_LIMIT_WINDOW_MS`: giới hạn tần suất gọi AI theo từng hội viên.

## 2. Migration & Seed dữ liệu
1. Chạy migration:
   ```bash
   npx prisma migrate deploy
   ```
   Các migration mới:
   - `202612020001_uc12_exercise_library`: bảng `Exercise`, `ExerciseMedia`, cột `exerciseId` nullable trên `WorkoutExercise` và `PersonalRecord`.
   - `202612020002_uc14_progress_performed_at`: cột `performedAt` (`TIMESTAMPTZ(3)`) trên `WorkoutSession`.
   - `202612020003_uc18_uc19_ai_and_replace`: `WorkoutSessionStatus` (`IN_PROGRESS`/`COMPLETED`), `WorkoutExercise.isCompleted`, `TrainingPlanDraft`, `TrainingPlan`, `AiConversation`, `ExerciseSwapSuggestion`, `ExerciseReplacementLog`.
2. Chạy seed:
   ```bash
   npm run db:seed
   ```
   Seed `seed-uc12.ts` tạo 11 bài tập `ACTIVE` (có/không media, đủ nhóm cơ/dụng cụ) + 1 bài `ARCHIVED`, đồng thời backfill có kiểm soát `exerciseId` cho log cũ nếu `exerciseKey` khớp duy nhất `Exercise.normalizedName`.

## 3. Danh sách Endpoint & Quyền truy cập

### UC12 — Thư viện bài tập (`modules/exercises/`)
- `GET /api/exercises/filters` (`MEMBER`, `TRAINER`): trả options chuẩn từ `@fithub/contracts`.
- `GET /api/exercises?q=&muscle=&equipment=&movement=&page=1&pageSize=20` (`MEMBER`, `TRAINER`): tìm kiếm/lọc phân trang (`pageSize` tối đa 100), chỉ trả bài `ACTIVE`.
- `GET /api/exercises/:id` (`MEMBER`, `TRAINER`): chi tiết bài tập, media tùy chọn, `equipmentStatus` (`AVAILABLE`/`UNAVAILABLE`/`UNKNOWN`, không rò `qrCodePayload`).
- `GET /api/exercises/:id/history` (`MEMBER` only; `TRAINER` nhận `403 ROLE_FORBIDDEN`): lịch sử tập luyện cá nhân của hội viên đang đăng nhập.

### UC14 — Tiến độ, PR và phục hồi (`modules/progress/`)
- `GET /api/progress/my?from=YYYY-MM-DD&to=YYYY-MM-DD` (`MEMBER` only, `Cache-Control: no-store`):
  - Chuỗi 1RM (`kg * (1 + reps/30)` cho hiệp `R` có tạ > 0), phân biệt `isBaseline` và `isPR`.
  - Recovery heatmap 72h (`R/D/F`, loại `W`): `<48h = RED`, `48..72h = YELLOW`, `>=72h = GREEN`.
  - Log cũ không có `performedAt` (`DATE` only) trả `timestampSource: "DATE_ONLY"`, `freshness: "STALE"`, `status: "NO_DATA"` (không suy diễn từ `createdAt`). Log chưa map `exerciseId` không bị đoán nhóm cơ.

### UC18 — Kế hoạch tập luyện AI (`modules/ai/training-plans/`)
- `POST /api/ai/training-plans/preview` (`MEMBER`): validate khảo sát, gọi Gemini qua `GeminiAiAdapter`, kiểm định output với catalog UC12, lưu `TrainingPlanDraft` (TTL 24h, idempotent theo `requestId`).
- `POST /api/ai/training-plans/:draftId/apply` (`MEMBER` owner): transaction kiểm tra `expectedVersion`, expiry, đánh dấu plan cũ `isCurrent = false`, tạo `TrainingPlan` mới.
- `GET /api/ai/training-plans/my/current` (`MEMBER`): trả `{ plan }` hoặc `{ plan: null }`.

### UC19 — Trợ lý tập luyện & Đổi bài (`modules/ai/exercise-assistant/`)
- `POST /api/ai/exercise-assistant/chat` (`MEMBER`): guard an toàn đau cấp tính (`422 SAFETY_REVIEW_REQUIRED`), không sửa DB nghiệp vụ.
- `POST /api/ai/exercise-assistant/swap-suggestions` (`MEMBER`): lọc ứng viên từ catalog UC12 (trừ thiết bị đang bận/hỏng và chống chỉ định), gọi AI xếp hạng tối đa 3 lựa chọn, lưu `ExerciseSwapSuggestion` (TTL 30 phút).
- `POST /api/workouts/:sessionId/exercises/:workoutExerciseId/replace` (`MEMBER`): chỉ áp dụng khi session `IN_PROGRESS` và bài tập chưa `isCompleted`; kiểm tra `expectedSessionUpdatedAt` (`409 SESSION_CHANGED`), `suggestionId`, `requestId` idempotent, cập nhật atomic không làm mất hiệp đã tập hoặc PR của bài khác.

## 4. Cách mô phỏng Gemini Outage / Lỗi Provider cho QA
1. **Thiếu/sai API Key**: đặt `GEMINI_API_KEY=""` hoặc giá trị placeholder `replace-with-...` -> các route AI trả `503 AI_UNAVAILABLE`, không tạo draft giả trong DB.
2. **Timeout**: đặt `AI_TIMEOUT_MS=1` -> adapter hủy request sau `1ms`, retry tối đa `AI_MAX_RETRIES`, sau đó trả `503 AI_UNAVAILABLE`.
3. **Unit test**: chạy `npx tsx --test test/uc12-uc14-uc18-uc19-rules.test.ts` (không cần DB/Gemini thật).

## 5. Mô phỏng AI bằng `FakeAiAdapter` (QA/Local không cần Gemini Key)
Khi chạy local hoặc QA mà chưa có `GEMINI_API_KEY` thật, bạn có thể bật chế độ mô phỏng bằng biến môi trường:
```zsh
AI_PROVIDER_MODE=FAKE npm run dev:api
```
*(Lưu ý: đây là adapter mô phỏng chọn bài trực tiếp từ catalog UC12 để kiểm thử luồng dữ liệu, không phải gọi Gemini thật; mặc định không bật biến này thì hệ thống dùng `GeminiAiAdapter`.)*

## 6. Request & Response mẫu

### UC18 — `POST /api/ai/training-plans/preview`
Request:
```json
{
  "requestId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  "goal": "FITNESS",
  "daysPerWeek": 2,
  "availableDays": ["MON", "THU"],
  "sessionMinutes": 45,
  "equipmentCodes": ["BODYWEIGHT", "BARBELL"],
  "healthDisclosure": { "status": "NOT_ANSWERED" }
}
```
Response (`201`):
```json
{
  "draftId": "d1b2c3d4-...",
  "version": 1,
  "status": "READY",
  "goal": "FITNESS",
  "daysPerWeek": 2,
  "availableDays": ["MON", "THU"],
  "sessionMinutes": 45,
  "days": [
    {
      "dayOfWeek": "MON",
      "focus": "Buổi 1 - FITNESS",
      "estimatedMinutes": 40,
      "exercises": [
        {
          "exerciseId": "11111111-1111-4111-8111-111111111101",
          "exerciseName": "Bench Press",
          "primaryMuscle": "CHEST",
          "equipmentCode": "BARBELL",
          "sets": 2,
          "reps": "10-12",
          "restSeconds": 60
        }
      ]
    }
  ],
  "validationWarnings": ["Bạn chưa hoàn tất khai báo sức khỏe; hệ thống đã áp dụng mức cường độ bảo thủ. Hãy tham khảo HLV nếu có chấn thương."]
}
```

### UC19 — `POST /api/ai/exercise-assistant/swap-suggestions` & `replace`
Request `swap-suggestions`:
```json
{
  "requestId": "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
  "workoutSessionId": "<sessionId>",
  "workoutExerciseId": "<workoutExerciseId>",
  "reason": "EQUIPMENT_OCCUPIED"
}
```
Response (`201`):
```json
{
  "suggestionId": "<suggestionId>",
  "workoutSessionId": "<sessionId>",
  "workoutExerciseId": "<workoutExerciseId>",
  "expiresAt": "2026-12-02T11:30:00.000Z",
  "options": [
    {
      "exerciseId": "11111111-1111-4111-8111-111111111103",
      "exerciseName": "Push-up",
      "primaryMuscle": "CHEST",
      "movementPattern": "PUSH",
      "equipmentCode": "BODYWEIGHT",
      "rationale": "Phù hợp thay thế cùng nhóm cơ CHEST.",
      "equipmentAvailabilityNote": "Dùng trọng lượng cơ thể, không cần máy."
    }
  ]
}
```
