# Phân công cho Nguyễn Trần Minh Trí (`24120461`): UC13 — Ghi nhật ký tập luyện (`SAD 4.9` & `UCSpec 3.4.4`)

Bạn phụ trách mọi việc liên quan tới **ghi nhật ký buổi tập cá nhân của hội viên (`WorkoutSession`, `WorkoutExercise`, `WorkoutSet`)**, **phân loại 4 ký hiệu hiệp tập (`W`, `R`, `D`, `F`)**, **tính tổng khối lượng Volume**, **ước tính sức mạnh tối đa 1RM theo công thức Epley**, **xác lập kỷ lục cá nhân mới (`PersonalRecord` / `isPR`)** và **Đồng hồ đếm ngược nghỉ giữa hiệp (`Rest Timer 60–120 giây`)** trên Mobile App.

- **Tài khoản thử:**
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002` — hội viên đang `ACTIVE`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Tạo màn hình Nhật ký tập luyện `src/mobile-client/src/WorkoutLogPanel.tsx` trên Mobile App và nối từ thẻ **"Tiến độ tập luyện"** trên màn hình `01_HOME` (`src/mobile-client/App.tsx`, dòng 681–706).

---

## 1. Nghiệp vụ

**a. Cấu trúc một buổi tập (`WorkoutSession` ➔ `WorkoutExercise` ➔ `WorkoutSet`).**
1. Hội viên bắt đầu một buổi tập mới (nhập tiêu đề buổi tập, ví dụ `"Push Day - Ngực & Tay sau"`, ngày tập, ghi chú) hoặc chọn từ danh sách bài tập mẫu (`Bench Press`, `Squat`, `Deadlift`, `Overhead Press`, `Lat Pulldown`...).
2. Trong mỗi bài tập (`WorkoutExercise`), hội viên ghi nhận từng hiệp tập (`WorkoutSet`) gồm:
   - **Thứ tự hiệp (`setNumber`):** `1, 2, 3...`
   - **Loại hiệp (`setType` — chuẩn 4 ký hiệu của `SAD 4.9` & `UCSpec 3.4.4`):**
     - **`W`** (`Warm-up`): Hiệp khởi động làm nóng cơ;
     - **`R`** (`Working / Regular Set`): Hiệp tập chính;
     - **`D`** (`Drop Set`): Hiệp hạ tạ liên tiếp;
     - **`F`** (`Failure`): Hiệp tập tới ngưỡng thất bại cơ bắp.
   - **Số lần lặp (`reps`):** số nguyên dương (`reps >= 1`).
   - **Mức tạ (`weightKg`):** số thực không âm (`weightKg >= 0`). Với bài tập sử dụng tạ ngoài (`isExternalLoad = true`), `weightKg > 0`.

**b. Công thức tính Volume, Epley 1RM và Kỷ lục cá nhân (`PersonalRecord` — `BR01`, `BR02`, `BR03`, `BR04`).**

```text
Lưu hiệp tập (WorkoutSet)
  ├── 1. Tính Volume hiệp = reps * weightKg ──► Cộng dồn vào totalVolume của buổi tập (BR01)
  ├── 2. Khởi chạy Đồng hồ nghỉ giữa hiệp (Rest Timer 60s – 120s) trên Mobile App
  └── 3. Kiểm tra điều kiện tính 1RM & Kỷ lục cá nhân (PR):
         ├── Nếu setType !== "R" (là W, D, F) hoặc bài bodyweight (weightKg == 0):
         │      ──► Không tính Epley 1RM, không xét PR (BR02, BR03)
         └── Nếu setType === "R" VÀ có tạ ngoài (weightKg > 0):
                ├── Nếu reps == 1:  estimated1RM = weightKg
                └── Nếu reps > 1:   estimated1RM = weightKg * (1 + reps / 30)   [Công thức Epley - BR02]
                       │
                       ├── Chưa từng có PersonalRecord của bài tập này (Lần đầu tập):
                       │      ──► Tạo mốc cơ sở (Baseline) trong bảng PersonalRecord với isPR = false (BR04)
                       └── Đã có PersonalRecord trước đó:
                              ├── Nếu estimated1RM > previousBest1RM:
                              │      ──► Cập nhật PersonalRecord mới + Gắn cờ isPR = true + Hiện huy hiệu chúc mừng PR! (BR04)
                              └── Nếu estimated1RM <= previousBest1RM:
                                     ──► Giữ kỷ lục cũ, isPR = false
