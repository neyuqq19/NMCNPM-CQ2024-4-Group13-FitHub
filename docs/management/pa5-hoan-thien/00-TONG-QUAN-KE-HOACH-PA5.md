# Kế hoạch Hoàn thiện PA5 — Nhóm 13 (FitHub)

**Môn học:** Nhập môn Công nghệ phần mềm  
**Ngày lập kế hoạch:** 10/12/2026  
**Mốc thuyết trình PA5:** 19/12/2026 (15 phút thuyết trình + tối đa 10 phút Q&A)  
**Hạn nộp gói bài (`PA5-Group13.zip`):** 22/12/2026  
**Tổng điểm PA5:** 120 điểm  

---

## 1. Hiện trạng & Mục tiêu còn lại

| Mục trong đề PA5 | Trọng số | Hiện trạng (10/12/2026) | Việc còn cần làm |
|---|---|---|---|
| **a – Hiện thực** | Chấm qua Demo | **Đã hoàn thành 19/19 UC** trên `origin/main` (`7f2ed1a` — đã fix xong cả 4 bug QA). | **Đóng băng code** (`freeze`) cho bản demo & kiểm thử; chỉ chuẩn bị dữ liệu demo sạch. |
| **b – Test Cases, thực thi & Test Report** | **30 điểm** | **Đã xong 95%:** [PA5-FitHub-Test-Cases.xlsx](../../test/SCRUM-117/PA5-FitHub-Test-Cases.xlsx) (`98` ca: **98 Passed, 0 Failed, 0 Not Run**, đủ `19/19 UC`, `37` ảnh UI thực tế), [PA5-FitHub-Test-Report.xlsx](../../test/SCRUM-117/PA5-FitHub-Test-Report.xlsx) (**4/4 lỗi đã Closed**). | Đồng bộ lại số liệu `98/98 Passed / 4 bug Closed` vào `FitHub-Group13-TestPlan-PA5.docx` để khớp 100% khi nộp. |
| **c – Kiểm thử tự động (Katalon Studio)** | **10 điểm** *(+ chấm thuyết trình)* | **Chưa làm.** | Làm trên **Katalon Studio**: tối thiểu **2 Use Cases**, mỗi UC **2 kịch bản** (4 test script chạy được) + tài liệu báo cáo chi tiết. |
| **d – Báo cáo hằng tuần** | **5 điểm** | Đã nộp tới Week 7 (`18/11 – 24/11`). | Bổ sung đầy đủ **Week 8, Week 9, Week 10, Week 11** đến ngày thuyết trình `19/12/2026`. |
| **e – Thuyết trình & Demo** | **80 điểm** *(Nội dung 30%, Trình bày 30%, Demo 40%)* | **Chưa làm.** | Làm bộ **16–18 slide tiếng Việt cơ bản** (khuyến nghị 15–20 slide), chuẩn bị môi trường & kịch bản **Demo liền mạch**, quay video dự phòng, tập duyệt **≤ 15 phút** (mỗi người **≥ 2 phút**) + **Q&A**. |

---

## 2. Phân công chốt lại cho 5 thành viên

| MSSV | Thành viên | Nhiệm vụ chính (10/12 – 22/12) | Thời lượng nói (15p) | File hướng dẫn chi tiết |
|---|---|---|---|---|
| `24120424` | **Nguyễn Hữu Quyền** *(PM)* | **Mục d:** Viết Weekly Reports (Week 8–11); Slide Quản lý dự án & Kết luận; điều phối mốc tiến độ; gom & đóng gói `PA5-Group13.zip`. | **~2.5–3.0 phút** | [05-Quyen-Weekly-Report-Slide-QLDA-va-Dong-goi.md](./05-Quyen-Weekly-Report-Slide-QLDA-va-Dong-goi.md) |
| `24120475` | **Nguyễn Trần Minh Trí** *(QA)* | **Mục c:** Dựng project Katalon Studio (`UC02` + `UC17` hoặc `UC04`, 4 kịch bản) + báo cáo tự động; đồng bộ `TestPlan`; Slide Kiểm thử phần mềm + QA Q&A. | **~3.0–3.5 phút** | [01-Tri-Katalon-va-Slide-Kiem-thu.md](./01-Tri-Katalon-va-Slide-Kiem-thu.md) |
| `24120448` | **Võ Nhật Liệu** *(BA/FE)* | Tạo Template Slide chung cho nhóm; Slide Mở đầu, Vision/Thị trường, Use-Case 19 UC, Yêu cầu phi chức năng; **ghép & chuẩn hóa bộ slide cuối**. | **~2.5–3.0 phút** | [02-Lieu-Slide-Mo-dau-Yeu-cau-va-Ghep-Slide.md](./02-Lieu-Slide-Mo-dau-Yeu-cau-va-Ghep-Slide.md) |
| `24120443` | **Trịnh Văn Hợp** *(Designer/BE)* | Chốt & kiểm tra **Môi trường Demo ổn định** (Supabase/Railway/Vercel hoặc local 1-máy); Slide Kịch bản Demo; **Demo Web Admin/PT**; quay video dự phòng Web. | **~3.0 phút** | [04-Hop-Moi-truong-Demo-va-Demo-Web-Admin-PT.md](./04-Hop-Moi-truong-Demo-va-Demo-Web-Admin-PT.md) |
| `24120464` | **Trương Minh Quang** *(Implementer)* | Slide Kiến trúc, Công nghệ & Điểm nhấn kỹ thuật PA5; chuẩn bị dữ liệu sạch & **Demo Mobile + AI** (`UC03/09/12/14/18/19`); quay video dự phòng Mobile. | **~3.0–3.5 phút** | [03-Quang-Slide-Kien-truc-va-Demo-Mobile-AI.md](./03-Quang-Slide-Kien-truc-va-Demo-Mobile-AI.md) |

