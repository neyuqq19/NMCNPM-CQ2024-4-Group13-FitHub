# Hướng dẫn Nhiệm vụ — Nguyễn Trần Minh Trí (`24120475`)

**Vai trò trong PA5:** Tester chính — phụ trách hoàn thiện **Mục c (Kiểm thử tự động – Katalon Studio)**, đồng bộ **Test Plan**, và trình bày phần **Kiểm thử phần mềm + Quản lý dự án** khi thuyết trình.  
**Mốc bàn giao bắt buộc:**
- **12/12/2026 (22:00):** Cài xong Katalon Studio, record & chạy `Passed` được **ít nhất 1 kịch bản**, gửi ảnh vào nhóm để kiểm tra môi trường.
- **14/12/2026 (22:00):** Nộp đủ Project Katalon (4 kịch bản chạy xanh) + file `Automated-Testing-Report-PA5.docx` + file `FitHub-Group13-TestPlan-PA5.docx` đã đồng bộ số liệu.
- **15/12/2026 (22:00):** Gửi 4 slide phần Testing (Slide 11–14) cho Liệu ghép vào bộ chung.

---

## 1. Ghi nhận hiện trạng phần Mục b (Đã chốt xong, KHÔNG phải chạy lại)

Bộ kiểm thử thủ công & bán tự động cho **19/19 Use Cases** đã hoàn tất và đóng gói dưới tên `Tester: Nguyễn Trần Minh Trí`:
- File Test Cases: `Group13-FitHub/docs/test/SCRUM-117/PA5-FitHub-Test-Cases.xlsx` (**98 ca**: **98 Passed, 0 Failed, 0 Not Run**).
- File Test Report: `Group13-FitHub/docs/test/SCRUM-117/PA5-FitHub-Test-Report.xlsx` (**4 lỗi đã Closed**: `BUG-UC05-002`, `BUG-PA5-UC02-001`, `BUG-PA5-UC16-001`, `BUG-PA5-UC14-001`).
- Ảnh chụp UI thực tế: **37 ảnh `.png`** (34 ảnh gắn vào đủ 19/19 UC + 3 ảnh `smoke/`) tại `evidence/965648d/` và `evidence/5cf1e8f/`.
- Build kiểm thử: Đợt 1 (`965648d`), Đợt 2 (`5cf1e8f` / `c7ecc60`), Đợt 3 Retest sau fix lỗi (`7f2ed1a` — `origin/main`).

**Lưu ý quan trọng:** Toàn bộ **98/98 ca đã đạt Passed** và **4/4 bug đã được fix & đóng (`Closed`)**. Trí không cần chạy lại 98 ca này nữa.

---

## 2. Nhiệm vụ 1 (Trọng tâm): Mục c — Kiểm thử tự động bằng Katalon Studio (10 điểm)

Đề PA5 yêu cầu:
- Thực hiện kiểm thử tự động cho **tối thiểu 2 Use Cases**, mỗi UC **tối thiểu 2 kịch bản** (tổng **4 test scripts**).
- Dùng **Katalon Studio** (có thể dùng tính năng **Record Web** để ghi thao tác).
- Kịch bản **phải chạy lại được** (Playback không lỗi) và có **tài liệu báo cáo chi tiết** (tên ca kiểm thử, kịch bản, kết quả `Passed/Failed`).

### 2.1. Chọn 2 Use Cases Web KHÔNG cần API Key AI / VNPay / OTP

Để tránh hoàn toàn lỗi thiếu `GEMINI_API_KEY`, `RESEND_API_KEY` hay cổng VNPay, Trí **chỉ chạy trên Web Admin** với 2 UC sau:

| Use Case | Đường dẫn Web (`HashRouter`) | 2 Kịch bản bắt buộc | Điều kiện Pass cần verify trong Katalon |
|---|---|---|---|
| **UC02 — Đăng nhập Web Admin/PT** | `http://localhost:5173/#/login` *(hoặc URL Vercel nếu dùng deploy)* | **1. `TC_AUTO_UC02_01`:** Đăng nhập Admin hợp lệ (`admin@fithub.vn` / mật khẩu demo) | `Verify Element Present` thấy tiêu đề Dashboard / tên tài khoản `Nguyễn Hữu Quyền` hoặc nút `Đăng xuất`; URL chuyển khỏi `#/login`. |
| **UC02** *(tiếp)* | `http://localhost:5173/#/login` | **2. `TC_AUTO_UC02_02`:** Đăng nhập sai mật khẩu (hoặc tài khoản hội viên `minhanh@example.com` bị chặn quyền Web) | Ở lại trang đăng nhập, `Verify Text Present` / `Verify Element Visible` thấy thông báo lỗi đăng nhập hoặc không vào được Dashboard. |
| **UC17 — Báo cáo vận hành (Web Admin)** | `http://localhost:5173/#/reports/operations` *(sau khi login Admin)* | **3. `TC_AUTO_UC17_01`:** Mở trang Báo cáo vận hành → chọn nhóm thời gian / khoảng ngày hợp lệ → bấm `Áp dụng` | `Verify Element Present` thấy tiêu đề `Báo cáo vận hành`, các thẻ số liệu (`Đã thu`, `Hội viên`, bảng theo kỳ) hiển thị bình thường, không có thông báo lỗi. |
| **UC17** *(tiếp)* | `http://localhost:5173/#/reports/operations` | **4. `TC_AUTO_UC17_02`:** Nhập khoảng ngày không hợp lệ (`Từ ngày` lớn hơn `Đến ngày`, ví dụ `2026-12-10` đến `2026-12-01`) → bấm `Áp dụng` | `Verify Element Visible` / `Verify Text Present` thấy thông báo lỗi validation khoảng ngày trên giao diện, bảng số liệu cũ không bị sập trang. |

> **Phương án thay thế nếu UC17 khó thao tác ô chọn ngày trên máy Trí:** Có thể đổi cặp UC số 2 sang **UC04 – Quản lý Hội viên** (`http://localhost:5173/#/members`):  
> - `TC_AUTO_UC04_01`: Vào `#/members`, nhập từ khóa `HV001` hoặc `Minh Anh` vào ô tìm kiếm → xác minh dòng hội viên tương ứng hiện trong bảng.  
> - `TC_AUTO_UC04_02`: Mở `#/members/new` (thêm hội viên), bỏ trống họ tên/SĐT hoặc nhập SĐT sai định dạng rồi bấm Lưu → xác minh hiện lỗi validation và chưa tạo bản ghi.

### 2.2. Cách bật app để Record Katalon (KHÔNG cần Gemini API Key)

**Cách A — Nếu nhóm cung cấp URL Web Vercel đã deploy:**
- Chỉ cần mở Katalon Studio và trỏ URL thẳng tới `<URL_VERCEL>/#/login`. Không cần chạy backend hay database trên máy.

**Cách B — Chạy local trên máy Trí (chỉ 3 terminal, hoàn toàn không cần AI key):**
Mở repo `D:\DoAnNMCNPM\Group13-FitHub` (nhánh `main` đã pull mới nhất), đảm bảo `src/backend/.env` đã có `DATABASE_URL` trỏ local DB hoặc dùng PostgreSQL nhúng của repo:

1. **Terminal 1 (Database local):**
   ```powershell
   cd src
   npm run db:local
   ```
2. **Terminal 2 (Chuẩn bị DB lần đầu + chạy Backend API cổng 3000):**
   ```powershell
   cd src
   # Chỉ cần chạy db:prepare ở lần đầu nếu DB chưa có bảng/seed:
   # npm run db:prepare
   npm run dev:api
   ```
   *(Lưu ý: Với `UC02`, `UC04`, `UC17`, nếu chưa cấu hình `GEMINI_API_KEY` thì API vẫn khởi động và phục vụ các trang Web Admin bình thường; không cần bật Mobile Expo.)*
3. **Terminal 3 (Web Client cổng 5173):**
   ```powershell
   cd src
   npm run dev:web
   ```
4. Kiểm tra bằng trình duyệt: mở `http://localhost:5173/#/login`, đăng nhập thử bằng `admin@fithub.vn` và mật khẩu seed trong `src/backend/.env` (`SEED_PASSWORD`, mặc định bộ test dùng `FitHubDemo!2026`).

### 2.3. Từng bước thao tác trong Katalon Studio

1. **Tải & tạo Project:**
   - Tải **Katalon Studio** (bản Free), đăng nhập tài khoản Katalon.
   - `File` → `New` → `Project`: đặt tên `Katalon-FitHub-PA5`, Type = `Web`.
