# SCRUM-135 — Dữ liệu và kịch bản Web Admin/PT

Phạm vi: fixture **Local** và kịch bản thực hành UC04/05/15, UC08/09, UC11/17. Không phải hướng dẫn nạp seed lên Railway/Supabase. Tiền mặt được dùng cho fixture; seed không chứng minh giao dịch VNPay Sandbox.

## 1. Chuẩn bị mỗi lượt

Sau `npm ci`, dùng các lệnh SCRUM-134 để chuẩn bị và chạy API/Web:

```powershell
cd src
npm run demo:prepare
npm run demo:local
```

Trong terminal khác tại `src`, chọn **runId mới** và giờ diễn tập có offset `+07:00`, trong 07:15–20:45. Ví dụ dưới đây là cấu hình minh họa, không phải bằng chứng đã chạy ngày 13/12:

```powershell
npm run demo:fixtures -- --run-id=hop-1213-a --demo-at=2026-12-13T20:00:00+07:00 --report=../evidence/SCRUM-135/2026-12-13/hop-1213-a/plan.json
npm run demo:fixtures -- --run-id=hop-1213-a --demo-at=2026-12-13T20:00:00+07:00 --apply --report=../evidence/SCRUM-135/2026-12-13/hop-1213-a/apply.json
npm run demo:fixtures -- --run-id=hop-1213-a --demo-at=2026-12-13T20:00:00+07:00 --check --report=../evidence/SCRUM-135/2026-12-13/hop-1213-a/check.json
```

- Mặc định chỉ PLAN, không tạo Prisma connection và không yêu cầu password. `--apply` mới ghi dữ liệu; `--check` chỉ đọc, exit 1 nếu chưa sẵn sàng để chạy toàn bộ kịch bản ngay lúc kiểm tra.
- URL runtime/migration phải cùng database/account/port Local, schema public, fithub hoặc fithub_test. Công cụ kiểm tra tên database và địa chỉ server thực tế trước khi ghi. Production/remote bị chặn.
- `SEED_PASSWORD` trong `backend/.env` bị Git ignore phải dài ít nhất 12 ký tự. Chỉ dùng để tạo tài khoản mới; không reset tài khoản/mật khẩu đã có. Không ghi password vào report.
- Tài khoản mỗi lượt: `demo135.<runId>.admin@example.com`, `demo135.<runId>.trainer@example.com`, `demo135.<runId>.member@example.com`. Đọc `accounts` trong manifest, không dùng lẫn với tài khoản deploy hoặc tài khoản PA5 seed cũ.
- Gói 3 tháng, 200.000 VND, 4 buổi PT: đã thanh toán CASH/CONFIRMED, invoice ISSUED; 1 buổi đang HELD nên còn 3 buổi tự do. Kỳ gói đi từ đầu tháng trước tháng demo, hạn loại trừ đầu tháng sau 3 tháng; snapshot đúng với package.
- Lịch UC09 riêng bắt đầu trước demo 75 phút, kết thúc trước demo 15 phút; ca đã đủ 60 phút. Lịch UC08 riêng bắt đầu sau demo 15 phút, dài 60 phút. Giờ đều theo Việt Nam; không giả vờ vừa đặt rồi tập đủ một giờ trong vài giây.
- Trước `demoAt - 15 phút`, check báo lịch chưa kết thúc là đúng. Sau ca UC08 bắt đầu hoặc dữ liệu đã được hoàn thành/xử lý, check có thể báo không còn sẵn sàng. Chuẩn bị lượt khác bằng runId mới; không đổi demoAt cho cùng runId.
- Mỗi run có Admin/Member/PT, gói, thanh toán/hóa đơn, ca BOOKED/OPEN, 2 thiết bị (READY/BROKEN), 1 phiếu OPEN và check-in lịch sử. Tất cả đều là dữ liệu demo Local, không phải sự kiện kinh doanh thật.
- Mã thiết bị được cấp tuần tự cùng category lock với API, đọc `codes.equipmentReady/equipmentBroken` sau apply. Hóa đơn đúng dạng `INV-YYYYMMDD-NNNN`. Namespace runId nằm trong tên/khu vực/QR thiết bị; không suy ra code từ tên.
- Chạy lại cùng runId giữ nguyên dữ liệu COMPLETED/RESOLVED, payment, password và mã thiết bị. RunId trùng nhưng demoAt khác bị từ chối; tài khoản trùng ngoài bộ fixture làm transaction rollback.
- Report có ID/role/mã nghiệp vụ và trạng thái, không có token, password, signing key hay mã UC09. Tệp report đã có sẽ không bị ghi đè; dùng tên mới khi kiểm tra lại.

## 2. Trước giờ trình bày

1. Kiểm tra `--check`, chỉ tiếp tục kịch bản đầy đủ nếu `readyNow=true`. Đọc `checks` nếu false.
2. Đăng nhập trước 2 browser profile/cửa sổ tách session cho Admin và PT tại `http://127.0.0.1:5173/#/login`. Không giả định hai tab cùng origin giữ được hai tài khoản độc lập.
3. Mobile phải trỏ API Local đang dùng fixture. Điện thoại thật dùng IP LAN của máy và cùng mạng; APK Railway cũ không nhìn thấy dữ liệu Local. Không tự đổi DNS hoặc đánh đồng kết quả API test với APK live.
4. Member chỉ có một phiên: tránh đăng nhập API cùng Member trong lúc Quang dùng Mobile, nếu không phiên cũ bị thu hồi. Dùng lượt/tài khoản test riêng hoặc chạy lần lượt.
5. Mở sẵn các trang: Admin `/#/members`, `/#/history`, `/#/equipments/incidents`, `/#/reports/operations`; PT `/#/pt-bookings` và `/#/trainers/schedule`. Route đã đối chiếu source Web, tên/nút UI cần xác nhận khi diễn tập.
6. Dùng `codes.appointment` để tìm lịch UC09; mã và trạng thái trong report là nguồn chọn bản ghi, không lấy lịch đã COMPLETED từ lần trước.

