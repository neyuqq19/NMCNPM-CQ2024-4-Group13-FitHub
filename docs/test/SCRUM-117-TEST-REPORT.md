# Báo cáo kiểm thử SCRUM-117 — Tổng hợp Đợt 1, Đợt 2 & Retest PA5

Người kiểm thử: Nguyễn Trần Minh Trí  
Ngày cập nhật: 10/12/2026  
Build Đợt 1 (12 UC PA4): `965648d` (`origin/main`, merge PR #35) — chạy ngày `08/12/2026`  
Build Đợt 2 (7 UC mới PA5): `5cf1e8f` (`origin/main`, merge PR #40 `c7ecc60`) — chạy ngày `10/12/2026`  
Build Đợt 3 (Fix 4 lỗi QA & Retest): `7f2ed1a` (`origin/main`, sửa lỗi `UC02, UC05, UC14, UC16`) — chạy ngày `10/12/2026`

Môi trường: API backend chạy bằng `tsx` kèm đồng hồ kiểm thử (`tools/qa-clock.mjs`), PostgreSQL local `fithub_test` (`127.0.0.1:55432`). Các ca được kiểm qua API, đối chiếu DB bằng Prisma và chụp ảnh màn hình UI thực tế bằng Playwright (`msedge`) trên Web Admin/PT (`127.0.0.1:5174`, `1280x960`) và Mobile Expo Web (`127.0.0.1:8082`, `390x844`) cho toàn bộ 19/19 UC + màn hình `smoke/`. Các dịch vụ ngoài trong Đợt 2: `UC11` dùng `pushMode=SIMULATED`; `UC18`/`UC19` dùng `AI_PROVIDER_MODE=FAKE` (riêng `TC-UC18-005` bật API phụ cổng `3002` với `AI_PROVIDER_MODE=GEMINI` và `GEMINI_API_KEY` chưa cấu hình để kiểm thật `503 AI_UNAVAILABLE`).

## Kết quả tổng hợp cuối cùng (sau Retest trên `7f2ed1a`)

| Nhóm | Số ca | Passed | Failed | Not Run |
|---|---:|---:|---:|---:|
| 12 UC PA4 (`UC01–08, UC10, UC13, UC15, UC16`) — Đợt 1 `965648d` + Retest `7f2ed1a` (`UC02, 05, 16`) | 60 | 60 | 0 | 0 |
| 7 UC mới PA5 (`UC09, 11, 12, 14, 17, 18, 19`) — Đợt 2 `5cf1e8f` + Retest `7f2ed1a` (`UC14`) | 38 | 38 | 0 | 0 |
| **Tổng (19/19 Use Cases)** | **98** | **98** | **0** | **0** |

Toàn bộ `22` ca thuộc 4 UC đã fix (`UC02`, `UC05`, `UC14`, `UC16`) đã được chạy lại trên `7f2ed1a` và đạt **22/22 Passed** (`retest-BUG-UC05-002.json` trả verdict `PASS — lỗi đã được sửa`).

## Lỗi (đã xử lý & đóng toàn bộ)

| Mã | UC | Mức | Trạng thái | Nội dung & Kết quả Retest (`7f2ed1a`) |
|---|---|---|---|---|
| `BUG-UC05-002` | UC05 | Low | **Closed** | Đã gắn `createDtoValidationPipe(ConfirmDto)` trong `sales.module.ts`: thiếu trường trả 400 `VALIDATION_ERROR` kèm đầy đủ `fieldErrors.idempotencyKey`, `fieldErrors.amount`. |
| `BUG-PA5-UC02-001` | UC02 | Low | **Closed** | Đã gắn `createDtoValidationPipe(LoginDto)` trong `auth.controller.ts`: thiếu trường hoặc `deviceId` sai UUID khi chạy `tsx` trả 400 `VALIDATION_ERROR`, không cấp token. |
| `BUG-PA5-UC16-001` | UC16 | Low | **Closed** | Đã sửa `notifications.service.ts` (`registerDevice`) trả 400 `VALIDATION_ERROR` kèm `fieldErrors.platform` khi `platform="TV"`; `TC-UC16-004` retest Passed. |
| `BUG-PA5-UC14-001` | UC14 | Medium | **Closed** | Đã sửa `progress.service.ts:239` dùng `wsess."performedOn" < ${from}::date` (tránh lệch múi giờ `Asia/Ho_Chi_Minh`); `TC-UC14-001` retest trả `isBaseline=true, isPR=false` (6/6 Passed). |

## Ghi chú phạm vi & điều kiện môi trường

- **UC01:** build tạo tài khoản `ACTIVE` ngay khi tự đăng ký, không qua OTP (commit `b8b876d`); OTP chỉ còn dùng cho tài khoản tạo tại quầy.
- **Chưa kiểm được ở Đợt 1:** nhánh gửi lại OTP trước 60 giây (`RESEND_API_KEY` trống) và Rest Timer UI Mobile của `UC13`.
- **Ảnh UI:** Đã chụp ảnh màn hình UI thực tế (`web-*.png`, `mobile-*.png`) cho đủ 19/19 Use Cases và thư mục `smoke/` qua `tools/qa/capture-ui.mjs`.
- **Khác biệt tên gọi:** build dùng `OPERATIONAL` (thiết bị) và `ISSUED` (hóa đơn).

## Tệp trong `docs/test/SCRUM-117/`

- `PA5-FitHub-Test-Cases.xlsx`, `PA5-FitHub-Test-Report.xlsx` — hai file nộp (đủ 19 UC, **98/98 Passed**, `0 Failed`, `0 Not Run`, 4/4 bug `Closed`). Link minh chứng trong `Remark` trỏ tương đối tới `evidence/`.
- `evidence/965648d/`, `evidence/5cf1e8f/` & `evidence/7f2ed1a/` — request/response, dữ liệu DB (`api-db.json`, `retest-BUG-UC05-002.json`) và ảnh chụp UI thực tế (`web-*.png`, `mobile-*.png`, `smoke/*.png`), token/mật khẩu/QR đã che `***`.
- `results/965648d.json` (60 ca Đợt 1), `results/5cf1e8f.json` (38 ca Đợt 2) và `results/7f2ed1a.json` (22 ca Retest Đợt 3).
- `tools/` — script chạy kiểm thử (`qa/uc01.mjs`–`uc19.mjs`), chụp UI (`qa/capture-ui.mjs`) và dựng Excel (`fill_test_cases.py`, `build_report.py`).
