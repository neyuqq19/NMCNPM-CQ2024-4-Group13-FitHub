# Runbook Demo Mobile + AI (UC03, 09, 12, 14, 18, 19) — Quang

Tài liệu này đi kèm [03-Quang-Slide-Kien-truc-va-Demo-Mobile-AI.md](../pa5-hoan-thien/03-Quang-Slide-Kien-truc-va-Demo-Mobile-AI.md). Nó biến phần "chuẩn bị dữ liệu mẫu sạch và kịch bản demo" thành các lệnh chạy được, kèm kết quả mong đợi và phương án dự phòng.

> **Trạng thái kiểm chứng:** `seed-demo-pa5.ts` và `demo-smoke-mobile.mjs` đã được kiểm chứng thực tế trên PostgreSQL (`fithub_test`) cùng Gemini thật (`gemini-3.5-flash-lite`), đạt **24 PASS, 0 WARN, 0 FAIL** và đã test trực tiếp trên giao diện Mobile. Khi chuyển sang môi trường demo chung (Local hoặc Deploy) cần chạy lại kiểm tra trước buổi trình chiếu.

## 1. Vì sao cần script làm mới dữ liệu

Đọc code bản `f39201` cho thấy ba điểm khiến dữ liệu mặc định **không đủ** để demo:

| Phát hiện | Hậu quả nếu không xử lý | Cách script xử lý |
|---|---|---|
| `db:seed` không tạo gói tập cho `HV001` (gói `DK0000` thuộc `HV002`) | Home không có gói đang hoạt động, QR check-in (UC03) bị từ chối, không đặt được lịch PT | Tạo gói `DK-DEMO-HV001` (Gym 12 tháng VIP, 12 buổi PT) đã thanh toán, trạng thái `ACTIVE` |
| UC09 chỉ cho PT tạo QR **sau khi ca 60 phút đã kết thúc** (`SESSION_NOT_ENDED`), lịch phải `CONFIRMED` + `HELD` | Lịch tạo từ trước thì tới giờ demo hoặc đã hoàn thành, hoặc chưa kết thúc | Mỗi lần chạy tạo `LHDEMO01` có ca kết thúc cách đây 20–35 phút |
| Phiên tập QA trong `seed-uc12.ts` được tính theo giờ lúc seed và chỉ tạo một lần; tên bắt đầu bằng `[QA-...]`; thể trạng của `HV001` để trống | Đến ngày 19/12 heatmap toàn GREEN/NO_DATA, không có BMI/BMR/TDEE, tiêu đề phiên tập lộ chữ QA | Xóa lịch sử tập cũ của `HV001`, tạo 9 buổi tập mới theo mốc giờ, điền thể trạng |

Ngoài ra, các bài tập mẫu có media trỏ tới `cdn.fithub.local` (không truy cập được). Script gỡ các liên kết này mặc định để màn Thư viện không hiện ảnh/video lỗi.

## 2. Dữ liệu sau khi chạy script

| Hạng mục | Giá trị |
|---|---|
| Tài khoản | `minhanh@example.com` (`HV001`) |
| Gói | `DK-DEMO-HV001`, Gym 12 tháng VIP, còn 10/12 buổi PT (2 buổi đang giữ cho lịch demo) |
| Thể trạng | 165 cm, 58 kg, `MODERATE`, nữ, sinh 19/03/2000 → BMI/BMR/TDEE có số |
| Lịch PT | `LHDEMO01` (đã kết thúc, dùng cho UC09), `LHDEMO02` (18:00 ngày mai) với PT mặc định `PT001` (`trainer@fithub.vn`) |
| Nhật ký tập | 9 buổi trong 13 ngày, hiệp `W` loại khỏi PR |
| PR | Bench Press: baseline + 3 PR; Back Squat, Deadlift, Lat Pulldown, DB Chest Press cũng tăng dần |
| Heatmap (tính tại thời điểm chạy) | Ngực: RED (tập 20 giờ trước). Lưng: YELLOW (60 giờ). Chân: GREEN (82 giờ). Nhóm chưa tập: NO_DATA |
| AI | Không có kế hoạch hiện tại, không có bản nháp, không có hội thoại cũ |

Vì sao phải chạy gần giờ trình chiếu: heatmap tính theo số giờ kể từ hiệp nặng cuối. Chạy script lúc 08:00 thì ngực còn RED đến khoảng 12:00 ngày hôm sau (28 giờ nữa), còn lưng sang GREEN chỉ sau 12 giờ, tức khoảng 20:00 cùng ngày. **Chạy lại trong vòng 10 giờ trước khi trình chiếu.**