2. **Ghi kịch bản bằng Record Web (cho từng Test Case):**
   - Nhấn icon **Record Web** trên thanh công cụ.
   - Nhập URL bắt đầu: `http://localhost:5173/#/login` (hoặc URL deploy). Chọn trình duyệt Chrome / Edge.
   - Thao tác chậm rãi từng bước theo đúng bảng mục 2.1 (với `UC17`, cần record luôn bước đăng nhập Admin rồi bấm menu `Báo cáo vận hành` ở sidebar trái để mỗi Test Case có thể chạy độc lập từ đầu).
   - **Quan trọng (bắt buộc để được chấm Passed thật):** Trong lúc đang Record hoặc sau khi Save vào Script/Manual view, thêm bước **Assertion (`Verify Element Present` / `Verify Element Visible` / `Verify Text Present`)** kiểm tra đúng kết quả mong đợi chứ không chỉ dừng ở hành động `Click`/`Set Text`.
   - Sau khi lưu Object Repository, đặt tên gọn theo UC (vd: `Page_Login/input_email`, `Page_Report/btn_Apply`).
3. **Chỉnh lại bước Wait nếu chạy lại bị nhanh quá:**
   - Thêm `WebUI.waitForElementVisible(..., 10)` trước các nút bấm chuyển trang hoặc sau khi bấm `Đăng nhập` / `Áp dụng` để khi bấm **Run** không bị fail do UI chưa kịp render.
4. **Gom vào Test Suite & chạy kiểm tra:**
   - Tạo `Test Suites/TS_PA5_FitHub_Web`, thêm cả 4 Test Cases vào.
   - Bấm **Run** toàn bộ Test Suite từ đầu tới cuối **2 lần liên tiếp**, đảm bảo cả 4 ca đều báo **PASSED** xanh.
   - Chụp ảnh màn hình kết quả xanh trong tab **Log Viewer / Test Suite Result** và xuất report (HTML/CSV nếu Katalon cho xuất).

### 2.4. Mẫu cấu trúc file `Automated-Testing-Report-PA5.docx` cần nộp

Tạo file Word theo đúng 4 phần sau (đặt trong thư mục `c_Automated_Testing/`):
1. **Thông tin chung:** Công cụ (`Katalon Studio version ...`), Môi trường chạy (URL Web, Backend API, Database, Trình duyệt Chrome/Edge), Người thực hiện (`Nguyễn Trần Minh Trí`), Ngày thực hiện.
2. **Bảng tổng kết:** Tổng số UC (`2`), Tổng số kịch bản (`4`), `Passed (4)`, `Failed (0)`.
3. **Chi tiết từng Test Case (4 bảng cho 4 kịch bản):**
   - **Test Case ID & Name:** (vd: `TC_AUTO_UC02_01 – Đăng nhập Admin hợp lệ`)
   - **Use Case:** `UC02`
   - **Preconditions:** Hệ thống Web đang chạy ở `/#/login`, tài khoản `admin@fithub.vn` tồn tại.
   - **Test Script Steps (liệt kê từng bước + dữ liệu nhập + bước Verify):**
     1. `Open Browser` tới `http://localhost:5173/#/login`
     2. `Set Text` vào ô Email/SĐT: `admin@fithub.vn`
     3. `Set Encrypted Text` / `Set Text` vào ô Mật khẩu
     4. `Click` nút `Đăng nhập`
     5. `Verify Element Present` nhãn `Báo cáo vận hành` / tên `Nguyễn Hữu Quyền`
   - **Expected Result:** Đăng nhập thành công, hiển thị Dashboard.
   - **Actual Result & Status:** `Passed` *(kèm ảnh chụp màn hình Katalon Log Viewer của ca đó)*.
4. **Chụp ảnh màn hình tổng thể:** 1 ảnh chạy trọn `Test Suite` xanh 4/4 ca.

---

## 3. Nhiệm vụ 2: Đồng bộ `FitHub-Group13-TestPlan-PA5.docx`

Mở file `D:\DoAnNMCNPM\PA5\FitHub-Group13-TestPlan-PA5.docx` và rà nhanh 3 điểm sau để khớp với 2 file Excel đã hoàn thiện ở Mục b:
1. Tổng số lượng kiểm thử cập nhật thống nhất thành **19/19 Use Cases**, **98 Test Cases** (`>= 3 ca/UC`), thực hiện qua 3 mốc (`965648d` ngày `08/12`, `5cf1e8f` ngày `10/12`, và retest fix 4 bug trên `7f2ed1a` ngày `10/12`, đạt `98/98 Passed`, `4/4 Closed`).
2. Mô tả môi trường kiểm thử bổ sung đầy đủ: API `tsx` + `tools/qa-clock.mjs`, DB PostgreSQL `fithub_test`, ảnh chụp UI bằng Playwright trên Web Admin/PT (`1280×960`) và Mobile Expo Web (`390×844`), `pushMode=SIMULATED`, `AI_PROVIDER_MODE=FAKE` (trừ ca `503 AI_UNAVAILABLE` kiểm bằng mode `GEMINI`).
3. Thêm mục mô tả **Kiểm thử tự động bằng Katalon Studio** (2 UC, 4 kịch bản) khớp với báo cáo ở Nhiệm vụ 1.

