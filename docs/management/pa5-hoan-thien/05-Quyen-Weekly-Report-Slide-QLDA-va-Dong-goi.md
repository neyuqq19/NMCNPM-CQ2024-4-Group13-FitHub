# Hướng dẫn Nhiệm vụ — Nguyễn Hữu Quyền (`24120424`)

**Vai trò trong PA5:** Project Manager — phụ trách **Mục d (Báo cáo hằng tuần – 5 điểm)**, **Slide Quản lý dự án & Tổng kết (Slide 7, 17–18)**, điều phối các mốc tổng duyệt và **đóng gói nộp `PA5-Group13.zip`** trước **22/12/2026**.  
**Mốc bàn giao:**
- **10/12 – 11/12:** Gửi các file hướng dẫn cho 4 thành viên + chốt lịch check tiến độ.
- **12/12:** Kiểm tra ảnh chạy thử Katalon của **Trí**.
- **15/12:** Hoàn thành `Report week 8`, `9`, `10` + gửi **Slide 7, 17, 18** cho **Liệu**.
- **17/12 – 18/12:** Điều phối 2 buổi tổng duyệt (bấm giờ `<= 15 phút`).
- **20/12 – 22/12:** Bổ sung `Report week 11`, gom đầy đủ 5 mục `a/b/c/d/e` và nộp **`PA5-Group13.zip`**.

---

## 1. Nhiệm vụ 1: Mục d — Hoàn thiện Báo cáo hằng tuần (5 điểm)

Báo cáo gần nhất đã nộp ở PA4 là `Report week 7 Group 13.docx` (tuần `18/11/2026 – 24/11/2026`). Cần giữ **đúng mẫu định dạng bảng & mục** của Week 7 (`Weekly Report`, khoảng ngày, `Prepared by: Nguyễn Hữu Quyền`, `Team members` 5 MSSV, `Achievements since last week`, `Issues and impacts`, bảng `Tasks completed`, bảng `Plan for next week`) cho **4 tuần tiếp theo** tính đến ngày thuyết trình `19/12/2026`:

| File cần tạo | Khoảng thời gian | Nội dung công việc thực tế cần ghi rõ theo từng thành viên |
|---|---|---|
| **`Report week 8 Group 13.docx`** | `25/11/2026 – 01/12/2026` | - Họp chốt phân công PA5 (`00-Phan-cong-PA5.md`) và hợp đồng kỹ thuật API (`api-contracts/`) cho 7 UC mới (`UC09, 11, 12, 14, 17, 18, 19`).<br>- **Quang:** triển khai backend `UC12`, `UC14`, `UC18`, `UC19` + seed catalog.<br>- **Hợp:** triển khai backend `UC09`, `UC11`, `UC17`.<br>- **Quyền:** triển khai frontend `UC12`, `UC14` (Mobile) và `UC17` (Web), `UC19` (Mobile).<br>- **Liệu:** triển khai frontend `UC09`, `UC11` (Mobile + Web) và `UC18` (Mobile).<br>- **Trí:** lập `FitHub-Group13-TestPlan-PA5.docx` & kế hoạch chi tiết 7 UC PA5. |
| **`Report week 9 Group 13.docx`** | `02/12/2026 – 08/12/2026` | - Tích hợp đầy đủ 7 UC PA5 lên `main`, sửa lỗi hiển thị bảng/VNPay redirect dưới `HashRouter`, tối ưu index PostgreSQL & cấu hình deploy Railway/Vercel (`PR #35..#40`).<br>- **Trí:** chạy kiểm thử Đợt 1 (`965648d`) cho 12 UC PA4 (`60 ca`), retest `BUG-UC05-002`, dựng khung `38 ca` cho 7 UC PA5 (`SCRUM-117`), phát hiện `BUG-PA5-UC02-001` & `BUG-PA5-UC16-001`.<br>- **Quyền, Liệu, Hợp, Quang:** phối hợp fix bug tích hợp, hoàn thiện giao diện Mobile Web & luồng thanh toán VNPay. |
| **`Report week 10 Group 13.docx`** | `09/12/2026 – 15/12/2026` | - **Trí + Quyền:** hoàn tất chạy kiểm thử Đợt 2 (`5cf1e8f` / `c7ecc60`), bổ sung `37 ảnh UI` cho `19/19 UC`; sau đó fix toàn bộ 4 lỗi QA (`BUG-UC05-002`, `BUG-PA5-UC02-001`, `BUG-PA5-UC16-001`, `BUG-PA5-UC14-001`) trên `7f2ed1a` và chạy retest đạt **98/98 Passed, 0 Failed, 4/4 Closed**.<br>- **Trí:** dựng kiểm thử tự động Katalon Studio (`UC02`, `UC17`) + xuất báo cáo Mục c; cập nhật `TestPlan`.<br>- **Liệu:** dựng template và ghép bộ 18 slide PA5.<br>- **Hợp & Quang:** chốt môi trường Demo, kịch bản Demo liên thông Web ↔ Mobile và quay video dự phòng.<br>- **Quyền:** tổng hợp Weekly Reports & điều phối chuẩn bị thuyết trình. |
| **`Report week 11 Group 13.docx`** | `16/12/2026 – 19/12/2026` *(tuần thuyết trình)* | - **Cả nhóm:** rà soát chính tả và bố cục slide, tổng duyệt 2 lần (căn ≤ 15 phút), chuẩn bị bộ trả lời Q&A 10 phút, rà dữ liệu demo ngày `19/12`.<br>- **Cả nhóm:** hoàn thành thuyết trình dự án PA5 ngày `19/12/2026`.<br>- **Kế hoạch tuần kế tiếp (20–22/12):** hoàn thiện & nộp gói `PA5-Group13.zip`. |

