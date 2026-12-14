# Katalon — PA5 mục c (UC02 + UC17, 4 kịch bản)

## Tình trạng 12/12/2026

- Katalon Studio 11.8.0 đã cài ở `D:\Tools\Katalon\Katalon_Studio_Windows_64-11.8.0` (lối tắt Desktop).
- **Bị chặn:** Katalon Studio bắt đăng nhập, tài khoản Katalon không nhận email cá nhân (Gmail…) và không tạo được tài khoản khác.
- Project Studio dựng sẵn: `Katalon-FitHub-PA5\` (4 test case + `TS_PA5_FitHub_Web`) — dùng ngay khi có tài khoản đăng nhập được.
- **Phương án dự phòng (không cần tài khoản): Katalon Recorder** — tiện ích trình duyệt của hãng Katalon.
  File bộ test: `KatalonRecorder-FitHub-PA5.html` (4 ca). Đã chạy lại đúng các lệnh trong file bằng Playwright/Edge 2 lần: 4/4 PASSED.

## Chạy bằng Katalon Recorder

1. App phải đang chạy (`npm run db:local`, `npm run dev:api`, `npm run dev:web` trong `src`), mở được `http://127.0.0.1:5173/#/login`.
2. Cài tiện ích **Katalon Recorder (Selenium tests generator)** từ Chrome Web Store (dùng được trên Brave/Edge) hoặc Edge Add-ons.
3. Bấm biểu tượng Katalon Recorder → **Open test suite** (biểu tượng thư mục) → chọn `KatalonRecorder-FitHub-PA5.html`.
4. Ở 3 ca `TC_AUTO_UC02_01`, `TC_AUTO_UC17_01`, `TC_AUTO_UC17_02`: dòng đầu `store`, sửa Target `NHAP_MAT_KHAU_DEMO` thành mật khẩu demo của seed.
5. Bấm **Play Suite**. Tất cả ca xanh → chụp màn hình cửa sổ Recorder (danh sách ca + Log) gửi nhóm.
6. Không lưu file sau khi điền mật khẩu (hoặc đổi lại `NHAP_MAT_KHAU_DEMO` trước khi lưu/nộp).

## Kiểm tra lại không cần Katalon

```powershell
cd D:\Project\NMCNPM-CQ2024-4-Group13-FitHub\src\web-client; $env:QA_PASSWORD='<mật khẩu demo>'; node D:\Project\PA5-Kiem-thu\katalon\recorder_check.mjs
```

## Lỗi hay gặp

- Ca đăng nhập Admin fail: Admin bị khóa 15 phút do sai mật khẩu 5 lần → đợi, kiểm tra lại mật khẩu.
- `ERR_CONNECTION_REFUSED`: app chưa bật hoặc dùng `localhost` thay vì `127.0.0.1`.

## Kết quả chạy 14/12/2026 (Katalon Studio 11.8.0)

- Chạy Test Suite `TS_PA5_FitHub_Web` bằng **Edge Chromium** (nút Run → mũi tên → Edge Chromium). Chrome mặc định báo `SessionNotCreatedException` trên máy này.
- 2 lần liên tiếp (01:00:28 và 01:01:49) đều **4/4 Passed**. Report HTML/CSV/JUnit nằm trong `Reports/`, ảnh minh chứng trong `../evidence/`.
- Mật khẩu demo: để trống `ADMIN_PASSWORD` trong Profile; script đọc biến môi trường `QA_PASSWORD` lúc chạy.
- Lưu ý: bước `setText` của Katalon ghi giá trị nhập vào log. Sau mỗi lần chạy, che mật khẩu trong `Reports/` (đã che `***` cho các lần chạy ngày 14/12) trước khi nộp hoặc chia sẻ project.
