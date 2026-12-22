# Hướng dẫn sử dụng thư mục nộp bài PA5 — Nhóm 13 (FitHub)

Thư mục này tập hợp đầy đủ tài liệu, mã nguồn, kết quả kiểm thử thủ công & tự động, minh chứng thực thi, báo cáo hằng tuần và bộ slide thuyết trình phục vụ giai đoạn **PA5** của dự án **FitHub** (học phần *Nhập môn Công nghệ Phần mềm – NMCNPM-CQ2024-4*).

## 1. Thông tin nhóm thực hiện

- **Nhóm:** 13 — **Dự án:** FitHub (Hệ thống Quản lý Phòng Gym & Trợ lý Tập luyện AI)
- **Repository:** https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub
- **Mốc thuyết trình:** 19/12/2026 — **Hạn nộp:** 22/12/2026
- **Thành viên:**
  - `24120424` – Nguyễn Hữu Quyền *(Project Manager / Implementer)*
  - `24120368` – Võ Nhật Liệu *(Business Analyst / Implementer)*
  - `24120318` – Trịnh Văn Hợp *(Designer / Implementer)*
  - `24120420` – Trương Minh Quang *(Implementer)*
  - `24120471` – Nguyễn Trần Minh Trí *(Tester / Implementer)*

---

## 2. Đối chiếu cấu trúc thư mục với yêu cầu PA5

| Mục yêu cầu PA5 | Trọng số | Thư mục / Tệp tương ứng trong `PA5-Group13/` | Ghi chú nội dung |
| :--- | :--- | :--- | :--- |
| **a – Hiện thực** | Chấm qua thuyết trình / demo | `a_Source_Code/` | - `Group13-FitHub-PA5-src.zip`: mã nguồn sạch từ commit `613c139` (`19/19` Use Cases), không chứa `.env` thật, khóa dịch vụ hay `node_modules`.<br>- `HUONG_DAN_CHAY_VA_DEPLOY.md`: URL Demo trực tuyến, lệnh chạy local & kiến trúc triển khai. |
| **b – Thiết kế ca kiểm thử, thực thi kiểm thử và báo cáo** | **30 điểm** | `b_Testing/` | - `FitHub-Group13-TestPlan-PA5.docx`: Kế hoạch kiểm thử PA5 đã đồng bộ số liệu.<br>- `PA5-FitHub-Test-Cases.xlsx`: `98` ca kiểm thử cho `19/19` UC (**98 Passed, 0 Failed, 0 Not Run**).<br>- `PA5-FitHub-Test-Report.xlsx`: Tổng kết kiểm thử & danh sách `4/4` lỗi đã **Closed** (`BUG-UC05-002`, `BUG-PA5-UC02-001`, `BUG-PA5-UC16-001`, `BUG-PA5-UC14-001`).<br>- `SCRUM-117-TEST-REPORT.md`: Tóm tắt kỹ thuật Đợt 1, Đợt 2 & Retest.<br>- `evidence/`: Minh chứng API/DB (`api-db.json`) và ảnh chụp UI thực tế (`965648d`, `5cf1e8f`, `7f2ed1a`, `bdd6f6f`). |
| **c – Kiểm thử tự động (Katalon Studio)** | **10 điểm** *(+ chấm thuyết trình)* | `c_Automated_Testing/` | - `Katalon-FitHub-PA5/`: Project Katalon Studio `11.8.0` (Edge Chromium) gồm Test Suite `TS_PA5_FitHub_Web` với `4` kịch bản cho `2` UC (`UC02`, `UC17`) đạt **4/4 Passed** (`ADMIN_PASSWORD` để trống an toàn).<br>- `Automated-Testing-Report-PA5.docx`: Báo cáo chi tiết tên ca, kịch bản và kết quả.<br>- `KatalonRecorder-FitHub-PA5.html`, `HUONG-DAN-KATALON.md`, `README.md`, `evidence/`: Bản dự phòng Katalon Recorder, hướng dẫn chạy lại & ảnh Log Viewer / màn hình từng ca. |
| **d – Báo cáo hằng tuần** | **5 điểm** | `d_Weekly_Reports/` | Chuỗi báo cáo từ sau Week 7 (đã nộp ở PA4) đến tuần hoàn tất nộp bài:<br>- `Report week 8 Group 13.docx` (`25/11/2026 – 01/12/2026`)<br>- `Report week 9 Group 13.docx` (`02/12/2026 – 08/12/2026`)<br>- `Report week 10 Group 13.docx` (`09/12/2026 – 15/12/2026`)<br>- `Report week 11 Group 13.docx` (`16/12/2026 – 22/12/2026`)<br>- `Jira sprint 6.xlsx`: Bảng theo dõi backlog & tiến độ Jira Sprint 6 (đã định dạng cột). |
| **e – Thuyết trình dự án** | **80 điểm** *(Nội dung 30%, Trình bày 30%, Demo 40%)* | `e_Presentation/` | - `FitHub-Group13-PA5-Slides.pptx` & `.pdf` (`17` slide, 16:9, tiếng Việt) |

*(Ghi chú: đề PA5 nêu tổng điểm đầu trang là 120 điểm.)*

---

## 3. Cấu trúc thư mục chi tiết

