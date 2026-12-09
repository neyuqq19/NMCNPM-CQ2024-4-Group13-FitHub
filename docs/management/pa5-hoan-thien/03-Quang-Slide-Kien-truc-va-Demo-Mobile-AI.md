# Hướng dẫn Nhiệm vụ — Trương Minh Quang (`24120464`)

**Vai trò trong PA5:** Kiến trúc kỹ thuật & Demo nhánh Hội viên (Mobile + AI) — phụ trách **Slide Phân tích & Thiết kế (Slide 8–10)**, chuẩn bị **dữ liệu mẫu & kịch bản Demo Mobile/AI**, và **quay video dự phòng Mobile**.  
**Mốc bàn giao bắt buộc:**
- **13/12/2026 (22:00):** Chốt dữ liệu demo sạch cho luồng Mobile/AI và chạy thử trơn tru với Hợp (luồng nối tiếp `UC09` Web PT ↔ Mobile Member).
- **15/12/2026 (22:00):** Gửi **Slide 8–10** cho Liệu ghép vào bộ chung + nộp **Video backup Demo Mobile/AI (1080p, <= 2.5 phút)**.
- **17/12 – 18/12:** Tổng duyệt đủ 2 lượt cùng nhóm.

---

## 1. Nhiệm vụ 1: Biên soạn Slide 8–10 (Phân tích, Thiết kế & Điểm nhấn Kỹ thuật — tiếng Việt ngắn gọn)

