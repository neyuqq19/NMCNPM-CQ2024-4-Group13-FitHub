# Hướng dẫn Nhiệm vụ — Võ Nhật Liệu (`24120448`)

**Vai trò trong PA5:** Business Analyst & Điều phối bộ Slide — phụ trách tạo **Template Slide chuẩn**, biên soạn **Slide Mở đầu & Yêu cầu phần mềm (Slide 1–6)**, và **ghép/chuẩn hóa toàn bộ Slide thuyết trình** của cả nhóm.  
**Mốc bàn giao bắt buộc:**
- **11/12/2026 (22:00):** Gửi file **Template Slide 16:9** (`.pptx` hoặc link Canva/Google Slides dùng chung) cho cả 4 bạn còn lại.
- **13/12/2026 (22:00):** Xong nội dung **Slide 1–6**.
- **15/12/2026 (22:00):** Nhận slide của Trí, Quang, Hợp, Quyền và **ghép thành bản hoàn chỉnh v1** (15–20 slide).
- **16/12/2026 (22:00):** Chốt bản final (`.pptx` + `.pdf`) sau khi rà chính tả tiếng Việt & lỗi định dạng.

---

## 1. Nhiệm vụ 1: Thiết kế Template Slide dùng chung (Gửi trước 11/12)

Để bài thuyết trình đạt điểm cao ở tiêu chí **Cách trình bày (30%)** — *"tổ chức, chuyển tiếp, rõ ràng, chuyên nghiệp"*:
1. **Khổ slide:** 16:9 Widescreen.
2. **Bảng màu & Font theo nhận diện FitHub:**
   - Nền chính: Trắng ngà / Xám nhạt (`#F8FAFC`) hoặc Tối hiện đại (`#0F172A`) tùy tông nhóm chọn (nên dùng nền sáng cho các slide nhiều bảng/chữ để dễ đọc qua Zoom hoặc máy chiếu).
   - Màu nhấn: Xanh FitHub (`#10B981` / `#16A34A`) + Xanh đậm (`#0F172A`).
   - Font chuẩn không lỗi tiếng Việt: `Inter`, `Segoe UI` hoặc `Arial` (cỡ chữ nội dung `>= 14pt`, tiêu đề `24–32pt`).
3. **Số lượng trang mục tiêu:** Toàn bộ bài trình bày chốt đúng **17–18 slide** (đề PA5 khuyến nghị **15–20 slide** cho 15 phút nói).
4. Đánh số thứ tự cố định ngay từ đầu (`Slide 1–6` của Liệu, `7` & `17–18` của Quyền, `8–10` của Quang, `11–14` của Trí, `15–16` của Hợp) để khi ghép không bị xô lệch.

---

## 2. Nhiệm vụ 2: Biên soạn Slide 1–6 (Mở đầu & Yêu cầu phần mềm)

Tài liệu tham khảo trực tiếp trong workspace:
- Vision & Thị trường: `D:\DoAnNMCNPM\PA2\02. rup_vision_sp_v2.0.docx`
- Use-Case Spec mới nhất: `D:\DoAnNMCNPM\PA4\rup_ucspec-v2_final.docx` và `D:\DoAnNMCNPM\PA5\Phan-cong\00-Phan-cong-PA5.md`

### Chi tiết nội dung từng slide (viết bằng tiếng Việt cơ bản, gạch đầu dòng ngắn gọn, dễ nhìn)

1. **Slide 1 — Trang bìa:**
   - Tên đề tài: **FitHub — Hệ thống Quản lý Phòng Gym & Trợ lý Tập luyện AI**
   - Môn học: *Nhập môn Công nghệ phần mềm (PA5)* — Nhóm 13
   - Danh sách 5 thành viên + MSSV + vai trò, ngày thuyết trình `19/12/2026`.
2. **Slide 2 — Phát biểu bài toán & Đối tượng người dùng / Thị trường:**
   - Vấn đề của phòng gym vừa và nhỏ: check-in thủ công, quản lý gói tập/thanh toán/lịch PT rời rạc, hội viên thiếu theo dõi tiến độ tập chuẩn hóa và dễ bỏ cuộc.
   - Nhóm người dùng mục tiêu (**3 Actor chính**): Quản trị viên/Lễ tân (`ADMIN`), Huấn luyện viên (`PT`), Hội viên (`Member`).