---

## 3. Lộ trình mốc thời gian (10/12 – 22/12/2026)

| Ngày | Mốc cần đạt | Người phụ trách chính |
|---|---|---|
| **10/12 – 11/12** | - Chốt template slide 16:9 dùng chung và ngôn ngữ slide/thuyết trình.<br>- Chốt môi trường chạy Demo (deploy URL hay local) và tài khoản seed.<br>- Trí cài Katalon Studio xong. | Liệu, Hợp, Trí, Quyền |
| **12/12 (Mốc kiểm tra 1)** | - **Trí:** quay xong video/ảnh chạy `Passed` thử **ít nhất 1 kịch bản Katalon đầu tiên** báo vào nhóm.<br>- **Liệu, Quang, Quyền:** xong nháp nội dung các slide được giao. | Trí (bắt buộc báo cáo), cả nhóm |
| **13/12 – 14/12** | - **Trí:** nộp xong toàn bộ Project Katalon (4 kịch bản chạy xanh) + báo cáo `Automated-Testing-Report-PA5.docx` + bản cập nhật `TestPlan`.<br>- **Hợp & Quang:** chạy thông toàn bộ kịch bản Demo live nối tiếp Web ↔ Mobile. | Trí, Hợp, Quang |
| **15/12 (Mốc kiểm tra 2)** | - **Tất cả** gửi slide phần mình về cho **Liệu** ghép thành bản hoàn chỉnh.<br>- **Hợp & Quang:** nộp đủ **2 video demo dự phòng** (Web + Mobile).<br>- **Quyền:** hoàn thành Weekly Reports Week 8–10. | Liệu, Hợp, Quang, Quyền |
| **16/12** | Rà soát chính tả và bố cục bộ slide tiếng Việt, chốt bản trình chiếu chính thức (`.pptx` + `.pdf`) và hoàn thiện kịch bản nói từng người. | Cả nhóm (Liệu chốt deck) |
| **17/12 – 18/12** | **Tổng duyệt (Dry-run) 2 lần** cả 5 người (bấm giờ chặt `<= 15 phút` gồm chuyển cảnh Demo) + tập trả lời bộ câu hỏi **Q&A 10 phút**. | Cả nhóm |
| **19/12/2026** | **THUYẾT TRÌNH PA5 CHÍNH THỨC.** | Cả nhóm |
| **20/12 – 21/12** | Bổ sung `Report week 11`, chỉnh sửa nhỏ theo góp ý giảng viên (nếu có), gom toàn bộ vào thư mục `PA5-Group13/`. | Quyền + cả nhóm |
| **22/12/2026** | Kiểm tra checklist cuối, nén **`PA5-Group13.zip`** và nộp bài trước hạn. | Quyền |

---

## 4. Khung 18 Slide chuẩn & Thứ tự trình bày (15 phút)

> Đề khuyến nghị **15–20 slide**, đánh giá 30% Nội dung, 30% Cách trình bày, 40% Demo.  
> **Ngôn ngữ & phong cách slide:** Làm **slide tiếng Việt cơ bản**, trình bày gọn gàng, ít chữ, ưu tiên sơ đồ/bảng/ảnh chụp giao diện thực tế (giữ nguyên các thuật ngữ chuyên ngành quen thuộc như Use-Case, API, Katalon Studio, QR, AI).

