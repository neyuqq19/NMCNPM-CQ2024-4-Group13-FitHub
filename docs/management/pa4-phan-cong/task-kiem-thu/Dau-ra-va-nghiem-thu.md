# Quy định đầu ra và nghiệm thu kiểm thử FitHub PA4

## Build và môi trường

Chạy cả 24 ca trên commit `6305e3593cd9e2cf7fb6de8c13e267feefb9b846` của origin/main. Đây là build mới theo yêu cầu của nhóm. Test Plan v1.6 chốt build này cho đợt nghiệm thu. Lưu riêng kết quả cũ.

**Bắt đầu tại đây.** Liệu mở [UC03](UC03.md), Quang mở [UC05](UC05.md), Hợp mở [UC08](UC08.md). Dùng các bước dưới đây nếu chạy trên máy riêng. Khi hoàn tất, gửi cho Quyền bảng kết quả của UC mình phụ trách cùng thư mục minh chứng. Trí tổng hợp báo cáo chung.

### 1.1 Chuẩn bị bản kiểm thử

Mở PowerShell. Các lệnh dưới đây tạo một thư mục riêng, nên bạn có thể giữ môi trường phát triển hiện tại. Nếu thư mục đích đã có, kiểm tra commit trong đó trước khi dùng lại. Chạy `node --version`, yêu cầu Node.js từ 22.13.

```powershell
git clone https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub.git FitHub-PA4-QA
Set-Location FitHub-PA4-QA
git switch --detach 6305e3593cd9e2cf7fb6de8c13e267feefb9b846
Set-Location src
git rev-parse --short HEAD
npm.cmd ci
npm.cmd run build -w @fithub/contracts
```

### 1.2 Khởi động PostgreSQL và tạo dữ liệu

Ở cửa sổ **DB**, vào thư mục `src` của bản QA và chạy `npm.cmd run db:local`. Giữ cửa sổ này mở. Chờ thông báo PostgreSQL sẵn sàng ở cổng `55432`. Nếu cổng đã có dịch vụ, kiểm tra đó có phải PostgreSQL QA của bạn trước khi tiếp tục.

Ở cửa sổ **Chuẩn bị**, vào cùng thư mục `src` và chạy các lệnh sau. Giữ giá trị mật khẩu seed trong môi trường thử. Khi seed lại, mật khẩu của tài khoản đã tồn tại có thể vẫn là mật khẩu cũ.

```powershell
# Chạy trong FitHub-PA4-QA/src của bản vừa clone.
$qaDb = 'postgresql://fithub:fithub_local_only@127.0.0.1:55432/fithub_test?schema=public'
$qaEnv = 'backend/.env'
$qaConfig = (Get-Content 'backend/.env.example' -Raw) -replace '(?m)^DATABASE_URL=.*$', "DATABASE_URL=$qaDb" -replace '(?m)^DIRECT_URL=.*$', "DIRECT_URL=$qaDb" -replace 'replace-with-a-random-secret-at-least-32-characters', ([guid]::NewGuid().ToString('N'))
Set-Content -LiteralPath $qaEnv -Value $qaConfig -Encoding utf8
npm.cmd run db:generate
npm.cmd run db:migrate
$env:SEED_PASSWORD = 'FitHubDemo!2026'
npm.cmd run db:seed
$env:UC05_START_DATE = Get-Date -Format 'yyyy-MM-dd'
Push-Location backend
node --import tsx prisma/seed-uc05.ts
Pop-Location
```

Các lệnh trên dành cho worktree QA. Kiểm tra cả `DATABASE_URL` và `DIRECT_URL` đều trỏ về loopback và có tên DB `fithub_test` trước khi seed. Dừng và đọc lỗi nếu migration hay seed thất bại. Dùng cửa sổ backend riêng nếu muốn mở Prisma Studio bằng `npm.cmd run db:studio` từ thư mục `src`. Chỉ dùng Studio để đối chiếu bản ghi trong lúc chạy, trừ khi đang chuẩn bị fixture đã ghi rõ.

### 1.3 Mở API, Web Admin và Mobile

Mở ba cửa sổ PowerShell ở thư mục `FitHub-PA4-QA/src`:

| Cửa sổ | Lệnh | Kiểm tra |
|---|---|---|
| API | `npm.cmd run dev:api` | Mở `http://127.0.0.1:3000/api/health` và kiểm tra HTTP 200. |
| Web | `npm.cmd run dev:web` | Mở `http://127.0.0.1:5173`. Nếu Vite đổi cổng, cập nhật danh sách origin của API hoặc giải phóng đúng cổng QA. |
| Mobile | `$env:EXPO_PUBLIC_API_URL='http://127.0.0.1:3000'` rồi `npm.cmd run start -w @fithub/mobile -- --web` | Mở URL Expo hiện trong terminal. Có thể dùng Edge DevTools với khung 390 × 844. |

Web Admin dùng `admin@fithub.vn`, Web PT dùng `trainer@fithub.vn`, mobile có thể dùng `minhanh@example.com` sau khi kiểm tra hồ sơ và gói. Dùng mật khẩu seed lúc tạo tài khoản. Mở Web PT trong hồ sơ trình duyệt khác để giữ phiên riêng. Nếu dùng điện thoại thật, API URL phải là IP LAN của máy chạy API, điện thoại và máy cùng mạng. Cấu hình API phải cho phép kết nối từ LAN. Nếu chỉ dùng Expo Web cùng máy, dùng loopback và camera mô phỏng cho bước quét có yêu cầu kiểm soát thời gian.

## Sản phẩm cần bàn giao

Lưu kết quả của đợt này trong `PA4-Nghiem-thu/ket-qua/6305e35/`. Nếu đã có bảng mẫu của nhóm, dùng bảng đó. Nếu chỉ nhận gói Markdown, tạo bảng cho UC của mình theo các cột liệt kê bên dưới và lấy mã ca, bước, kỳ vọng từ file UC tương ứng.

| File đầu ra | Người lập | Nội dung cần có |
|---|---|---|
| `UC03-Test-cases.xlsx` | Liệu | Kết quả 7 ca theo [task UC03](UC03.md), từ 001 đến 007. |
| `UC05-Test-cases.xlsx` | Quang | Kết quả 8 ca theo [task UC05](UC05.md), từ 001 đến 008. |
| `UC08-Test-cases.xlsx` | Hợp | Kết quả 9 ca theo [task UC08](UC08.md), từ 001 đến 009. |
| `FitHub-Test-Report.xlsx` | Nhóm tổng hợp | Tổng số 24 ca theo trạng thái, kết luận nghiệm thu và danh sách lỗi trong sheet Bug report. Nếu chưa ghi nhận lỗi, ghi rõ trong báo cáo. |

Kèm thư mục minh chứng `PA4-Nghiem-thu/evidence/6305e35/`. Ví dụ, ca UC03-001 có thể bàn giao `UC03/TC-UC03-001/mobile.png`, `web-admin.png` và `db-before-after.json` trong cùng thư mục ca. Chọn ảnh, log hoặc trích xuất phù hợp với điều cần chứng minh. Trong Excel, liên kết đến đúng file minh chứng của ca đó.

Khi đóng gói hồ sơ PA4, đính kèm kế hoạch đã có `FitHub-Group13-TestPlan-v1.6.docx` và ghi build thực thi trong báo cáo.

- Mỗi dòng có mã ca, build, người thực thi, ngày giờ, dữ liệu đầu vào, các bước, kỳ vọng, kết quả thực tế, trạng thái, đường dẫn bằng chứng và mã lỗi nếu có. Ghi công cụ khi chạy tự động.
- Lưu ảnh, log hoặc trích xuất DB theo `evidence/6305e35/UCxx/TC-UCxx-NNN/`. Minh chứng cần thể hiện đúng đối tượng và thay đổi trước/sau. Che thông tin đăng nhập, token và QR còn hiệu lực.
- Một báo cáo tổng hợp cho 24 ca và danh sách lỗi. Đặt mã lỗi theo BUG-UCxx-NNN. Ghi mức độ, bước tái hiện, kỳ vọng, thực tế và minh chứng. Lưu riêng lần chạy lại và build sửa lỗi.

## Quyết định kết quả