*(Lưu ý tiêu chí chấm Mục d: *"Báo cáo hằng tuần được kỳ vọng bao gồm các công việc được chia nhỏ chi tiết và trách nhiệm thực hiện tương ứng"* — mỗi tuần nên có ít nhất 5–7 dòng việc gắn đúng tên thành viên và `%Complete = 100%` cho tuần đã qua.)*

---

## 2. Nhiệm vụ 2: Slide 7 & Slide 17–18 + Phần nói (~2.5–3.0 phút)

### Nội dung 3 slide cần viết bằng tiếng Việt ngắn gọn (gửi Liệu trước 15/12)
- **Slide 7 — Quản lý dự án & Phân công nhóm:**
  - Sơ đồ cơ cấu 5 thành viên + MSSV + vai trò (PM/FE, BA/FE, Designer/BE, Implementer/BE, QA/Tester).
  - Bảng chia giai đoạn từ PA1–PA5 (đặc biệt chặng PA4 → PA5 mở rộng +7 UC, 33 DB migrations, 40+ PRs, theo dõi hằng tuần).
- **Slide 17 — Kết quả nổi bật & Tổng kết chất lượng:**
  - Tóm tắt ngắn các con số ấn tượng: **19/19 Use Cases** hoàn thiện, **98/98 Test Cases Passed** (`4/4` bug đã fix & đóng), **37 ảnh UI** minh chứng, **4 kịch bản Katalon tự động**, triển khai đầy đủ **Web + Mobile + AI + Payment**.
- **Slide 18 — Hạn chế hiện tại, Hướng phát triển & Q&A:**
  - **Hạn chế đã ghi nhận:** gửi OTP email & push FCM đang dùng cấu hình dev/mô phỏng khi thiếu credential bên ngoài; thanh toán VNPay trình diễn ở môi trường sandbox/staging.
  - **Hướng phát triển:** tích hợp chạy tự động kiểm thử trên CI/CD, hoàn thiện thanh toán thật & thông báo đẩy production.
  - Mời giảng viên đặt câu hỏi (**Cảm ơn & Q&A**).

### Nhịp điều phối khi thuyết trình
- Quyền nói **~1 phút ở Slide 7** (giới thiệu team & quy trình quản lý trước phần Kiến trúc của Quang) và **~1.5–2 phút ở Slide 17–18** (chốt bài & điều phối Q&A sau phần Demo của Hợp/Quang) → tổng **~2.5–3.0 phút**, vừa đạt tiêu chí ≥ 2 phút vừa làm mạch chuyển tiếp của nhóm mượt mà.

---

## 3. Nhiệm vụ 3: Checklist Đóng gói & Nộp bài `PA5-Group13.zip` (20/12 – 22/12)

Trước khi nén file `PA5-Group13.zip` nộp vào ngày `22/12/2026`, kiểm tra lần lượt **8 tiêu chí**:
1. **[a_Source_Code]** Nén source sạch từ `Group13-FitHub/src` (bỏ `node_modules`, `.vite`, `.expo`, `.env`, file tạm; kèm `DEPLOY.md` / `README.md`).
2. **[b_Testing]** Copy đủ từ `Group13-FitHub/docs/test/SCRUM-117/`:
   - `PA5-FitHub-Test-Cases.xlsx` (98 ca, 0 Not Run, 37 ảnh UI)
   - `PA5-FitHub-Test-Report.xlsx` (98 ca, 4 lỗi)
   - `SCRUM-117-TEST-REPORT.md`
   - Thư mục `evidence/` (giữ nguyên cấu trúc thư mục tương đối để click link trong Excel mở được ảnh!)
   - `FitHub-Group13-TestPlan-PA5.docx` (bản Trí đã đồng bộ số liệu)
3. **[c_Automated_Testing]** Thư mục project `Katalon-FitHub-PA5/` (chạy lại được, giữ nguyên `Test Cases/`, `Test Suites/`, `Object Repository/`, `Scripts/`) + file `Automated-Testing-Report-PA5.docx`.
4. **[d_Weekly_Reports]** Đủ 4 file `Report week 8`, `9`, `10`, `11 Group 13.docx` (hoặc gồm cả các tuần trước nếu nhóm muốn nộp đủ chuỗi).
5. **[e_Presentation]** File `FitHub-Group13-PA5-Slides.pptx`, `FitHub-Group13-PA5-Slides.pdf` + folder `Demo-Backup-Videos/` (2 video dự phòng).
6. **Kiểm tra link trong Excel:** Mở thử `PA5-FitHub-Test-Cases.xlsx` từ ngay trong thư mục `PA5-Group13/b_Testing/` xem đường dẫn tương đối `evidence/...` có khớp tên thư mục bên cạnh không.
7. **Quét file rác & bảo mật:** Tìm toàn bộ thư mục `PA5-Group13/` xem còn file `~$*` (lock của Word/Excel), `.DS_Store`, `node_modules`, hoặc secret key nào lọt vào không rồi xóa sạch trước khi nén.
8. Đặt đúng tên gói nộp theo quy định của đề (`PA5.pdf`): **`PA5-Group13.zip`**.