| Slide | Chủ đề | Người làm | Người nói & Thời lượng |
|---|---|---|---|
| **1** | Trang bìa (FitHub – Hệ thống Quản lý Phòng Gym & Trợ lý Tập luyện AI, Nhóm 13) | Liệu | **Liệu** *(~2.5–3.0 phút cho Slide 1–6)* |
| **2** | Phát biểu bài toán & Đối tượng người dùng / Thị trường | Liệu | ↳ Liệu |
| **3** | Tuyên bố định vị sản phẩm (từ tài liệu Vision) | Liệu | ↳ Liệu |
| **4** | Yêu cầu phần mềm: Mô hình Use-Case (19 Use Cases, 3 Actor: Admin, PT, Member) | Liệu | ↳ Liệu |
| **5** | Phạm vi hoàn thiện (PA4: 12 UC cốt lõi → PA5: +7 UC vận hành, thống kê & AI) | Liệu | ↳ Liệu |
| **6** | Yêu cầu phi chức năng (Bảo mật, Hiệu năng, Chống trùng lặp, Tính sẵn sàng) | Liệu | ↳ Liệu |
| **7** | Quản lý dự án (Cơ cấu nhóm, Phân công trách nhiệm & Lịch trình thực hiện) | Quyền | **Quyền** *(giới thiệu ngắn ~45s trước hoặc sau cụm Kỹ thuật)* |
| **8** | Kiến trúc tổng thể & Mô hình triển khai (Web – Mobile – Backend – DB – Dịch vụ ngoài) | Quang | **Quang** *(~1.5 phút cho Slide 8–10)* |
| **9** | Công nghệ sử dụng & Mô hình dữ liệu (NestJS, Prisma, PostgreSQL, React, Expo, Gemini, VNPay) | Quang | ↳ Quang |
| **10** | Điểm nhấn kỹ thuật PA5 (Chống trùng lặp Idempotency, 1RM/Phục hồi, Kiểm soát an toàn AI) | Quang | ↳ Quang |
| **11** | Tổng quan Kiểm thử: Môi trường & Kế hoạch kiểm thử (`fithub_test`, `qa-clock`, `19/19 UC`) | Trí | **Trí** *(~3.0–3.5 phút cho Slide 11–14)* |
| **12** | Kết quả Kiểm thử thủ công & Minh chứng (`98` ca: `98 Passed`, `0 Failed`, `37` ảnh UI) | Trí | ↳ Trí |
| **13** | Kiểm thử tự động với Katalon Studio (`2 UC × 2 kịch bản`, kết quả thực thi) | Trí | ↳ Trí |
| **14** | Tổng hợp lỗi phát hiện & Kết quả Retest (`4/4 lỗi đã Closed` trên `7f2ed1a`) | Trí | ↳ Trí |
| **15** | Kịch bản Demo trực tiếp (Luồng khép kín: Web Admin/PT ↔ Mobile Member + AI) | Hợp | **Hợp (~2.5p) + Quang (~2.0p)** *(Demo trực tiếp tổng ~4.5–5.0 phút)* |
| **16** | Các bước kiểm tra Demo / Màn hình dự phòng *(ẩn hoặc chiếu khi cần)* | Hợp + Quang | ↳ Dự phòng nếu rớt mạng |
| **17** | Kết quả đạt được & Tổng kết tiến độ hằng tuần | Quyền | **Quyền** *(~2.0 phút cho Slide 7 + 17–18)* |
| **18** | Hạn chế hiện tại, Hướng phát triển & Q&A | Quyền | ↳ Quyền mở Q&A |

*(Ghi chú phân chia thời lượng nói hợp lý nhất: **Liệu 2.5–3p → Quyền 1p (QLDA) → Quang 1.5p (Kiến trúc) → Trí 3–3.5p (Test + Katalon) → Hợp 2.5–3p (Demo Web/PT) + Quang 2p (Demo Mobile/AI) → Quyền 1.5p (Tổng kết & chốt)** = ~14.5–15 phút. Ai cũng nói **≥ 2.5 phút**!)*

---

## 5. Bộ câu hỏi Q&A trọng tâm cần chuẩn bị trước (10 phút)