```text
PA5-Group13/
├── README.md                                  # Hướng dẫn sử dụng thư mục nộp bài hiện tại
├── a_Source_Code/
│   ├── Group13-FitHub-PA5-src.zip             # (Mục a) Mã nguồn sạch từ git HEAD (613c139)
│   └── HUONG_DAN_CHAY_VA_DEPLOY.md            # Hướng dẫn chạy local & triển khai
├── b_Testing/
│   ├── FitHub-Group13-TestPlan-PA5.docx       # (Mục b) Kế hoạch kiểm thử PA5
│   ├── PA5-FitHub-Test-Cases.xlsx             # 98 ca kiểm thử (98 Passed, 0 Failed)
│   ├── PA5-FitHub-Test-Report.xlsx            # Báo cáo tổng kết & 4 lỗi (Closed)
│   ├── SCRUM-117-TEST-REPORT.md               # Tóm tắt kỹ thuật các đợt test & retest
│   └── evidence/                              # Minh chứng API/DB & ảnh chụp UI thực tế
│       ├── 5cf1e8f/                           # Đợt 2: 7 UC mới PA5
│       ├── 7f2ed1a/                           # Đợt 3: Retest 4 lỗi QA
│       ├── 965648d/                           # Đợt 1: 12 UC PA4
│       └── bdd6f6f/                           # Ảnh minh chứng UI bổ sung
├── c_Automated_Testing/
│   ├── Automated-Testing-Report-PA5.docx      # (Mục c) Báo cáo kiểm thử tự động Katalon
│   ├── HUONG-DAN-KATALON.md                   # Hướng dẫn mở/chạy project & xử lý lỗi
│   ├── KatalonRecorder-FitHub-PA5.html        # Bản dự phòng chạy bằng Katalon Recorder
│   ├── README.md                              # Tóm tắt kết quả 4/4 Passed
│   ├── evidence/                              # Ảnh Job Progress, Log Viewer & từng ca
│   └── Katalon-FitHub-PA5/                    # Project Katalon Studio hoàn chỉnh
├── d_Weekly_Reports/
│   ├── Report week 8 Group 13.docx            # (Mục d) 25/11/2026 – 01/12/2026
│   ├── Report week 9 Group 13.docx            # 02/12/2026 – 08/12/2026
│   ├── Report week 10 Group 13.docx           # 09/12/2026 – 15/12/2026
│   ├── Report week 11 Group 13.docx           # 16/12/2026 – 22/12/2026
│   └── Jira sprint 6.xlsx                     # Bảng theo dõi Jira Sprint 6 (đã bung rộng cột)
└── e_Presentation/
    ├── FitHub-Group13-PA5-Slides.pptx         # (Mục e) 17 slide thuyết trình (16:9, tiếng Việt)
    └── FitHub-Group13-PA5-Slides.pdf          # Bản xuất PDF của bộ slide
```

---

## 4. Hướng dẫn tra cứu & sử dụng nhanh

### 4.1. Chạy phần mềm hoặc xem bản Demo (Mục a)
- **Demo trực tuyến:** Web Portal `https://fithubgroup13.vercel.app/#/login` · Backend API `https://fithub-api-production-ade31245.up.railway.app`
- **Chạy cục bộ:** giải nén `a_Source_Code/Group13-FitHub-PA5-src.zip` và làm theo `a_Source_Code/HUONG_DAN_CHAY_VA_DEPLOY.md` (hoặc `DEPLOY.md` và `src/docs/SCRUM-134-DEMO.md` bên trong gói zip).

### 4.2. Kiểm tra hồ sơ kiểm thử & minh chứng (Mục b)
1. Mở `b_Testing/FitHub-Group13-TestPlan-PA5.docx` để xem kế hoạch kiểm thử.
2. Mở `b_Testing/PA5-FitHub-Test-Report.xlsx` để xem tổng kết `19/19 UC` (**98 Passed / 0 Failed**) và sheet `Bug report` (`4/4` lỗi **Closed**).
3. Mở `b_Testing/PA5-FitHub-Test-Cases.xlsx` trực tiếp trong thư mục `b_Testing/` — toàn bộ `98` liên kết trong cột minh chứng trỏ tương đối tới `evidence/...` nên có thể nhấp mở ngay.
4. Xem tóm tắt kỹ thuật tại `b_Testing/SCRUM-117-TEST-REPORT.md`.

### 4.3. Mở và chạy lại kiểm thử tự động (Mục c)
1. Đọc báo cáo chi tiết tại `c_Automated_Testing/Automated-Testing-Report-PA5.docx`.
2. Mở `c_Automated_Testing/Katalon-FitHub-PA5/Katalon-FitHub-PA5.prj` bằng **Katalon Studio**.
3. Khởi động ứng dụng ở `http://127.0.0.1:5173/#/login`, cung cấp biến `QA_PASSWORD` (hoặc nhập `ADMIN_PASSWORD` trong Profile mà không lưu lại), sau đó chạy `Test Suites/TS_PA5_FitHub_Web` bằng **Edge Chromium**.
4. Xem thêm hướng dẫn chi tiết tại `c_Automated_Testing/HUONG-DAN-KATALON.md` và `c_Automated_Testing/README.md`.

### 4.4. Xem báo cáo hằng tuần (Mục d)
- Mở theo thứ tự từ `Report week 8 Group 13.docx` đến `Report week 11 Group 13.docx` và bảng tiến độ `Jira sprint 6.xlsx` trong `d_Weekly_Reports/`.

---

## 5. Xác nhận đóng gói gói nộp

1. Đầy đủ 5 mục **a, b, c, d, e**, kèm `Jira sprint 6.xlsx` trong `d_Weekly_Reports/` và bộ `17` slide tiếng Việt (`pptx` + `pdf`) trong `e_Presentation/`.
2. Không chứa tệp khóa Office (`~$*.docx`, `~$*.xlsx`), `.DS_Store`, `Thumbs.db`, `.env` thật hay mật khẩu/khóa bí mật.
3. Toàn bộ thư mục `PA5-Group13/` đã được nén đồng bộ thành **`PA5-Group13.zip`** trước hạn nộp **22/12/2026**.
