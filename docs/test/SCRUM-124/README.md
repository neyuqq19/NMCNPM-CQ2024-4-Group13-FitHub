# SCRUM-124 — Kiểm thử tự động Katalon Studio (PA5 mục c)

Người thực hiện: Trí. Công cụ: Katalon Studio 11.8.0, trình duyệt Edge Chromium.

| Ca | UC | Nội dung | Kết quả |
|---|---|---|---|
| `TC_AUTO_UC02_01` | UC02 | Đăng nhập Admin hợp lệ trên Web Admin | Passed |
| `TC_AUTO_UC02_02` | UC02 | Đăng nhập sai bị từ chối | Passed |
| `TC_AUTO_UC17_01` | UC17 | Xem báo cáo vận hành với khoảng ngày hợp lệ | Passed |
| `TC_AUTO_UC17_02` | UC17 | Khoảng ngày ngược (Từ ngày > Đến ngày) bị báo lỗi | Passed |

Test Suite `TS_PA5_FitHub_Web` chạy 2 lần ngày 14/12/2026 (01:00:28 và 01:01:49), cả hai đều 4/4 Passed.

## Nội dung thư mục

- `Katalon-FitHub-PA5/` — project Katalon Studio (mở bằng `Katalon-FitHub-PA5.prj`). Report HTML/CSV/JUnit của 2 lần chạy nằm trong `Reports/`.
- `evidence/` — ảnh Job Progress, Log Viewer 4/4 và ảnh màn hình từng ca.
- `Automated-Testing-Report-PA5.docx` — báo cáo kiểm thử tự động.
- `FitHub-Group13-TestPlan-PA5.docx` — Test Plan PA5 đã đồng bộ số liệu.
- `KatalonRecorder-FitHub-PA5.html` — bản dự phòng chạy bằng tiện ích Katalon Recorder.
- `HUONG-DAN-KATALON.md` — cách chạy và lỗi hay gặp.
- `TestPlan-PA5-noi-dung-cap-nhat.md` — các đoạn đã cập nhật vào Test Plan (SCRUM-126).
- `tools/` — `recorder_check.mjs`, `replay_check.mjs`: chạy lại đúng các bước 4 kịch bản bằng Playwright/Edge, không cần Katalon (chạy trong `src/web-client`, cần `QA_PASSWORD`). Ảnh của lần chạy này nằm trong `replay-evidence/`.
- `tools/make_project.py` — script dựng project Katalon (không ghi đè project có sẵn nếu thiếu `--force`).
- `tools/build_autoreport.js`, `tools/build_testplan.js` (+ `uc_list.json`) — tạo lại 2 file Word (`npm install` trong `tools/` rồi `node build_autoreport.js`). `Automated-Testing-Report-PA5.pdf` là bản PDF của báo cáo.

Slide 11–14 phần kiểm thử (SCRUM-127) nằm ở `../SCRUM-127/`.

## Chạy lại

1. Bật app trong `src` (`npm run db:local`, `npm run dev:api`, `npm run dev:web`), mở được `http://127.0.0.1:5173/#/login`.
2. Đặt biến môi trường `QA_PASSWORD` bằng mật khẩu demo của seed (hoặc nhập `ADMIN_PASSWORD` trong Profile, không lưu lại).
3. Mở project trong Katalon Studio → chạy `Test Suites/TS_PA5_FitHub_Web` bằng Edge Chromium.

Mật khẩu demo không có trong repo; trong `Reports/` các bước nhập mật khẩu đã được che `***`.
