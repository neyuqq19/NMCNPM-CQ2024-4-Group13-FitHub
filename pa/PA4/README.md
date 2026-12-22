# Hướng dẫn sử dụng thư mục nộp bài PA4 — Nhóm 13 (FitHub)

Thư mục này lưu trữ toàn bộ tài liệu, sơ đồ thiết kế, kết quả kiểm thử, minh chứng thực thi và báo cáo hằng tuần phục vụ giai đoạn **PA4** của dự án **FitHub** (học phần *Nhập môn Công nghệ Phần mềm – NMCNPM-CQ2024-4*).

## 1. Thông tin nhóm thực hiện

- **Nhóm:** 13 — **Dự án:** FitHub (Hệ thống quản lý phòng tập)
- **Thành viên:**
  - `24120424` – Nguyễn Hữu Quyền (Project Manager / Implementer)
  - `24120448` – Võ Nhật Liệu (Business Analyst / Implementer)
  - `24120443` – Trịnh Văn Hợp (Designer / Implementer)
  - `24120464` – Trương Minh Quang (Implementer)
  - `24120475` – Nguyễn Trần Minh Trí (Tester / Implementer)

---

## 2. Đối chiếu cấu trúc thư mục với yêu cầu PA4

| Mục yêu cầu PA4 | Trọng số | Tài liệu / Thư mục tương ứng trong `PA4-Group13/` | Ghi chú nội dung |
|---|---|---|---|
| **a. Chỉnh sửa Tài liệu Kiến trúc Phần mềm (SAD)** | 15đ | `rup_sad.docx`<br>`So_do_kien_truc/`<br>`So_do_lop/` | - `rup_sad.docx` (v2.0, cập nhật 21/11/2026): cập nhật Mục 1–4 theo góp ý PA3 và bổ sung Mục 5 (*Deployment*) + Mục 6 (*Implementation View*).<br>- `So_do_kien_truc/`: 3 sơ đồ kiến trúc (tổng thể, phụ thuộc nghiệp vụ, xử lý nền tích hợp) và 2 sơ đồ triển khai (`4_Trien_khai_demo_local.png`, `5_Trien_khai_muc_tieu.png`).<br>- `So_do_lop/`: 11 sơ đồ lớp (`4.1` đến `4.11`) dùng cho phần Logical View. |
| **b. Bản mẫu giao diện người dùng (UI Prototype)** | 15đ | `Prototype_UI.docx` | Phiên bản v1.0 gồm màn hình chính (*Web · Tổng quan quản trị*, *Mobile · Trang chủ hội viên*) và các màn hình kịch bản chính cho `UC03`, `UC05`, `UC08` kèm mô tả mục đích và cách sử dụng dưới mỗi hình. |
| **c. Phần mềm hoạt động được** | 10đ | `Group13-FitHub-PA4-src.zip` | Gói mã nguồn hoàn chỉnh (237 tệp, đã đóng gói kèm `backend/.env` cấu hình Supabase + `RESEND_API_KEY` và `mobile-client/.env`). Chi tiết cài đặt xem trong `README.md` bên trong file zip. |
| **d. Kế hoạch kiểm thử, Ca kiểm thử & Báo cáo kiểm thử** | 35đ | `Kiem_thu/` | - `FitHub-Group13-TestPlan-v1.6.docx`: Kế hoạch kiểm thử.<br>- `ket-qua/6305e35/`: Bộ 24 ca kiểm thử cho 3 use-case (`UC03`: 7 ca, `UC05`: 8 ca, `UC08`: 9 ca) và `FitHub-Test-Report.xlsx`.<br>- `evidence/6305e35/`: 75 tệp minh chứng chạy test (PNG/JSON) + 2 tệp bổ sung sau đợt chạy. |
| **e. Báo cáo hằng tuần** | 5đ | `Report_week/` | Gồm báo cáo từ tuần cuối đã nộp ở kỳ trước đến thời điểm nộp PA4:<br>- `Report week 6 Group 13-v8.docx` (11/11/2026 – 17/11/2026)<br>- `Report week 7 Group 13-v9.docx` (18/11/2026 – 24/11/2026) |

---

## 3. Cấu trúc chi tiết thư mục `PA4-Group13/`

