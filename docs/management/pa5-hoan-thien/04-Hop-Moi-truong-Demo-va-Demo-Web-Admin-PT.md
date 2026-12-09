# Hướng dẫn Nhiệm vụ — Trịnh Văn Hợp (`24120443`)

**Vai trò trong PA5:** Trưởng nhóm kỹ thuật Demo & Vận hành — phụ trách **chốt môi trường chạy Demo ổn định**, soạn **Slide Kịch bản Demo (Slide 15–16)**, trực tiếp **Demo luồng Web Admin & PT**, và **quay video dự phòng Web**.  
**Mốc bàn giao bắt buộc:**
- **11/12/2026 (22:00):** Chốt phương án môi trường Demo chính thức (Deploy URL hay Local 1 máy) và gửi link + tài khoản Demo cho cả nhóm kiểm tra.
- **13/12/2026 (22:00):** Chạy thông toàn bộ kịch bản Web ↔ Mobile cùng Quang (đặc biệt khớp giờ của buổi PT `UC09` để không bị chặn điều kiện thời gian).
- **15/12/2026 (22:00):** Gửi **Slide 15–16** cho Liệu + nộp **Video backup Demo Web Admin/PT (1080p, <= 2.5 phút)**.

---

## 1. Nhiệm vụ 1: Chuẩn bị & Khóa ổn định Môi trường Demo

Tham khảo cấu hình chuẩn tại `D:\DoAnNMCNPM\Group13-FitHub\DEPLOY.md` và `src\package.json`:

### Phương án A — Demo trên môi trường Deploy (Ưu tiên nếu mạng ổn định & có sẵn Railway/Vercel)
- **Database:** Supabase (`33` migrations đã áp dụng + đã chạy seed dữ liệu sạch).
- **Backend API (Railway):**
  - Đặt **`NODE_ENV=staging`** nếu cần dùng nút mô phỏng thanh toán VNPay (`POST /api/payments/:id/vnpay-simulate`, vì `DEPLOY.md` ghi rõ route này bị khóa khi `NODE_ENV=production`).
  - Bắt buộc cấu hình đủ `GEMINI_API_KEY`, `SESSION_SECRET`, `CHECKIN_SIGNING_SECRET`, `PT_COMPLETION_SECRET`, `PT_COMMISSION_PER_SESSION_VND=50000`.
  - Xác nhận `GET https://<railway-domain>/api/health` trả `200 OK`.
- **Web Portal (Vercel):** Mở sẵn `https://<vercel-domain>/#/login`, test đăng nhập `admin@fithub.vn` và `trainer@fithub.vn`.

### Phương án B — Demo Local 1 máy (Bắt buộc chuẩn bị sẵn làm phương án dự phòng dù đã deploy)
Mở sẵn 4 terminal từ `D:\DoAnNMCNPM\Group13-FitHub\src` trước giờ lên thuyết trình 15 phút:
1. `npm run db:local` (PostgreSQL port `55432`)
2. `npm run dev:api` (Backend API port `3000`, nhớ đảm bảo `.env` có `GEMINI_API_KEY` thật để Quang demo `UC18`/`UC19`)
3. `npm run dev:web` (Web Admin/PT port `5173`)
4. `npm run dev:mobile` (hoặc Expo APK trỏ IP máy chạy API)

### Checklist Dữ liệu Demo phải chuẩn bị sẵn từ tối 18/12 (tránh kẹt lúc live)
- **Tài khoản Demo:** `admin@fithub.vn` (`ADMIN`), `trainer@fithub.vn` (`TRAINER`), `minhanh@example.com` (`MEMBER`, `HV001`), `hoangnam@example.com` (`MEMBER`, `HV002`).
- **Lịch PT cho `UC09`:** Phải có sẵn **1 lịch PT trạng thái `CONFIRMED`** giữa `trainer@fithub.vn` và `minhanh@example.com` có khung giờ đủ điều kiện hoàn thành vào đúng giờ Demo `19/12` (test thử nút phát mã QR / mã 5 ký tự trên `UC09` ngay buổi tối trước khi thi để chắc chắn không bị chặn vì chưa tới giờ kết thúc slot!).
- **Thiết bị & Sự cố cho `UC11`:** Có sẵn tối thiểu 1 thiết bị `OPERATIONAL` (ví dụ máy chạy bộ) và 1 phiếu sự cố đang `OPEN` để mở nhanh trên Web Admin.
- **Doanh thu cho `UC17`:** Có sẵn dữ liệu thanh toán trong kỳ 30 ngày gần nhất để biểu đồ Báo cáo vận hành hiển thị số liệu đẹp.

---