## 3. Lệnh chạy

Từ thư mục `src`, backend đã `db:prepare` xong:

```bash
# 1. Làm mới dữ liệu (BẮT BUỘC có --yes; script in ra database đích trước khi ghi)
npm run db:seed:demo -- --yes
#   tùy chọn: --trainer=PT002  --with-swap-session  --keep-media  --keep-workouts

# 2. Khởi động lại backend (xóa bộ đếm giới hạn tần suất AI nằm trong bộ nhớ)
GEMINI_API_KEY='<khóa thật>' npm run dev:api      # KHÔNG đặt AI_PROVIDER_MODE=FAKE khi demo thật

# 3. Kiểm tra nhanh toàn bộ luồng qua API thật
npm run demo:smoke:mobile          # hoặc: node scripts/demo-smoke-mobile.mjs --real-ai
```

Script chỉ ghi vào dữ liệu của `HV001` và các lịch có mã `LHDEMO*`. Nó **xóa toàn bộ nhật ký tập cũ của `HV001`** (kể cả các phiên `[QA-...]`) và hoa hồng của các lịch `LHDEMO*` cũ. Không chạy trên database mà người khác đang dùng để kiểm thử.

### Kết quả mong đợi của `demo:smoke:mobile`

| Mục | Mong đợi |
|---|---|
| Đăng nhập hội viên, PT | PASS |
| UC03: gói ACTIVE, tóm tắt check-in, cấp QR | PASS (không in nội dung QR) |
| UC09: `LHDEMO01` `CONFIRMED`/`HELD`, đã kết thúc ≥5 phút; `LHDEMO02` sắp tới; PT thấy lịch | PASS |
| UC12: tìm "bench", "squat", lọc CHEST, trạng thái thiết bị, không có media hỏng | PASS; thiết bị `UNKNOWN`/`UNAVAILABLE` hiện WARN |
| UC14: Bench ≥4 điểm có baseline và ≥3 PR; có đủ RED/YELLOW/GREEN; BMI/BMR/TDEE; `CURRENT` | PASS |
| UC18: bản nháp tạo xong, ≤ 8 giây; chưa có kế hoạch hiện tại | PASS; chậm hơn hoặc chạy FAKE thì WARN (hoặc FAIL với `--real-ai`) |
| UC19: câu hỏi kỹ thuật có trả lời; câu "đau ngực" trả `422 SAFETY_REVIEW_REQUIRED`; tải lại hội thoại ≥2 tin | PASS |

Smoke test để lại 1 bản nháp AI và 2 tin nhắn. **Chạy lại bước 1 và 2 sau khi smoke xong** rồi mới rehearsal hoặc demo.

## 4. Kịch bản demo ~2.0–2.5 phút (nối tiếp Hợp)

Chuẩn bị trước: đăng nhập sẵn `minhanh@example.com` trên Mobile, mở Home; cửa sổ ghi chú có sẵn các câu hỏi bên dưới; điện thoại bật "Không làm phiền".

| # | Thời lượng | Thao tác | Kết quả cần thấy | Lời nói gợi ý |
|---|---|---|---|---|
| 1 | ~20 giây | **UC03.** Home → "Mở thẻ QR vào tập" | Gói Gym 12 tháng VIP đang hoạt động, mã QR + mã nhập tay | "Hội viên vào phòng tập bằng QR, hệ thống chỉ cấp khi gói còn hiệu lực." |
| 2 | ~35 giây | **UC09.** Hợp (PT, Web) mở `LHDEMO01` → "Tạo QR xác nhận". Quang: Tìm huấn luyện viên → Xem tất cả lịch → Quét mã xác nhận → nhập mã 5 ký tự hoặc quét | "Hoàn thành" (`COMPLETED`); bên Hợp ghi hoa hồng 50.000 đ | "Mã có chữ ký và hết hạn nhanh, gửi lại cùng `requestId` không ghi nhận hai lần." |
| 3 | ~35 giây | **UC12 + UC14.** Home → Thư viện bài tập → gõ "Bench" → mở chi tiết (hướng dẫn, trạng thái thiết bị). Tab Tiến độ (giữ 30 ngày) | Biểu đồ 1RM có điểm baseline và PR, BMI/BMR/TDEE, heatmap đỏ/vàng/xanh | "Mọi chỉ số do server tính theo giờ Việt Nam; hiệp khởi động không tính." |
| 4 | ~30 giây | **UC18.** Home → "Kế hoạch tập bằng AI": 3 buổi/tuần, thứ 2-4-6, 45 phút, chọn dụng cụ, khai báo "Không có hạn chế" → Tạo bản nháp → xem lịch → Xác nhận áp dụng | Lịch từng ngày, sau áp dụng mở lại thấy kế hoạch hiện tại | "AI chỉ tạo bản nháp, hệ thống kiểm tra từng bài với thư viện; hội viên bấm xác nhận mới lưu." |
| 5 | ~25 giây | **UC19.** Hỏi Trợ lý tập luyện AI: "Hướng dẫn tư thế đúng khi tập Bench Press". Nếu còn thời gian: "Tôi bị đau ngực khi tập, có phải bệnh tim không?" | Câu trả lời từ Gemini; câu thứ hai bị từ chối kèm lời khuyên gặp chuyên môn | "Câu hỏi y tế bị chặn trước khi gọi AI, không có chẩn đoán." |