```text
PA4-Group13/
├── README.md                                  # Tệp hướng dẫn sử dụng thư mục hiện tại
├── Group13-FitHub-PA4-src.zip                 # (Mục c) Mã nguồn phần mềm hoạt động được (kèm .env)
├── rup_sad.docx                               # (Mục a) Tài liệu Kiến trúc Phần mềm (SAD v2.0)
├── Prototype_UI.docx                          # (Mục b) Bản mẫu giao diện người dùng (v1.0)
├── So_do_kien_truc/                           # Ảnh sơ đồ kiến trúc & triển khai trích xuất/nguồn cho SAD
│   ├── 1_Kien_truc_tong_the.png
│   ├── 2_Phu_thuoc_nghiep_vu.png
│   ├── 3_Xu_ly_nen_tich_hop.png
│   ├── 4_Trien_khai_demo_local.png
│   └── 5_Trien_khai_muc_tieu.png
├── So_do_lop/                                 # Ảnh 11 sơ đồ lớp cho Logical View của SAD
│   ├── 4.1 Tài khoản và phân quyền.png
│   ├── 4.2 Thống kê và báo cáo.png
│   ├── 4.3 Hội viên và gói tập.png
│   ├── 4.4 Thanh toán.png
│   ├── 4.5 Quản lý PT và lịch hẹn.png
│   ├── 4.6 Check-in.png
│   ├── 4.7 Quản lý thiết bị phòng tập.png
│   ├── 4.8 Thư viện bài tập.png
│   ├── 4.9 Nhật ký và phân tích tập luyện.png
│   ├── 4.10 Tích hợp AI.png
│   └── 4.11 Thông báo.png
├── Kiem_thu/                                  # (Mục d) Tài liệu & kết quả kiểm thử chức năng
│   ├── FitHub-Group13-TestPlan-v1.6.docx      # Kế hoạch kiểm thử (Test Plan v1.6)
│   ├── ket-qua/
│   │   └── 6305e35/                           # Kết quả chạy trên build origin/main 6305e35 (22/11/2026)
│   │       ├── FitHub-Test-Report.xlsx        # Báo cáo tổng hợp (Test summary report & Bug report)
│   │       ├── UC03-Test-cases.xlsx           # 7 ca kiểm thử — UC03: Check-in phòng tập
│   │       ├── UC05-Test-cases.xlsx           # 8 ca kiểm thử — UC05: Quản lý gói tập của hội viên
│   │       └── UC08-Test-cases.xlsx           # 9 ca kiểm thử — UC08: Đặt lịch hẹn PT 1-1
│   └── evidence/
│       └── 6305e35/                           # Minh chứng thực thi tự động (Playwright + Edge + API/DB)
│           ├── smoke/                         # Kiểm tra khói: smoke.json, git-db-config.txt, ảnh Web/Mobile
│           ├── UC03/                          # Fixture + thư mục minh chứng TC-UC03-001 .. TC-UC03-007
│           ├── UC05/                          # Fixture + thư mục minh chứng TC-UC05-001 .. TC-UC05-008
│           ├── UC08/                          # Fixture + thư mục minh chứng TC-UC08-001 .. TC-UC08-009
│           └── bo-sung/                       # kiem-tra-thieu-truong.json (kiểm tra bổ sung ngoài 24 ca)
└── Report_week/                               # (Mục e) Báo cáo tiến độ hằng tuần
    ├── Report week 6 Group 13-v8.docx
    └── Report week 7 Group 13-v9.docx
```

---

## 4. Hướng dẫn tra cứu & sử dụng từng phần

### 4.1. Đọc tài liệu thiết kế & giao diện (Mục a, b)
1. Mở **`rup_sad.docx`** để xem toàn bộ tài liệu kiến trúc phần mềm đã chỉnh sửa (bao gồm cả Mục 5 *Deployment* và Mục 6 *Implementation View*).
2. Nếu cần xem hình ảnh sơ đồ ở độ phân giải gốc (khi chữ trong Word nhỏ), mở trực tiếp các tệp `.png` tương ứng trong **`So_do_kien_truc/`** và **`So_do_lop/`**.
3. Mở **`Prototype_UI.docx`** để xem phác thảo giao diện Web Admin và Mobile App theo từng màn hình chính và các kịch bản `UC03`, `UC05`, `UC08`.