1. **Quá trình phát hiện & xử lý 4 lỗi trong PA5 (bao gồm `BUG-PA5-UC14-001` và `BUG-PA5-UC16-001`) diễn ra như thế nào?** *(Trí + Quang trả lời)*  
   - Nhóm thực hiện 2 đợt kiểm thử phát hiện `2` ca `Failed` (`TC-UC16-004`, `TC-UC14-001`) và `4` lỗi (`BUG-UC05-002`, `BUG-PA5-UC02-001`, `BUG-PA5-UC16-001`, `BUG-PA5-UC14-001`), sau đó vá dứt điểm trong build `7f2ed1a` (tạo `createDtoValidationPipe` chuẩn hóa `VALIDATION_ERROR` + `fieldErrors`, sửa `notifications.service.ts`, và ép kiểu `${from}::date` ở `progress.service.ts:239`), chạy retest lại `22` ca đạt **22/22 Passed** và đóng toàn bộ **4/4 lỗi (Closed)**.
2. **Tại sao dùng Katalon Studio cho 2 UC Web mà không dùng cho AI/Mobile?** *(Trí + Quyền trả lời)*  
   - Chọn 2 luồng Web ổn định, tất định (`UC02`, `UC17`/`UC04`) giúp kịch bản hồi quy chạy nhanh, không phụ thuộc bên thứ ba (VNPay/LLM) và dễ tái lập khi chấm bài. Các luồng Mobile & AI được kiểm tra thông qua bộ test API/E2E và chụp UI thực tế ở Mục b.
3. **Làm sao tránh quét QR check-in / thanh toán / hoàn thành buổi PT bị ghi nhận 2 lần khi mạng chậm?** *(Hợp + Quang trả lời)*  
   - Backend dùng `idempotencyKey` / `requestId` + ràng buộc transaction trong PostgreSQL (`UC05`, `UC08`, `UC09`, `UC11`) và chữ ký/TTL ngắn trên mã QR (`UC03`, `UC09`).
4. **AI (`UC18`, `UC19`) có tự ý sửa giáo án hoặc chẩn đoán y tế bậy không?** *(Quang trả lời)*  
   - Không: AI chỉ tạo bản nháp (`UC18`) hoặc tối đa 3 gợi ý thay thế (`UC19`), phải qua lớp kiểm định/an toàn (safety block từ khóa chấn thương/y tế) và chỉ ghi DB khi hội viên bấm xác nhận.

---

## 6. Cấu trúc thư mục nộp bài `PA5-Group13.zip` (Hạn 22/12/2026)

```text
PA5-Group13/
├── README.md                              # Mô tả cấu trúc gói nộp, link repo, cách chạy nhanh & tài khoản demo
├── a_Source_Code/
│   ├── Group13-FitHub-PA5-src.zip         # Mã nguồn sạch (không chứa node_modules, .env thật, file rác)
│   └── HUONG_DAN_CHAY_VA_DEPLOY.md        # Lệnh chạy local & thông tin môi trường
├── b_Testing/
│   ├── FitHub-Group13-TestPlan-PA5.docx   # Đã đồng bộ số liệu 98 ca / 19 UC / 4 bug
│   ├── PA5-FitHub-Test-Cases.xlsx         # 98 ca (98 Passed, 0 Failed, 0 Not Run)
│   ├── PA5-FitHub-Test-Report.xlsx        # Tổng kết 19 UC + 4 lỗi (Closed)
│   ├── SCRUM-117-TEST-REPORT.md           # Tóm tắt kỹ thuật đợt 1, đợt 2 & retest
│   └── evidence/                          # Bằng chứng API/DB + 37 ảnh chụp UI thực tế (965648d, 5cf1e8f, 7f2ed1a)
├── c_Automated_Testing/
│   ├── Katalon-FitHub-PA5/                # Toàn bộ thư mục project Katalon Studio chạy được
│   └── Automated-Testing-Report-PA5.docx  # Báo cáo chi tiết tên ca, kịch bản từng bước, kết quả & ảnh log
├── d_Weekly_Reports/
│   ├── Report week 8 Group 13.docx
│   ├── Report week 9 Group 13.docx
│   ├── Report week 10 Group 13.docx
│   └── Report week 11 Group 13.docx
└── e_Presentation/
    ├── FitHub-Group13-PA5-Slides.pptx
    ├── FitHub-Group13-PA5-Slides.pdf
    └── Demo-Backup-Videos/                # Video quay dự phòng Web Admin/PT + Mobile/AI
```

**Quy tắc chung:** Tuyệt đối kiểm tra không để sót file lock Office `~$*.xlsx` / `~$*.docx`, không đưa secret/API key thật hay `.env` vào file nén.