3. **Slide 3 — Tuyên bố định vị sản phẩm (từ Vision):**
   - Tóm tắt ngắn gọn theo khung Vision: *Dành cho (phòng gym vừa & nhỏ, PT, hội viên) / Cần (số hóa vận hành & theo dõi tập luyện) / FitHub là (nền tảng Web Admin/PT + Mobile Hội viên tích hợp AI) / Mang lại (check-in QR, lịch PT minh bạch, phân tích tiến độ & trợ lý AI an toàn)*.
4. **Slide 4 — Mô hình Use-Case tổng quan (19 Use Cases):**
   - Nhúng sơ đồ Use-Case tổng quan rõ nét hoặc bảng phân nhóm **3 Actors ↔ 19 Use Cases**:
     - Tài khoản & Vận hành cốt lõi (`UC01–08, UC10, UC15, UC16`)
     - Tập luyện & Nghiệp vụ PT (`UC09, UC11, UC12, UC13, UC14`)
     - Thống kê & Trợ lý AI (`UC17, UC18, UC19`)
5. **Slide 5 — Mở rộng phạm vi từ PA4 → PA5:**
   - Bảng so sánh gọn: PA4 hoàn thành **12 UC cốt lõi**; PA5 hoàn thiện tiếp **7 UC mới** (`UC09` QR hoàn thành buổi PT, `UC11` Sự cố thiết bị, `UC12` Thư viện bài tập, `UC14` Tiến độ 1RM & Phục hồi, `UC17` Báo cáo vận hành, `UC18` Kế hoạch tập AI, `UC19` Trợ lý AI & đổi bài) → **Đạt 19/19 UC**.
6. **Slide 6 — Yêu cầu phi chức năng (NFRs):**
   - Trình bày 4 nhóm tiêu chí ngắn gọn:
     - **Bảo mật & Phân quyền:** Tách 3 vai trò (`ADMIN`, `TRAINER`, `MEMBER`), JWT/Session, chống giả mạo QR (chữ ký HMAC + TTL).
     - **Tin cậy & Toàn vẹn dữ liệu:** Idempotency (`requestId`/`idempotencyKey`) chống trùng thanh toán, booking, ghi hoa hồng PT.
     - **An toàn AI (Guardrails):** Chặn tư vấn y tế/chấn thương, buộc hội viên xác nhận trước khi đổi lịch tập (`UC18`, `UC19`).
     - **Khả dụng & Giao diện:** Web Admin/PT + Mobile Expo Android/Web thân thiện, hiển thị rõ trạng thái tải/rỗng/lỗi bằng tiếng Việt.

---

## 3. Nhiệm vụ 3: Ghép Slide, Rà soát Định dạng & Xuất File (15–16/12)

Checklist khi nhận slide từ các thành viên vào tối `15/12`:
1. Chuẩn hóa **cùng font, cùng kích thước tiêu đề, cùng footer/số trang**.
2. Rà **chính tả tiếng Việt**, rút gọn các đoạn văn dài thành gạch đầu dòng ngắn (mỗi slide cơ bản, thoáng, không nhồi chữ; giữ thuật ngữ kỹ thuật thống nhất).
3. Kiểm tra ảnh/sơ đồ (đặc biệt sơ đồ Use-Case, Kiến trúc từ Quang, ảnh chụp Katalon & UI từ Trí) đảm bảo **độ phân giải cao, không mờ chữ**.
4. Xuất ra **2 định dạng** lưu sẵn để đưa vào `e_Presentation/`:
   - `FitHub-Group13-PA5-Slides.pptx` (bản sửa được)
   - `FitHub-Group13-PA5-Slides.pdf` (bản dự phòng khi trình chiếu không bị nhảy font)

---

## 4. Nhiệm vụ 4: Thuyết trình phần Mở đầu (2.5–3.0 phút)

- **Phần nói của Liệu:** Trình bày **Slide 1 → Slide 6** trong đúng **2.5 đến 3.0 phút** (~25–30 giây/slide), sau đó **chuyển lời mượt sang Quyền** giới thiệu phần Quản lý dự án.
- **Lưu ý trình bày:** Nói tự nhiên, rõ ràng theo ý chính trên slide (không đọc nguyên văn từng dòng), đảm bảo chuyển tiếp trôi chảy giữa các slide và các thành viên.
- Tham gia đủ **2 buổi tổng duyệt 17/12 và 18/12** cùng nhóm để căn tổng thời gian dưới 15 phút.