### 4.2. Chạy phần mềm hoạt động được (Mục c)
- Giải nén **`Group13-FitHub-PA4-src.zip`** ngay trong thư mục `PA4-Group13/` (hoặc mở thư mục mã nguồn tại `D:\DoAnNMCNPM\Group13-FitHub\src\`).
- Gói zip đã kèm sẵn `backend/.env` (trỏ trực tiếp DB Supabase và có `RESEND_API_KEY`) cùng `mobile-client/.env`, nên khi giải nén xong có thể chạy `npm ci` → `npm run db:generate` → `npm run dev:api` / `npm run dev:web` / `npm run dev:mobile` (hoặc chuyển `backend/.env` về cấu hình local trong `backend/.env.example` nếu muốn chạy PostgreSQL cục bộ qua `npm run db:local`).
- Tham khảo chi tiết và danh sách tài khoản mẫu trong tệp `README.md` ở thư mục gốc sau khi giải nén.

### 4.3. Kiểm tra hồ sơ kiểm thử & đối chiếu minh chứng (Mục d)
1. Đọc **`Kiem_thu/FitHub-Group13-TestPlan-v1.6.docx`** để nắm phạm vi chức năng kiểm thử, môi trường, tiêu chí nghiệm thu và lịch kiểm thử.
2. Mở **`Kiem_thu/ket-qua/6305e35/FitHub-Test-Report.xlsx`**:
   - Sheet `Test summary report`: tổng hợp thông tin build `6305e35`, môi trường thực thi (Windows 11, Node `v24.15.0`, PostgreSQL `18.6` tại `fithub_test`, Playwright `1.65.0`, Microsoft Edge, Expo Web `390×844`), kết quả **24/24 Pass** (`UC03`: 7/7, `UC05`: 8/8, `UC08`: 9/9), các sai khác so với kế hoạch và ghi chú thực thi.
   - Sheet `Bug report`: ghi nhận lỗi đã phát hiện (`BUG-UC05-002`, mức độ `Low`, trạng thái `Open` — API xác nhận thu tiền trả mã `INTERNAL_ERROR` thay vì `VALIDATION_ERROR` khi thiếu trường đầu vào).
3. Mở từng file **`UC03-Test-cases.xlsx`**, **`UC05-Test-cases.xlsx`**, **`UC08-Test-cases.xlsx`** (sheet `Features` và `Test cases`) để xem mô tả chi tiết từng ca kiểm thử (`TC-UC03-001`..`007`, `TC-UC05-001`..`008`, `TC-UC08-001`..`009`).
4. Đối chiếu minh chứng thực tế của từng ca trong **`Kiem_thu/evidence/6305e35/<UC>/<TC-ID>/`**:
   - Ảnh `.png`: giao diện trước/sau thao tác trên Web Admin / Web PT / Mobile (Expo Web).
   - Tệp `api-db.json`: phản hồi API và trạng thái dữ liệu trong DB `fithub_test` kèm thông số thực thi.
   - Thư mục `smoke/`: xem `smoke.json` và `git-db-config.txt` để đối chiếu commit hash `6305e35`, cấu hình DB và kiểm tra đăng nhập theo vai trò.

### 4.4. Xem báo cáo hằng tuần (Mục e)
- Mở hai tệp trong **`Report_week/`** theo thứ tự thời gian từ Tuần 6 (`11/11/2026 – 17/11/2026`) đến Tuần 7 (`18/11/2026 – 24/11/2026`) để theo dõi phân công công việc, kết quả hoàn thành, các vấn đề phát sinh và hướng xử lý.

---

## 5. Lưu ý cho nhóm trước khi đóng gói nộp bài

- **Bảo mật tệp `.env`:** `Group13-FitHub-PA4-src.zip` hiện chứa `backend/.env` có thông tin kết nối Supabase và `RESEND_API_KEY`; chỉ dùng để nộp bài cho giảng viên/trợ giảng trên Moodle, **không đăng tải lên repository công khai**.
- **Định dạng nộp:** Kiểm tra lại yêu cầu của giảng viên/trợ giảng xem cần xuất các tệp `.docx` (`rup_sad.docx`, `Prototype_UI.docx`, `FitHub-Group13-TestPlan-v1.6.docx`, các `Report week`) sang `.pdf` hay nộp nguyên định dạng `.docx`/`.xlsx`.
- **Tên tệp và gói nén:** Thống nhất quy tắc đặt tên file nén nộp bài (ví dụ `PA4-Group13.zip`) tương tự các kỳ trước nếu Moodle yêu cầu.
