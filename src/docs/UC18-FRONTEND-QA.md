# Bàn giao UC18 — Kế hoạch tập trên Mobile

Từ trang chủ hội viên, mở **Kế hoạch tập bằng AI**. Danh mục dụng cụ lấy từ API thư viện bài tập. Mobile gọi backend FitHub để tạo bản nháp, áp dụng phiên bản đã duyệt và tải kế hoạch hiện tại.

| Tình huống | Kết quả cần kiểm tra |
|---|---|
| Chọn 2–6 buổi, đủ ngày rảnh, 45 hoặc 60 phút, dụng cụ và khai báo sức khỏe | Hội viên rà soát thông tin rồi yêu cầu tạo bản nháp. |
| Khai báo giới hạn cần đánh giá an toàn | Hiện phản hồi của backend và giữ form để xem lại. |
| Bản nháp hợp lệ | Hiển thị lịch từng ngày và thông số bài tập. Hội viên xác nhận trước khi áp dụng. |
| Có bản nháp mới hơn khi áp dụng | Hiển thị xung đột phiên bản và cho tạo lại. |
| Đã áp dụng | Mở lại màn hình để xem kế hoạch hiện tại từ server. |

Tại thư mục src, dùng PostgreSQL local fithub_test theo hướng dẫn test:mobile của repo. PowerShell:

```powershell
$env:AI_PROVIDER_MODE = 'FAKE'
npm run db:generate
npm run typecheck
npm run test:mobile -- tests/training-plan.spec.ts
```

Playwright dùng hội viên test riêng và HTTP thật. Chế độ FAKE thay nhà cung cấp AI ở backend để chạy lại được mà không cần khóa Gemini. Các kết quả và câu trả lời sức khỏe thuộc dữ liệu kiểm thử.
Ảnh kế hoạch hiện tại của tài khoản kiểm thử sau khi tải lại màn hình. [Xem minh chứng](../../evidence/UC18/frontend/ke-hoach-hien-tai.png)