Lấy lại các sơ đồ đã chuẩn hóa từ gói PA4 (`D:\DoAnNMCNPM\Nộp bài\PA4-Group13\So_do_kien_truc\` và `So_do_lop\`) để tiết kiệm thời gian, chỉ cập nhật thêm thành phần mới của PA5 (Gemini AI & Reports):

1. **Slide 8 — Kiến trúc tổng thể & Mô hình triển khai:**
   - Nhúng sơ đồ kiến trúc tổng thể (`1_Kien_truc_tong_the.png` hoặc vẽ lại gọn theo template của Liệu):
     - **Clients:** Web Portal (`@fithub/web` — React/Vite, `HashRouter`) cho Admin/PT + Mobile App (`@fithub/mobile` — React Native/Expo) cho Member.
     - **Shared Contracts:** `@fithub/contracts` dùng chung DTO & công thức (vd: `calculateEpley1RM`).
     - **Backend Monolith:** `@fithub/api` (NestJS + Prisma ORM) xử lý Auth, Gym Ops, Payments, Workouts, Progress, AI Orchestration.
     - **Data & Dịch vụ ngoài:** PostgreSQL (Supabase), Google Gemini API (`gemini-2.5-flash`), VNPay Sandbox, Firebase FCM.
2. **Slide 9 — Công nghệ sử dụng & Mô hình dữ liệu:**
   - Liệt kê ngắn gọn theo lớp (Frontend / Backend / Database / DevOps): TypeScript Monorepo, NestJS, Prisma (33 migrations), PostgreSQL, React 18/Vite, Expo React Native, Vercel + Railway + Supabase.
   - Điểm qua mô hình nghiệp vụ lõi (Member, Membership, Payment/Invoice, Booking/CompletionQR/CommissionAccrual, WorkoutSession, Exercise, AiTrainingPlan).
3. **Slide 10 — Điểm nhấn kỹ thuật PA5:**
   - **Idempotency & Chống trùng lặp:** `requestId`/`idempotencyKey` chống trùng thanh toán (`UC05`), hoàn thành PT (`UC09`), báo sự cố (`UC11`).
   - **Phân tích tập luyện (`UC12`, `UC14`):** Chuẩn hóa `exerciseId` liên kết catalog → nhật ký tập → 1RM (Epley) → bản đồ phục hồi nhóm cơ; mọi chỉ số do server tính theo `Asia/Ho_Chi_Minh`.
   - **Kiểm soát an toàn AI (`UC18`, `UC19`):** Chặn từ khóa y tế/chấn thương, kiểm định cấu trúc dữ liệu AI trả về, hội viên phải xác nhận (`Áp dụng`/`Xác nhận`) mới cập nhật buổi tập.

---

## 2. Nhiệm vụ 2: Kịch bản Demo nhánh Hội viên (Mobile + AI) (~2.0–2.5 phút)

Demo diễn ra trên **Mobile App (Expo APK trên điện thoại/emulator hoặc Mobile Expo Web chạy cạnh Web Admin)**, nối tiếp trực tiếp sau khi Hợp kết thúc phần Web Admin & PT:

### Lưu ý dữ liệu BẮT BUỘC trước khi Demo (tránh `BUG-PA5-UC14-001`)
- Nhóm giữ nguyên bug `BUG-PA5-UC14-001` trên bộ test PA5 (`progress.service.ts:239` bị lệch nếu lọc `from` đúng vào ngày tập đầu tiên của hội viên mới).
- Vì vậy, tài khoản hội viên dùng để Demo (`minhanh@example.com` / `HV001`) **phải có sẵn ít nhất 2–3 buổi tập trong vòng 7–14 ngày trước ngày thuyết trình `19/12`**, và khi Demo `UC14` **giữ nguyên bộ lọc mặc định `30 ngày`** (không chỉnh `Từ ngày` trùng đúng ngày của buổi tập đầu tiên) → màn hình `UC14` sẽ lên số liệu 1RM, PR, BMI/BMR/TDEE và heatmap phục hồi hoàn toàn chính xác!
- Đảm bảo backend Demo có cấu hình **`GEMINI_API_KEY` thật** (không chạy chế độ `FAKE` khi trình diễn phần AI nếu đang demo bản production/staging) và đã test sẵn phản hồi `UC18`/`UC19` nhanh dưới 5–8 giây.

### Trình tự 5 bước thao tác mượt (~2.0–2.5 phút)
1. **Bước 1 — Mobile Home & QR Check-in (`UC03`):**
   - Mở sẵn tài khoản `minhanh@example.com` (`HV001`) → cho xem màn hình chính (gói tập đang hoạt động, lối tắt nhanh).
   - Bật mã QR check-in hoặc chuyển thẳng sang bước xác nhận PT tùy thời lượng.
2. **Bước 2 — Xác nhận hoàn thành buổi PT cùng Hợp (`UC09`):** *(điểm ăn tiền vì tương tác 2 máy thật)*
   - Hợp (vai PT trên Web) vừa bấm phát mã hoàn thành buổi PT `UC09` → Quang mở màn hình Lịch hẹn PT trên Mobile, **nhập mã 5 ký tự / quét QR** để xác nhận hoàn thành buổi tập → báo thành công (`COMPLETED`) và bên Web Admin/PT của Hợp ghi nhận hoa hồng `50.000 đ`.
3. **Bước 3 — Thư viện bài tập & Thể trạng/Phục hồi (`UC12`, `UC14`):**
   - Mở **Thư viện bài tập (`UC12`)** → lọc nhanh theo nhóm cơ hoặc tìm 1 bài (vd: *Bench Press* / *Squat*), mở chi tiết xem hướng dẫn & trạng thái thiết bị.
   - Mở **Tiến độ & Phục hồi (`UC14`)** (để nguyên `30 ngày`) → chỉ ra biểu đồ tiến độ 1RM/PR, chỉ số BMI/BMR/TDEE và trạng thái phục hồi nhóm cơ.
4. **Bước 4 — Kế hoạch tập luyện AI (`UC18`):**
   - Mở màn hình Kế hoạch tập AI → chọn mục tiêu/số buổi/tuần → bấm tạo bản nháp → cho xem lịch gợi ý có kiểm định an toàn rồi bấm xác nhận lưu/áp dụng.
5. **Bước 5 — Trợ lý tập luyện AI (`UC19`):**
   - Mở Trợ lý AI → gửi **1 câu hỏi an toàn về kỹ thuật hoặc gợi ý đổi bài** (đã test trước câu prompt chạy nhanh, không bị timeout) → nhận phản hồi từ Gemini.
   - *(Nếu đủ thời gian, gõ thêm 1 câu có từ khóa đau ngực/chấn thương nặng để minh họa lớp chặn an toàn từ chối chẩn đoán y tế, hoặc chuyển nhanh sang phần tổng kết nếu sắp hết giờ.)*

---

## 3. Nhiệm vụ 3: Quay Video Backup & Chuẩn bị Q&A (Hạn 15/12)

1. **Quay Video dự phòng:**
   - Quay 1 video 1080p (≤ 2.5 phút, không cần thu tiếng hoặc có chú thích rõ) chạy đúng kịch bản 5 bước ở mục 2 trên màn hình Mobile, lưu thành `Demo-Mobile-AI-Backup.mp4`.
   - Nếu hôm `19/12` mạng phòng thi chậm hoặc Gemini API timeout lúc demo live, bật ngay video này thay thế để không mất điểm phần Demo (40%).
2. **Phần nói khi thuyết trình (~3.0–3.5 phút tổng cộng):**
   - **Cụm Kiến trúc (`Slide 8–10`):** ~1.5 phút.
   - **Cụm Demo Mobile + AI:** ~1.5–2.0 phút (nối tiếp ngay sau Hợp).
3. **Chuẩn bị trả lời Q&A (10 phút):**
   - Cách kiến trúc `@fithub/contracts` dùng chung giữa Backend/Web/Mobile và xử lý công thức Epley 1RM.
   - Cách thiết kế AI Guardrails (`UC18`, `UC19`), fallback khi Gemini lỗi (`503 AI_UNAVAILABLE`), và lý do không cho AI tự ghi đè dữ liệu tập khi chưa có user confirm.
   - Hướng xử lý dứt điểm lỗi timezone `BUG-PA5-UC14-001` (`progress.service.ts:239` ép kiểu `::date`).
