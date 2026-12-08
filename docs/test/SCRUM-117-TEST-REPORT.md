# Báo cáo kiểm thử SCRUM-117 — Đợt 1 PA5

Người kiểm thử: Nguyễn Trần Minh Trí · Ngày chạy: 08/12/2026 · Build: `965648d` (origin/main, merge PR #35)

Môi trường: API backend chạy bằng tsx kèm đồng hồ kiểm thử (`tools/qa-clock.mjs`), PostgreSQL local `fithub_test`. Các ca được kiểm qua API và đối chiếu DB bằng Prisma. Đợt này **chưa chụp ảnh UI**.

## Kết quả

| Nhóm | Số ca | Passed | Failed | Not Run |
|---|---|---|---|---|
| 24 ca PA4 chạy lại (UC03 7, UC05 8, UC08 9) | 24 | 24 | 0 | 0 |
| 36 ca mới của 9 UC PA4 (UC01, 02, 04, 06, 07, 10, 13, 15, 16) | 36 | 35 | 1 | 0 |
| Khung ca 7 UC PA5 (UC09 6, UC11 6, UC12 5, UC14 6, UC17 5, UC18 5, UC19 5) | 38 | 0 | 0 | 38 |
| **Tổng** | **98** | **59** | **1** | **38** |

Ca Failed duy nhất là `TC-UC16-004`.

## Lỗi

| Mã | Mức | Trạng thái | Nội dung |
|---|---|---|---|
| BUG-UC05-002 | Low | Open | Retest 08/12 không đạt: confirm thiếu trường trả 400 `VALIDATION_ERROR` nhưng không có `fieldErrors`. |
| BUG-PA5-UC02-001 | Low | Open | Khi chạy tsx: login thiếu trường trả 500; `deviceId` sai định dạng vẫn đăng nhập được. |
| BUG-PA5-UC16-001 | Low | Open (mới) | Đăng ký thiết bị với platform sai trả `INVALID_PLATFORM` thay vì `VALIDATION_ERROR`. |

## Cần nhóm xác nhận

- **UC01:** build hiện tại tạo tài khoản ACTIVE ngay khi tự đăng ký, không qua OTP (commit `b8b876d`), trong khi file giao vẫn mô tả bước OTP. Các ca UC01 đã viết theo hành vi hiện tại; OTP chỉ còn dùng cho tài khoản tạo tại quầy.
- **Chưa kiểm được:**
  - Nhánh gửi lại OTP trước 60 giây: local thiếu `RESEND_API_KEY` nên API trả 503.
  - Rest Timer của UC13: là phần UI Mobile.
- **Khung ca 7 UC PA5:** dựng từ tài liệu PA5 trong repo (`src/docs/api-contracts`, `src/docs/QUANG-PA5-QA-GUIDE.md`, `docs/test/SCRUM-114-ACCEPTANCE.md`) vì chưa có file `Tri-Kiem-thu.md`. Nhãn D01–D08 mới chỉ gắn chắc D04 (BMI/TDEE).
- **Khác biệt tên gọi giữa build và file giao:**
  - Trạng thái thiết bị: build dùng `OPERATIONAL`, file giao ghi `AVAILABLE`.
  - Trạng thái hóa đơn: build dùng `ISSUED`, file giao ghi `SIMULATED`.

## Tệp trong `docs/test/SCRUM-117/`

- `PA5-FitHub-Test-Cases.xlsx`, `PA5-FitHub-Test-Report.xlsx` — hai file nộp. Link minh chứng trong Remark trỏ tương đối tới thư mục `evidence/` bên cạnh.
- `evidence/965648d/UCxx/TC-.../api-db.json` — request/response và dữ liệu DB của từng ca, token/mật khẩu/QR đã che `***`.
- `evidence/965648d/UC05/retest-BUG-UC05-002.json`, `evidence/bdd6f6f/...` — retest lỗi ngày 08/12 và 05/12.
- `results/965648d.json` — kết quả tổng hợp do script ghi.
- `tools/` — script đã dùng:
  - `qa/*.mjs` chạy ca. Chạy trong `src/backend`, cần biến môi trường `QA_PASSWORD` (mật khẩu demo của seed) và `QA_FIXTURE_PASSWORD`.
  - `fill_test_cases.py` điền file Test Cases; `build_report.py` dựng file Report.
  - Các đường dẫn gốc trong script trỏ tới thư mục làm việc `D:\Project\PA5-Kiem-thu` của người chạy.