## 2. Nhiệm vụ 2: Slide 15–16 & Kịch bản Demo Web Admin/PT (~2.5–3.0 phút)

### Nội dung 2 slide (bằng tiếng Việt ngắn gọn, gửi Liệu trước 15/12)
- **Slide 15 — Kịch bản Demo trực tiếp (Luồng nghiệp vụ khép kín):** Sơ đồ 1 dòng ngang gồm 5 chặng kể chuyện từ lúc Hội viên gia nhập đến lúc Admin chốt báo cáo:
  1. **Đăng ký & Thanh toán (`UC04/05/15`)** — Web Admin
  2. **Check-in & Hoàn thành buổi PT (`UC03/08/09`)** — Web PT ↔ Mobile Hội viên
  3. **Báo cáo & Xử lý Sự cố (`UC11`)** — Mobile ↔ Web Admin
  4. **Thư viện, Tiến độ & Huấn luyện viên AI (`UC12/14/18/19`)** — Mobile Hội viên
  5. **Báo cáo Vận hành & Doanh thu (`UC17`)** — Web Admin
- **Slide 16 — Thông tin Demo & Màn hình dự phòng:** Bảng tài khoản demo + ảnh chụp nhanh 4 màn hình chính (dùng chiếu tạm nếu mất mạng lúc thuyết trình).

### Trình tự thao tác Live Demo của Hợp (~2.5 phút, đăng nhập sẵn 2 tab Chrome: Tab 1 = Admin, Tab 2 = PT)
1. **Tab 1 (`admin@fithub.vn`) — Quản lý Hội viên & Thanh toán (`UC04`, `UC05`/`UC15`):**
   - Giới thiệu nhanh Tổng quan Dashboard (`/`).
   - Vào `/#/members` → tìm nhanh `HV001` hoặc mở `/#/packages` / `/#/history` xem lịch sử gói tập & hóa đơn thanh toán đã xác nhận (`ISSUED`). *(Không cần gõ form tạo mới dài dòng để tiết kiệm thời gian, chỉ cần mở modal/trang minh họa quy trình mua gói + thanh toán VNPay/tiền mặt.)*
2. **Tab 2 (`trainer@fithub.vn`) — Phát mã hoàn thành buổi PT (`UC09`):**
   - Vào `/#/pt-bookings` (hoặc `/#/trainers/schedule`) → chọn lịch `CONFIRMED` với `HV001` → bấm **Phát QR / Mã xác nhận 5 ký tự**.
   - **Chuyển nhịp sang Quang (hoặc Quang thao tác song song trên Mobile):** Quang nhập mã 5 ký tự / quét QR bên Mobile để xác nhận hoàn thành buổi tập → trên màn hình Web PT của Hợp F5/cập nhật ngay sang `COMPLETED` và ghi nhận hoa hồng `50.000 đ`.
3. **Tab 1 (`admin@fithub.vn`) — Xử lý Sự cố & Báo cáo Vận hành (`UC11`, `UC17`):**
   - Vào `/#/equipments/incidents` → mở nhanh danh sách phiếu sự cố thiết bị (`OPEN` / cập nhật trạng thái xử lý).
   - Vào `/#/reports/operations` → cho thấy số liệu doanh thu, lịch PT, check-in cập nhật thực tế từ dữ liệu hệ thống, bấm thử `Áp dụng` / giới thiệu nút `Xuất CSV`.
4. **Bàn giao hẳn màn hình cho Quang** chạy tiếp luồng Member Mobile (`UC12 → UC14 → UC18 → UC19`).

---

## 3. Nhiệm vụ 3: Quay Video Backup & Chuẩn bị Q&A (Hạn 15/12)

1. **Quay Video dự phòng Web:**
   - Quay 1 video 1080p (≤ 2.5 phút) toàn bộ thao tác Tab Admin + Tab PT ở mục 2, lưu tên `Demo-Web-Admin-PT-Backup.mp4`.
2. **Chuẩn bị trả lời Q&A (10 phút):**
   - Quy trình tính hoa hồng PT (`PT_COMMISSION_PER_SESSION_VND`) và điều kiện chuyển trạng thái `CONFIRMED → COMPLETED` trong `UC09`.
   - Quy trình thanh toán VNPay (`UC15`) vs tiền mặt tại quầy (`UC05`), cách kiểm tra chữ ký trả về (`window.location.search` dưới `HashRouter`) và xuất hóa đơn `ISSUED`.
   - Cách xử lý Outbox thông báo sự cố thiết bị (`UC11`) và cập nhật trạng thái thiết bị `OPERATIONAL` / `OUT_OF_ORDER`.
