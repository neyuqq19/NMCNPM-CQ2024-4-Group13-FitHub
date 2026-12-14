# Kiểm tra nhiều trường hợp Demo — 14/12/2026

Nhánh main, commit `33a498fabceb597c2cb263f5f719d8c3f7cf07b4`. Kiểm tra trên PostgreSQL Local `fithub_test`, tài khoản/fixtures kiểm thử; không thay đổi tài khoản Member đang dùng trên Mobile hoặc dữ liệu deploy. Không sửa code ứng dụng trong lượt này.

## Kết quả backend

- Build contracts và API: PASS, bao gồm seed-demo-pa5 mới trên main.
- Toàn bộ suite: **223 ca, 215 PASS, 8 FAIL**.
- Chạy lại riêng 8 ca FAIL: **7 FAIL tái hiện, 1 PASS**. Lượt đầu thêm chẩn đoán không khởi chạy được test do đường dẫn preload Windows; đây là lỗi harness, không cộng vào số lỗi ứng dụng. Lượt recheckv2 đã chạy đủ 8 ca.
- 7 ca tái hiện có exception Prisma **P2028**, metadata `Unable to start a transaction in the given time`; exception filter hiện chuyển lỗi không được xử lý sang HTTP **500 INTERNAL_ERROR**. Chưa xác định nguyên nhân sâu hơn của pool/driver, không kết luận có mất hoặc trùng dữ liệu từ các assertion chưa chạy tới.

## Các lỗi đã thấy

| # | Cách tái hiện bằng ca kiểm thử | Mong đợi | Thực tế |
| --- | --- | --- | --- |
| 1 | UC01-03: gửi đồng thời hai đăng ký cùng số điện thoại | Một 201, một 409 | [201, 500]; P2028 khi chạy lại |
| 2 | UC02: đăng nhập cùng tài khoản đồng thời từ hai thiết bị | Hai request trả 200, chỉ một phiên còn hợp lệ | Có request không trả 200; P2028 khi chạy lại |
| 3 | UC02: gửi đồng thời 5 lần sai mật khẩu | Các phản hồi 401/403 và quy tắc khóa được kiểm tra tiếp | Có request lỗi P2028/500; test dừng trước bước xác nhận trạng thái khóa, chưa chứng minh bypass khóa |
| 4 | UC03-02: hai scanner cùng quét một QR | Một lượt nhận, một CHECKIN_COOLDOWN | Không nhận đủ phản hồi cooldown; một request P2028/500 |
| 5 | UC03-10: gửi đồng thời cùng requestId quét QR | Hai phản hồi replay nhất quán | Một CHECKIN_ACCEPTED, một 500; P2028 khi chạy lại |
| 6 | UC03-12: cấp QR đồng thời cho cùng hội viên | Hai 200 dùng cùng kỳ mã | Có 500; P2028 khi chạy lại |
| 7 | UC04-03: Admin tạo hội viên trùng đồng thời | Một 201, một 409 | [201, 500]; P2028 khi chạy lại |
| 8 | DB sales 02: hai yêu cầu tạo đơn đăng ký gói cùng payload/requestId | Cùng kết quả 201; test tiếp tục xác nhận thanh toán | Lượt toàn suite nhận 500 ngay ở bước tạo đơn; chạy lại toàn ca PASS, gồm bước xác nhận thanh toán. Ghi nhận gián đoạn, chưa có chẩn đoán exception của lần FAIL này |

Mức ưu tiên đề xuất: cao cho xác thực/QR/replay vì request đúng có thể nhận lỗi máy chủ khi thao tác đồng thời; ca tạo đơn cần kiểm tra thêm do không tái hiện ở lượt riêng. Không mô tả ca #8 là lỗi xác nhận tiền đã được chứng minh: test lỗi trước khi tới bước đó.

Các vị trí liên quan: registration.service.ts, auth.service.ts, check-ins.service.ts, members.service.ts và sales.service.ts trong `src/backend/src/modules/`; các luồng dùng interactive transaction. Chẩn đoán chỉ bọc exception filter trong tiến trình test, không đổi source/response của ứng dụng. Helper retry trước callback hiện có cho reject/resolve sự cố; không tự mở rộng helper trong lượt báo cáo này.

## Các trường hợp backend đã PASS

- Không có gói, chờ thanh toán, gói tương lai/hết hạn/bảo lưu hoặc không có quyền gym đều bị chặn cấp QR đúng quy tắc.
- QR hợp lệ, QR giả/hết hạn, phát lại mã, các mốc giờ off-peak và cooldown tuần tự.
- Mua gói, hủy đơn, sai số tiền, thanh toán VNPay mô phỏng thất bại rồi thử lại; gia hạn sang kỳ kế tiếp và snapshot giá/quyền lợi.
- Đặt lịch giữ buổi PT; hết buổi bị chặn; hai hội viên tranh ca; lịch chồng nhau; hủy đúng các mốc hoàn/đền bù; phân quyền NO_SHOW.
- Hoàn thành PT đúng hội viên/PT, mã hết hạn, replay, hoa hồng đúng một lần; hai lượt fixture mới chạy đầy đủ qua API.
- Sự cố/ảnh đính kèm/quyền sở hữu, nghiệm thu và audit; tranh chấp reject/resolve đã có xử lý; báo cáo theo ngày Việt Nam và phân biệt 0 với thiếu dữ liệu.
- Thư viện, tiến độ, bản nháp AI/áp dụng kế hoạch, xử lý safety/ownership/idempotency và kiểm tra chuẩn hóa reps qua provider giả lập trong test. Không coi đó là gọi Gemini live.