**Pass** khi mọi kỳ vọng đúng. **Fail** khi có sai lệch. Not Run chỉ dùng để theo dõi ca chưa bắt đầu. Báo cáo cuối phải có đủ 24 ca đã bắt đầu, Not Run = 0 và Pass + Fail + Blocked = 24. Chỉ ghi Blocked nếu đã thử thực thi và có bước dừng, lý do, minh chứng. Nếu còn ca chưa chạy, phát hành báo cáo tiến độ và ghi phần thiếu.

Đề nghị nghiệm thu khi TC-UC03-001, TC-UC03-004, TC-UC05-001, TC-UC05-002 và TC-UC08-001 đều Pass trên build mục tiêu và mọi lỗi High đã đóng sau retest. Ghi ảnh hưởng và quyết định xử lý đối với mỗi ca Fail hoặc Blocked.

Máy QA ngày 22/11/2026: Windows build 26300, Node.js 22.23.1, Edge 158.0.4370.33, Playwright 1.65.0, PostgreSQL local 18.6 (phiên bản chương trình postgres). Trước khi chạy, xác nhận phiên bản máy chủ DB qua SHOW server_version và ghi chế độ Expo Web hoặc native cùng thiết bị, camera thực dùng cho từng ca.

Smoke test: API health trả HTTP 200; đăng nhập Web Admin, Web PT và Mobile hội viên, mở chức năng đúng vai trò và tải dữ liệu. Lưu thời gian, build, cấu hình và minh chứng tại evidence/6305e35/smoke/.

## Lịch nội bộ đến 23/11/2026

- 22/11 · 13:00–15:00 — Quyền kiểm tra Moodle và smoke. Liệu chuẩn bị A–E; Quang chuẩn bị M1–M6, gói 23/24 ngày và kỳ bảo lưu 10 ngày; Hợp dựng lịch CONFIRMED riêng cho 004–009.
- 22/11 · 15:00–17:00 — Liệu độc quyền đồng hồ API: UC03-001 → 005 → 004, sau đó 002,003,006,007. Quang và Hợp rà bảng ca ngoại tuyến.
- 22/11 · 17:00–19:00 — Khôi phục giờ chuẩn. Quang chạy UC05-001–005; Hợp chạy UC08-001–003 với hội viên và ca PT riêng.
- 23/11 · 08:00–10:00 — Quang độc quyền đồng hồ: UC05-006,007,008. Hoàn nguyên đồng hồ trước khi bàn giao.
- 23/11 · 10:00–13:00 — Hợp độc quyền đồng hồ: UC08-004–009, gồm đúng 12 và 6 giờ. Khôi phục giờ chuẩn sau lượt.
- 23/11 · 13:00–17:00 — Quang phân loại lỗi; retest theo lượt Liệu 13–14h, Quang 14–15h, Hợp 15–16h. Trí tổng hợp 16–17h; Quyền rà soát và trình duyệt. Nếu còn Not Run, báo tiến độ.

## Dữ liệu phân công

| UC | Hội viên và gói | Thời điểm / điều kiện |
|---|---|---|
| UC03 | Dự kiến tạo QA03-A/B/D/E có gói GYM03 ACTIVE; QA03-C chưa có gói. Ghi mã DB thực tế trước chạy. | A dùng chung mốc T0 cho 001/005/004; B sau expiresAt, D dùng đầu vào kiểm thử sai chữ ký, E thu hồi phiên trước quét. |
| UC05 | M1 HV001009 chưa có gói; M2 HV900502 GYM01; M3 HV900503 GYM12; M4 HV900504 GYM03; M5/M6 HV900505/506 GYM12. | M1 cho 001–002; M2 cho 003; M3 cho 004/007; M4 cho 005; M5 đã dùng 24 ngày, M6 đã dùng 23 ngày. |
| UC08 | Tạo riêng hội viên có gói PT, một người còn 0 buổi và hai người khác nhau cho ca tranh chấp. Ghi mã hội viên, gói, PT và slot thực tế. | Mỗi ca hủy dùng lịch riêng; lần lượt đặt giờ API trước giờ ca 26h, 1,5h, 4h, 8h, 12h, 6h cho 004–009. |