```

- **Quy tắc tính Tổng khối lượng (`totalVolume - BR01`):**
  - `setVolume = reps * weightKg`.
  - `session.totalVolume` = tổng `setVolume` của tất cả các hiệp đã hoàn thành trong buổi tập (tính bằng `kg`).
- **Quy tắc công thức Epley 1RM (`BR02` & `BR03`):**
  - **Chỉ áp dụng cho hiệp tập chính (`setType === "R"`)** của bài tập có sử dụng tạ ngoài (`weightKg > 0`). Các hiệp khởi động `W`, hiệp hạ tạ `D` hoặc hiệp `F` không đưa vào xét 1RM chuẩn để tránh làm sai lệch chỉ số sức mạnh.
  - Khi `reps === 1`: $\text{1RM} = \text{weightKg}$.
  - Khi `reps > 1`: $\text{1RM} = \text{weightKg} \times \left(1 + \frac{\text{reps}}{30}\right)$ (làm tròn 2 chữ số thập phân).
- **Quy tắc xác lập Kỷ lục cá nhân (`PersonalRecord` — `BR04`):**
  - **Lần đầu tiên** hội viên ghi nhận hiệp chính `R` hợp lệ cho một bài tập: hệ thống lưu chỉ số `1RM` cao nhất của buổi đó làm **mốc cơ sở ban đầu (`Baseline`)** và trả về **`isPR = false`** (không báo phá kỷ lục ở lần tập đầu tiên).
  - **Từ các lần ghi nhận sau:** chỉ khi hiệp `R` mới đạt `estimated1RM` **lớn hơn hẳn** mốc kỷ lục cao nhất đã lưu trước đó (`estimated1RM > currentRecord.oneRepMax`) thì hệ thống mới cập nhật `PersonalRecord` và gắn cờ **`isPR = true`**.

**c. Đồng hồ đếm ngược nghỉ giữa hiệp (`Rest Timer 60–120 giây`).**
- Sau khi hội viên bấm xác nhận hoàn thành 1 hiệp tập trên Mobile App, màn hình tự động bật thanh **Rest Timer đếm ngược** (mặc định `90 giây`, cho phép chọn nhanh `60s` / `90s` / `120s`, cộng thêm `+15s` hoặc bấm `"Bỏ qua nghỉ"`).

---

## 2. Thẻ chức năng (5 thẻ)

Giao diện nằm ở `src/mobile-client/src/WorkoutLogPanel.tsx` và `src/mobile-client/App.tsx`.

| Mã | Chức năng | Màn hình (Mobile App) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **WKO-01** | Tạo & Lưu buổi tập (`WorkoutSession`) + Tính `totalVolume` | `WorkoutLogPanel.tsx` (Màn tạo buổi tập, thêm bài tập & hiệp `W/R/D/F`) | Chưa có | API `POST /api/workouts`: lưu `WorkoutSession`, `WorkoutExercise`, `WorkoutSet`; tính `totalVolume` (`BR01`), chạy Epley 1RM & xét PR (`BR02, BR03, BR04`) trong 1 transaction | `MEMBER` |
| **WKO-02** | Sửa / Xóa buổi tập & Tự động tính lại Kỷ lục PR (`A1`, `A2`) | `WorkoutLogPanel.tsx` (Chi tiết buổi tập đã lưu) | Chưa có | API `PUT /api/workouts/:id` và `DELETE /api/workouts/:id`: kiểm tra chính chủ (`SR01`), tính lại `totalVolume` và cập nhật lại `PersonalRecord` của bài tập bị ảnh hưởng | `MEMBER` |
| **WKO-03** | Lịch sử nhật ký tập luyện & Thống kê số buổi trong tháng | `WorkoutLogPanel.tsx` (Danh sách lịch sử buổi tập)<br>`App.tsx` (`01_HOME`, `02_MY_PACKAGE`) | Số cứng `12 buổi` trong `App.tsx` (dòng 789) | API `GET /api/workouts/my` (phân trang, lọc theo ngày/bài tập) và cập nhật số buổi tập thực tế lên thẻ `"Tiến độ tập luyện"` ở `01_HOME` | `MEMBER` |
| **WKO-04** | Bảng kỷ lục cá nhân (`PersonalRecord` & Epley 1RM) | `WorkoutLogPanel.tsx` (Tab Kỷ lục PR & Huy hiệu `🏆 PR MỚI!`) | Chưa có | API `GET /api/workouts/my/records`: trả về danh sách kỷ lục 1RM của từng bài tập, phân biệt mốc cơ sở (`isBaseline`) và kỷ lục mới (`isPR = true`) | `MEMBER` |
| **WKO-05** | Đồng hồ đếm ngược nghỉ giữa hiệp (`Rest Timer 60–120s`) | `WorkoutLogPanel.tsx` (Thanh đếm ngược Rest Timer trên Mobile) | Chưa có | Component đếm ngược `60s / 90s / 120s` tự động chạy ngay khi đánh dấu xong 1 hiệp tập, có nút `+15s` và `Bỏ qua` | Client UI |

---

## 3. Quy định phải làm đúng

**Tính toán Volume, Epley 1RM và Kỷ lục PR**
- **Kiểm tra dữ liệu hiệp tập:**
  - `setType` chỉ nhận 1 trong 4 giá trị: `"W"`, `"R"`, `"D"`, `"F"`.
  - `reps` là số nguyên `>= 1` và `<= 500`.
  - `weightKg` là số `>= 0` và `<= 1000`.
  - Buổi tập phải có ít nhất 1 bài tập và 1 hiệp tập hợp lệ, nếu rỗng trả lỗi `400 EMPTY_WORKOUT_SESSION`.
- **Không tính 1RM cho hiệp `W`, `D`, `F` hoặc bài `weightKg == 0` (`BR02, BR03`):**
  - Viết hàm thuần `calculateEpley1RM(setType, weightKg, reps)` có unit test kiểm tra:
    - Nếu `setType !== "R"` hoặc `weightKg <= 0` ➔ trả về `null`.
    - Nếu `reps === 1` ➔ trả về `weightKg`.
    - Nếu `reps > 1` ➔ trả về `Math.round(weightKg * (1 + reps / 30) * 100) / 100`.
- **Không gắn `isPR = true` ở lần tập đầu tiên (`BR04`):**
  - Lần đầu tiên hội viên tập bài đó (chưa có dòng nào trong `PersonalRecord` cho `(memberId, exerciseName)`): tạo bản ghi `PersonalRecord` với `isPR = false` (mốc cơ sở).
  - Chỉ từ lần tập thứ 2 trở đi, nếu `new1RM > existingRecord.oneRepMax` thì mới cập nhật `PersonalRecord` và trả về `isPR = true`.
- **Quyền riêng tư nhật ký tập luyện (`SR01`):**
  - Hội viên chỉ được xem, sửa, xóa nhật ký tập luyện của chính mình (`memberId` lấy từ phiên đăng nhập). Thao tác vào buổi tập của người khác trả `403 FORBIDDEN`.

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Màn hình `01_HOME` (`src/mobile-client/App.tsx`, dòng 680–706):**
  - Thẻ màu tím `Card Lilac: Tiến độ tập luyện` hiện đang gọi `setScreen("09_PROFILE")`. Bạn đổi sang mở màn hình Nhật ký tập luyện (`setScreen("10_WORKOUT_LOG")`) và hiển thị tổng số buổi tập thật trong tháng.
- **Màn hình `02_MY_PACKAGE` (`src/mobile-client/App.tsx`, dòng 725–728 & 785–791):**
  - Xóa dòng chữ `<Text>Bản xem thử: lịch tập và biểu đồ gói tập là dữ liệu minh họa...</Text>`.
  - Thay con số cứng `<Text style={styles.miniCardBigNum}>12</Text>` ở dòng 789 bằng số buổi đã tập thật của hội viên.
- **Màn hình Nhật ký tập luyện (`src/mobile-client/src/WorkoutLogPanel.tsx` — tạo mới):**
  - Cho phép chọn bài tập, thêm từng hiệp với nút chọn nhanh loại hiệp `W` / `R` / `D` / `F`, ô nhập `Kg` và `Reps`.
  - Khi bấm hoàn thành hiệp ➔ bật thanh **Rest Timer (`60s` / `90s` / `120s`)**.
  - Khi lưu buổi tập có hiệp phá kỷ lục (`isPR = true`) ➔ hiển thị nhãn vàng **`🏆 KỶ LỤC PR MỚI (1RM: ... kg)`**.

---

## 5. Cách làm

1. Làm trên nhánh `tri` (hoặc `feature/uc13-uc16-mobile`). Trước khi bắt đầu chạy `git checkout main && git pull origin main`.
2. **Database (`backend/prisma/schema.prisma`):**
   - Thêm enum `WorkoutSetType` (`W`, `R`, `D`, `F`).
   - Thêm 4 model theo đúng `SAD Mục 4.9`: `WorkoutSession`, `WorkoutExercise`, `WorkoutSet`, `PersonalRecord`.
   - Thêm dữ liệu mẫu vào `backend/prisma/seed.ts`: tạo sẵn 2 buổi tập mẫu và mốc `PersonalRecord` cơ sở bài `Barbell Bench Press (80kg x 5 reps -> 1RM = 93.33kg)` cho hội viên `HV001` (`minhanh@example.com`) để khi bấm thử nhập `85kg x 5 reps` sẽ nổ ngay huy hiệu **`isPR = true`**!
3. **Backend (`backend/src/modules/workouts/`):**
   - Tạo `WorkoutsModule` (`workouts.module.ts`, `workouts.controller.ts`, `workouts.service.ts`) và đăng ký vào `backend/src/app.module.ts`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên Mobile App với dữ liệu thật**:

1. Đăng nhập Mobile App bằng `minhanh@example.com` (`HV001`), bấm vào thẻ **Tiến độ tập luyện** để mở màn hình **Nhật ký tập luyện**.
2. Bấm **Tạo buổi tập mới**:
   - Thêm bài tập mới chưa từng tập (ví dụ `Back Squat`): nhập Hiệp 1 loại `W` (`60kg x 10`), Hiệp 2 loại `R` (`100kg x 5`).
   - Ngay khi tích hoàn thành hiệp, **Đồng hồ nghỉ Rest Timer (90s)** bắt đầu đếm ngược.
   - Bấm **Lưu buổi tập**: hệ thống tính đúng `totalVolume = 60*10 + 100*5 = 1100 kg`, tính Epley 1RM của hiệp `R` là `116.67 kg` và lưu làm **Mốc cơ sở (`isPR = false`)**.
3. Tạo buổi tập thứ hai cho bài `Back Squat`, nhập hiệp `R` với `105kg x 5 reps` (`1RM = 122.5 kg > 116.67 kg`):
   - Lưu thành công và hiện ngay huy hiệu **`🏆 KỶ LỤC CÁ NHÂN MỚI (PR): 122.5 kg`** (`isPR = true`).
4. Tắt app mở lại vẫn thấy đầy đủ lịch sử các buổi tập và bảng kỷ lục PR từ PostgreSQL.
5. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

**Bạn hoàn toàn độc lập ở `UC13` (không phải chờ bất kỳ ai).**
- Dữ liệu mẫu cần thêm trong `backend/prisma/seed.ts`:
  - Hội viên `HV001` (`minhanh@example.com`): có sẵn 2 buổi tập trong tháng 11/2026 và 2 mốc `PersonalRecord` cơ sở (`Bench Press` & `Deadlift`).

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema & Seed** | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/seed.ts` | Thêm `WorkoutSession`, `WorkoutExercise`, `WorkoutSet`, `PersonalRecord`; seed 2 buổi tập mẫu |
| **Shared Contracts** | `src/shared/src/index.ts` | Thêm `WorkoutSessionDto`, `CreateWorkoutSessionRequest`, `PersonalRecordDto`, `WorkoutSetType` |
| **Backend** | `src/backend/src/modules/workouts/` *(mới)* | Gồm `workouts.module.ts`, `workouts.controller.ts`, `workouts.service.ts`. Đăng ký vào `app.module.ts` |
| **Mobile Client** | `src/mobile-client/src/WorkoutLogPanel.tsx` *(mới)*<br>`src/mobile-client/App.tsx`<br>`src/mobile-client/src/api.ts` | Thêm màn hình Nhật ký tập luyện + Rest Timer + gắn vào `App.tsx` |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/workouts/`) | Mobile (`mobile-client/`) |
| :--- | :--- | :--- | :--- |
| **WKO-01** | `CreateWorkoutSessionRequest`, `WorkoutSessionDto` | `POST /api/workouts` (`createSession` + `calculateEpley1RM`) | `src/WorkoutLogPanel.tsx` (Form tạo buổi tập) |
| **WKO-02** | `UpdateWorkoutSessionRequest` | `PUT /api/workouts/:id`, `DELETE /api/workouts/:id` | `src/WorkoutLogPanel.tsx` (Sửa / Xóa buổi tập) |
| **WKO-03** | `WorkoutHistoryResponse` | `GET /api/workouts/my` (`listMySessions`) | `src/WorkoutLogPanel.tsx` & `App.tsx` (`01_HOME`, `02_MY_PACKAGE`) |
| **WKO-04** | `PersonalRecordDto` | `GET /api/workouts/my/records` (`listMyPersonalRecords`) | `src/WorkoutLogPanel.tsx` (Tab Kỷ lục PR & Huy hiệu PR) |
| **WKO-05** | — | — | `src/WorkoutLogPanel.tsx` (`RestTimerBar` 60–120s) |