## Kiểm tra giao diện

Web lượt đầu: **11/13 PASS**, gồm luồng mua gói thực qua Local API, mất phản hồi/tải lại, hủy đơn, các mốc hủy PT và báo cáo.

Hai ca UI chưa đạt trong lượt đầu cần phân loại riêng với 8 lỗi API:

- incident-actions: timeout 30 giây tại `page.goto`, chờ load; chưa thực hiện thao tác nghiệp vụ. Chạy lại cùng ca với timeout 60 giây đã PASS (thao tác 8,3 giây), không có thay đổi code ứng dụng. Ghi nhận timeout tải trang ở lượt đầu, chưa chứng minh lỗi chức năng.
- pa5-trainer-qr: fixture cố định `LH-PA5-DEMO` hiện NO_SHOW (Vắng mặt), ptSessionState đã trừ. Seed PA5 giữ trạng thái đã xử lý nên không khôi phục ca CONFIRMED. UI không có nút phát mã là đúng cho dữ liệu này; test dùng lại fixture không đủ điều kiện. Kiểm tra lại luồng bằng fixture runId mới, không reset bản ghi cũ.

Mobile lượt đầu: **22/23 PASS**. Đã kiểm tra 7 trạng thái gói (ACTIVE, PENDING_PAYMENT, SCHEDULED, FROZEN, CANCELLED, EXPIRED, NONE), mua gói/thanh toán mô phỏng thất bại rồi thử lại, kích hoạt/hóa đơn, mất phản hồi tạo đơn, hủy đơn, gia hạn, QR/no-package/cooldown, PT/biên nhận, bản nháp AI/áp dụng/stale version và safety.

Ca Mobile còn lại là test báo sự cố có ảnh dùng hai nhãn cũ: nút `Chọn ảnh từ thư viện` và chữ `Đã tải ảnh 1`. UI hiện dùng `Thêm ảnh` và ảnh có nhãn `Ảnh đính kèm 1`. Tạo bản test tạm trong thư mục ignored, chỉ cập nhật hai selector này, không sửa source/test chính. Kết quả kiểm tra lại **1/1 PASS**: chọn/tải ảnh, gửi phiếu, giả lập mất phản hồi, thử lại cùng requestId, xem ảnh, bổ sung và lịch sử chỉ có một phiếu. Vì vậy không ghi lần timeout do nhãn cũ thành lỗi upload đã được chứng minh. Script test chính vẫn cần cập nhật selector trong một thay đổi riêng.

Luồng ba session Web Admin/PT ↔ Mobile Web trên fixture mới **1/1 PASS**, runId `ui135-408ed7cb-8bc`: appointment COMPLETED, incident RESOLVED, equipment OPERATIONAL, đúng một hoa hồng 50.000 VND. Ảnh và result.json trong thư mục cùng tên ở evidence. Test dùng clock nghiệp vụ 14/12 lúc 12:00 +07:00 và tài khoản mới; đây không phải ca trên tài khoản Mobile hiện tại hoặc giờ thực của deploy. Không reset lịch cũ để làm test PASS.

Các kết quả chạy lại bổ sung cho lượt đầu; không thay log FAIL gốc thành PASS và không cộng chúng thành các ca độc lập khi báo tổng suite.

## Phạm vi và hướng demo

Luồng tuần tự đã kiểm tra khác với những request tranh chấp nêu trên. Khi tự demo, chờ phản hồi mỗi thao tác, không thao tác quét/đăng nhập/tạo đơn đồng thời từ nhiều phiên. Nếu gặp lỗi sau bước thanh toán, kiểm tra lịch sử và trạng thái giao dịch trước khi tạo đơn khác. Đây là cách giảm rủi ro khi thao tác, không thay thế việc sửa lỗi.

Tài khoản Mobile hiện tại chưa có gói: demo mua gói trước, tải lại trạng thái gói, rồi kiểm tra QR và đặt lịch. Hoàn thành PT cần một ca riêng đã kết thúc, còn CONFIRMED/HELD, đúng tài khoản; ca vừa đặt không thể hoàn thành ngay. Không dùng lịch mẫu đã NO_SHOW/COMPLETED.

Kiểm thử UI chạy trên Edge headless, Mobile client trên Web, không phải kiểm tra camera/ứng dụng native trên điện thoại. AI test dùng FAKE/mocked provider, thanh toán dùng mô phỏng/Local; chưa nghiệm thu Gemini live hoặc VNPay Sandbox thật trong lượt này. Các giới hạn này không biến thành yêu cầu của SCRUM-135/136.

Log và kết quả máy đọc: `evidence/DEMO-QA/2026-12-14/`. Tài liệu và minh chứng ngày 11–12/12 không sửa. Không commit/push hoặc cập nhật Jira trong lượt kiểm tra này.