---

## 4. Nhiệm vụ 3: Chuẩn bị Slide 11–14 & Phần thuyết trình (3.0–3.5 phút)

### Nội dung 4 slide Trí cần soạn (bằng tiếng Việt ngắn gọn, gửi cho Liệu trước 22:00 ngày 15/12)
- **Slide 11 — Môi trường & Kế hoạch kiểm thử:** Mục tiêu kiểm thử 19/19 UC (`>= 3` ca/UC); môi trường cô lập `fithub_test` + `qa-clock.mjs` + chụp UI bằng Playwright; quy trình grey-box (API + DB Prisma + UI).
- **Slide 12 — Kết quả kiểm thử thủ công (`Mục b`):** Bảng tóm tắt số liệu: `19` UC, `98` ca kiểm thử, **98 Passed (`100%`)**, `0` Failed, `0` Not Run; kèm 2–3 ảnh UI thực tế rõ nét (Web Báo cáo `UC17` + Mobile AI/Tiến độ `UC14`/`UC19`).
- **Slide 13 — Kiểm thử tự động với Katalon Studio (`Mục c`):** Nêu rõ 2 UC (`UC02`, `UC17` hoặc `UC04`), 4 kịch bản tự động, công cụ Katalon Studio, kết quả `4/4 Passed` + ảnh chụp màn hình Test Suite Log xanh.
- **Slide 14 — Tổng hợp lỗi phát hiện & Kết quả Retest (`4/4 lỗi đã Closed`):** Bảng 4 bug từng phát hiện (`BUG-UC05-002`, `BUG-PA5-UC02-001`, `BUG-PA5-UC16-001`, `BUG-PA5-UC14-001`), nguyên nhân gốc rễ (nhấn mạnh bug timezone `progress.service.ts:239`) và kết quả đã sửa + retest `22/22 Passed` trên build `7f2ed1a`.

### Lưu ý khi thuyết trình & Q&A (~3.0–3.5 phút)
- Nhấn mạnh nhóm có **100% bao phủ (19/19 UC, 98/98 Passed, 0 Not Run)** và có đầy đủ bằng chứng API/DB + ảnh UI thực tế.
- Trình bày rõ chu trình **Test → Phát hiện 4 lỗi → Fix & Retest đóng 4/4 bug** (đặc biệt bug timezone `UC14`), thể hiện quy trình QA khép kín.

---

## 5. Tin nhắn mẫu gửi nhanh cho Trí

> Trí ơi, phần Test Cases + Test Report Mục b (cả 7 UC PA5 mới + 37 ảnh chụp UI 19/19 UC + fix & retest xong 4 bug) mình đã chạy bổ sung và đóng gói xong hết dưới tên Trí rồi (**98/98 Passed, 0 Failed, 0 Not Run, 4/4 bug Closed** trên build `7f2ed1a`).  
> Chặng cuối còn 3 việc Trí nhận giúp nhóm để cân tải với mọi người nhé:  
> 1) **Mục c – Katalon Studio (10 điểm):** Chỉ cần làm **2 UC Web thuần không dính AI key/VNPay**: **UC02 (Đăng nhập)** và **UC17 (Báo cáo vận hành)** (hoặc UC04 Hội viên), mỗi UC **2 kịch bản** (1 luồng đúng + 1 luồng lỗi validation), tổng 4 test case record trên Katalon + xuất file báo cáo Word theo mẫu trong file hướng dẫn `01-Tri-Katalon-va-Slide-Kiem-thu.md`.  
> 2) **Cập nhật TestPlan (`FitHub-Group13-TestPlan-PA5.docx`):** Khớp số liệu 98 ca / 19 UC / 4 bug.  
> 3) **Làm Slide 11–14 (Testing + Katalon)** gửi Liệu ghép trước **15/12** và thuyết trình phần Testing (~3–3.5 phút) hôm **19/12**.  
> **Mốc check:** Tối **12/12** Trí chạy `Passed` thử 1 kịch bản Katalon báo lên nhóm, tối **14/12** chốt xong toàn bộ Katalon + báo cáo nhé. Có vướng gì cứ nhắn ngay!
