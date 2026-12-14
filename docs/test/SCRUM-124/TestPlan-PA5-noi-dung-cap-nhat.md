# Nội dung cập nhật cho `FitHub-Group13-TestPlan-PA5.docx`

> File gốc ở máy Quyền (`D:\DoAnNMCNPM\PA5\`), không có trên máy Trí, Drive hay repo. Đây là 3 đoạn để dán vào đúng mục khi có file.
> Số liệu 98/98 lấy theo tài liệu nhóm (`00-TONG-QUAN-KE-HOACH-PA5.md`, `01-Tri-…md`) — đối chiếu lại với 2 file Excel bản chốt trước khi dán.

---

## 1. Phạm vi và số lượng kiểm thử (thay số cũ)

- Phạm vi: **19/19 Use Case** (12 UC PA4 + 7 UC PA5), mỗi UC **≥ 3 ca**, tổng **98 ca kiểm thử**.
- Thực hiện qua 3 mốc:

| Đợt | Build | Ngày | Nội dung |
|---|---|---|---|
| 1 | `965648d` | 08/12/2026 | Chạy 60 ca 12 UC PA4, retest `BUG-UC05-002`, dựng khung 38 ca 7 UC PA5; phát hiện `BUG-PA5-UC02-001`, `BUG-PA5-UC16-001` |
| 2 | `5cf1e8f` | 10/12/2026 | Chạy đủ 38 ca 7 UC PA5, bổ sung 37 ảnh UI cho 19/19 UC; phát hiện `BUG-PA5-UC14-001` |
| 3 | `7f2ed1a` | 10/12/2026 | Retest 22 ca liên quan 4 lỗi sau khi sửa: 22/22 Passed |

- Kết quả chốt: **98/98 Passed (100%), 0 Failed, 0 Not Run; 4/4 lỗi Closed.**
- Kiểm tra lại ngày 12/12/2026 trên build `5d28947` (main mới nhất): `BUG-PA5-UC02-001`, `BUG-UC05-002`, `BUG-PA5-UC16-001` vẫn đạt (400 `VALIDATION_ERROR` kèm `fieldErrors`). Minh chứng: `evidence/5d28947/retest-4-bugs.json`.

## 2. Môi trường kiểm thử (bổ sung)

| Thành phần | Cấu hình |
|---|---|
| Backend API | NestJS chạy bằng `tsx` (`npm run dev:api`), cổng 3000 |
| Thời gian | `tools/qa-clock.mjs` cố định đồng hồ để ca phụ thuộc ngày giờ chạy lặp lại được |
| Cơ sở dữ liệu | PostgreSQL riêng `fithub_test` (cô lập với dữ liệu demo), kiểm dữ liệu qua Prisma |
| Giao diện | Chụp UI bằng Playwright: Web Admin/PT `1280×960`, Mobile Expo Web `390×844` |
| Thông báo đẩy | `pushMode=SIMULATED` |
| AI | `AI_PROVIDER_MODE=FAKE`; riêng ca `503 AI_UNAVAILABLE` chạy mode `GEMINI` |
| Trình duyệt | Microsoft Edge (Chromium) |

Phương pháp: grey-box — mỗi ca kiểm 3 lớp: API (mã HTTP, `code`, `fieldErrors`), DB (bản ghi sau thao tác), UI (ảnh chụp).

## 3. Kiểm thử tự động (mục mới)

- Công cụ: Katalon (project `Katalon-FitHub-PA5`, Test Suite `TS_PA5_FitHub_Web`).
- Phạm vi: 2 UC Web không phụ thuộc AI key/VNPay — **UC02 Đăng nhập**, **UC17 Báo cáo vận hành**; mỗi UC 1 luồng đúng + 1 luồng lỗi = **4 kịch bản**.

| Mã | UC | Kịch bản | Kết quả mong đợi (bước Verify) |
|---|---|---|---|
| TC_AUTO_UC02_01 | UC02 | Admin đăng nhập hợp lệ | Có nút Đăng xuất, tên "Nguyễn Hữu Quyền", menu Báo cáo vận hành; rời `#/login` |
| TC_AUTO_UC02_02 | UC02 | Đăng nhập sai mật khẩu | Hiện "Thông tin đăng nhập hoặc mật khẩu không chính xác.", vẫn ở `#/login` |
| TC_AUTO_UC17_01 | UC17 | Báo cáo 01/12–10/12/2026, nhóm theo Ngày | Hiện "Đã thu", "Thu tiền và hoạt động theo kỳ", "Giờ cao điểm check-in"; không có lỗi khoảng ngày |
| TC_AUTO_UC17_02 | UC17 | Từ ngày 10/12 > Đến ngày 01/12 | Hiện "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc."; trang không mất số liệu |

- Tiêu chí đạt: 4/4 kịch bản Passed, chạy Test Suite 2 lần liên tiếp đều xanh.
- Kết quả: *(điền sau khi chạy trên Katalon — kèm ảnh Log Viewer)*.