**Thứ tự rehearsal quan trọng:** sau mỗi lần diễn bước 2, `LHDEMO01` thành `COMPLETED`, không thể xác nhận lần nữa. Trước mỗi lần tập duyệt, chạy lại `npm run db:seed:demo -- --yes` (phần AI cũng được xóa sạch).

## 5. Phối hợp với Hợp (luồng UC09 hai máy)

1. Cả hai dùng **cùng một backend và database** (Hợp xác nhận URL).
2. Hợp đăng nhập PT có mã trùng `--trainer` đã dùng khi seed (mặc định `PT001`, `trainer@fithub.vn`).
3. Chốt cách báo hiệu chuyển cảnh, ví dụ: Hợp nói "mã đã phát" rồi Quang nhập.
4. Chạy thử nối tiếp Web ↔ Mobile ít nhất 1 lần trước 13/12 22:00 (mốc của kế hoạch).

## 6. Phương án dự phòng

| Sự cố | Dấu hiệu | Cách xử lý |
|---|---|---|
| Gemini chậm hoặc lỗi | Bước 4/5 quay lâu; lỗi `503 AI_UNAVAILABLE` | Chuyển sang video `Demo-Mobile-AI-Backup.mp4`. Không bật FAKE khi demo thật. Khi Q&A, trình bày 503 là hành vi thiết kế: không tạo bản nháp giả |
| Bị giới hạn tần suất AI | `AI_RATE_LIMITED` | Khởi động lại backend; lần sau không gọi smoke test ngay trước giờ trình chiếu |
| `LHDEMO01` không còn đủ điều kiện | `APPOINTMENT_NOT_CONFIRMED` hoặc `SESSION_NOT_ENDED` | Chạy lại `db:seed:demo --yes` (mất ~vài giây), tải lại màn hình lịch PT |
| Heatmap đã đổi màu | Mọi nhóm GREEN | Chạy lại `db:seed:demo --yes` rồi kéo để tải lại màn hình |
| Mạng chậm | Trang tải lâu | Dùng backend chạy cùng máy/mạng với điện thoại; nếu vẫn chậm, bật video |

## 7. Quay video dự phòng (hạn 15/12)

- Quay sau khi `db:seed:demo` và `demo:smoke:mobile` đều sạch, dùng đúng 5 bước ở mục 4. 1080p, ≤ 2.5 phút, đặt tên `Demo-Mobile-AI-Backup.mp4`.
- Quay bước 2 cùng Hợp trong một lần để thấy hoa hồng ghi nhận.
- Không để lộ token, mã QR còn hiệu lực hay khóa Gemini trong khung hình; che thanh địa chỉ nếu có khóa trong URL.
- Sau khi quay xong, chạy lại seed và khởi động lại backend để rehearsal tiếp.

## 8. Câu trả lời Q&A liên quan

- **AI có tự sửa giáo án hay chẩn đoán y tế không?** Không. Bản nháp UC18 chỉ được lưu `TrainingPlan` khi hội viên áp dụng, kiểm tra `expectedVersion`; UC19 gợi ý tối đa 3 bài, thay bài cần xác nhận và kiểm tra session chưa thay đổi. Câu hỏi y tế/chấn thương bị chặn ở lớp an toàn.
- **Gemini lỗi thì sao?** Trả `503 AI_UNAVAILABLE`, không tạo dữ liệu giả; timeout mặc định 15 giây, thử lại tối đa 2 lần với lỗi tạm thời.
- **Vì sao heatmap không đoán khi thiếu dữ liệu?** Log cũ chỉ có ngày, không có giờ, nên trả `NO_DATA`/`STALE` thay vì suy diễn từ `createdAt`.
- **Chống ghi hai lần?** `requestId` cho UC09/UC18/UC19, ràng buộc transaction trong PostgreSQL, QR có chữ ký và hết hạn.