## 3. Kịch bản khoảng 2,5 phút

| Mốc | Màn hình/thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 0:00–0:30 | Admin mở Member, gói và hóa đơn; giới thiệu luồng đăng ký/thu tiền UC04/05/15 | Gói ACTIVE, thanh toán CONFIRMED, invoice ISSUED; chỉ rõ đây là fixture CASH |
| 0:30–1:15 | PT mở lịch UC09 đã kết thúc, phát QR/mã 5 ký tự ngay tại bước này; Quang dùng đúng Member quét/nhập mã | Lịch COMPLETED, đúng một hoa hồng theo giá cấu hình (mặc định 50.000 VND), không trừ PT thêm lần nữa |
| 1:15–1:55 | Admin mở phiếu OPEN trên thiết bị BROKEN, nhập kết quả xử lý và nghiệm thu về OPERATIONAL | Phiếu RESOLVED, trạng thái thiết bị và lịch sử đồng bộ |
| 1:55–2:30 | Admin mở báo cáo theo `reportPeriod`, giới thiệu doanh thu/check-in và chuyển màn hình cho Mobile/AI | Dữ liệu đối chiếu được; không trình bày INSUFFICIENT_HISTORY như số 0 |

Đoạn này ưu tiên trình bày khép kín. Kiểm tra UC08 đặt ca OPEN và Member báo hỏng thiết bị READY thực hiện trước/sau đoạn 2,5 phút hoặc trong lượt diễn tập riêng.

## 4. Kiểm tra kỹ thuật trước buổi demo

```powershell
npm run test:demo-fixtures
npm run build -w @fithub/api
npm run test:demo-ui
```

Test runner lấy port/account từ env Local rồi chọn **fithub_test**, không chạy trên fithub hoặc remote. Hai lượt HTTP trong test có clock test riêng để kiểm tra ranh giới ổn định, không thay giờ hệ thống/server deploy. Test giữ lịch sử thanh toán nhưng deactive các actor test sau suite để không tích lũy người nhận thông báo.

Đối chiếu kỹ thuật: QR đủ điều kiện, list ca trống/booking, giữ buổi PT, phát mã UC09 sau endTime, xác nhận/replay, hoa hồng một lần, tạo/xử lý phiếu, tổng Payment CONFIRMED trong kỳ so với collectedVnd, check-in lịch sử. Các chỉ số refunded/net/PT utilization/churn/retention thiếu lịch sử vẫn giữ trạng thái INSUFFICIENT_HISTORY.

`test:demo-ui` dùng Edge headless đã cài trên Windows, ba session riêng (Admin/PT/Member), API 3103, Web 5175 và Mobile Web 8083. Các port này phải trống. Runner dùng `fithub_test`, tạo runId mới và vô hiệu hóa đúng các tài khoản test sau lượt chạy. Chỉ cố định thời gian nghiệp vụ trong server test và Date của trang; timer/animation vẫn chạy. Không thay giờ Local/deploy. Ảnh và kết quả nằm trong `src/.local/demo-ui-evidence/<runId>/`; trace tắt để không lưu credential/mã đang hiệu lực. Mobile Web không phải APK hoặc kiểm tra camera điện thoại.

Kết quả ngày 12/12: 21/21 backend, build API và luồng UI ba vai trò đạt. Bộ `hop-1212-a` kiểm tra API với giờ thực đạt 8/8 lúc 10:22 giờ Việt Nam; dữ liệu theo giờ nên cần tạo runId mới cho buổi demo sau. Xem `docs/test/SCRUM-135-ACCEPTANCE-2026-12-12.md` và minh chứng mới tại `evidence/SCRUM-135/2026-12-12/`. Không thay ngày/commit trong báo cáo 11/12.

## 5. Dự phòng và bàn giao

- Camera lỗi: dùng mã UC09 5 ký tự vừa phát; mã có hạn 60 giây. Không lưu mã/QR còn hiệu lực vào report.
- Mã hết hạn: PT phát mã mới rồi Member xác nhận; mã cũ bị thu hồi. Không spam phát mã, hệ thống giới hạn 10 mã/phút/lịch.
- Lịch chưa đủ điều kiện: kiểm tra đúng runId/PT/Member và giờ kết thúc, không sửa điều kiện nghiệp vụ. Lịch tiêu thụ rồi thì dùng runId mới.
- Mạng/deploy: dùng Local đã chuẩn bị; các bản ghi Local không xuất hiện trên deploy. Phát hành SCRUM-134 và nạp dữ liệu staging theo quy trình riêng trước khi nghiệm thu live.
- VNPay: chỉ thử Sandbox khi có merchant test và chế độ được xác nhận. CASH fixture/endpoint mô phỏng không là minh chứng Sandbox.
- Bàn giao runId, demoAt, manifest/check mới nhất, tài khoản theo role, reportPeriod, báo cáo kiểm chứng và screenshot đã che credential. Mật khẩu gửi riêng.
- Nếu thực hiện buổi Hợp ↔ Quang theo phân công PA5 tổng thể, ghi biên bản/thời lượng riêng; API tests không thay thế buổi diễn tập hai người. Đây không phải điều kiện nghiệm thu SCRUM-135 được ghi trên Jira. Slide/video thuộc SCRUM-136/137.
