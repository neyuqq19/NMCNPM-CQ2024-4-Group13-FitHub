# Sửa lỗi tranh chấp request và ổn định test Demo — 14/12/2026

Nhánh `fix/hop-demo-concurrency`, tạo từ origin/main `33a498fabceb597c2cb263f5f719d8c3f7cf07b4`. Kết quả kiểm tra working tree chưa commit: `testedCommit=null`; SHA-256 các tệp tại thời điểm chốt trong manifest mới. Trường commit/baseCommit trong các log là commit nền, không phải tuyên bố đã kiểm thử nguyên trạng commit đó sau sửa.

## Vấn đề và bản sửa

Trước sửa, toàn bộ backend đạt 215/223, 8 ca FAIL. Chạy lại riêng tái hiện 7 ca Prisma P2028 `Unable to start a transaction in the given time`; ca gửi trùng yêu cầu mua gói chỉ lỗi gián đoạn. Exception chưa được xử lý khiến client nhận 500 INTERNAL_ERROR ở đăng ký/đăng nhập, tạo hội viên, cấp/quét QR và tạo đơn gói khi có request đồng thời.

Mở rộng `transactionWithStartRetry` và áp dụng cho đúng các transaction liên quan:

- Tối đa **5 lần lấy transaction**, gồm lần đầu và 4 lần thử lại; backoff 50/100/150/200 ms.
- Chỉ retry P2028 có thông báo không mở được transaction, khi callback nghiệp vụ **chưa chạy**. Giữ nguyên timeout, maxWait và isolationLevel của caller, kể cả timeout 15 giây ở đăng ký/gói/check-in.
- Không retry callback đã chạy, execution timeout, lỗi commit, lỗi kết nối khác hoặc conflict nghiệp vụ. Không thay khóa, phân quyền, điều kiện gói, cooldown, requestId hay audit.
- Nếu vẫn không mở được transaction sau số lần giới hạn: trả **503 TRANSACTION_BUSY** với thông báo an toàn, không lộ Prisma và không ghi dữ liệu cho yêu cầu đó. Đây là cơ chế xử lý contention quan sát được, chưa kết luận nguyên nhân sâu hơn của pool/driver và không hứa mọi mức tải đều trả thành công.

Đã cập nhật các luồng đăng ký tài khoản, đăng nhập đúng/sai mật khẩu, tạo hội viên, cấp/quét QR và đăng ký gói. Luồng reject/resolve sự cố đang dùng cùng helper nhận chính sách giới hạn mới; hợp đồng API đã cập nhật.

## Test UI

- PT: thay việc seed/tái dùng `LH-PA5-DEMO` đã NO_SHOW bằng fixture riêng có tài khoản, gói đã trả tiền, ca 60 phút đã kết thúc và lịch CONFIRMED/HELD. Tạo gói/thanh toán/lịch nguyên tử để đáp ứng constraint tại commit. Không reset bản ghi hoặc tài khoản chung; vô hiệu hóa đúng hai actor test sau lượt chạy.
- Mobile sự cố: dùng nút hiện tại `Thêm ảnh`, kiểm tra ảnh `Ảnh đính kèm 1` và nút xem lại đã enabled trước khi gửi. Test vẫn kiểm tra mất phản hồi, replay cùng requestId, ảnh đã lưu và bổ sung phiếu cũ.
- Web runner: timeout test 60 giây cho lần tải Vite lạnh trên Windows; không đổi timeout nghiệp vụ của ứng dụng.
- Thêm quy tắc giữ nguyên byte cho thư mục minh chứng QA/fix, tránh đổi SHA do chuẩn hóa xuống dòng khi checkout Windows.

Trong quá trình hoàn thiện fixture, các lượt `web-ui` và `web-qr` còn FAIL do setup dữ liệu; đã giữ nguyên log. Kết quả UI chốt là **web-final**, không đổi các log FAIL đó thành PASS. Fixture mới đã qua typecheck riêng trước lượt chốt.

## Kết quả sau sửa

| Kiểm tra | Kết quả | Minh chứng tại evidence/DEMO-FIX/2026-12-14 |
| --- | --- | --- |
| 8 ca lỗi cũ chạy riêng | **8/8 PASS** | concurrency-recheck.log/json |
| Unit bảo vệ retry | **6/6 PASS** | transaction-tests.log |
| Toàn bộ backend | **224/224 PASS** | backend.log/json |
| Web Admin/PT | **13/13 PASS** | web-final.log/json |
| Mobile client trên Web | **23/23 PASS** | mobile-ui.log/json |
| Build API | **PASS** | api-build.log |
| Typecheck fixture PT | **PASS** | fixture-typecheck.log |

6 unit test và 8 ca chạy riêng là các tập con/kiểm tra bổ sung của suite backend, không cộng dồn thành ca độc lập. Suite backend tăng một ca so với trước sửa để bảo vệ việc giữ transaction options và callback chỉ chạy một lần sau nhiều lỗi mở transaction.

Đã xác nhận đăng ký trùng trả 201/409; đăng nhập đồng thời bảo toàn quy tắc một phiên Member; 5 lần sai mật khẩu vẫn khóa đúng; QR giữ kỳ mã/cooldown/replay; tạo đơn và xác nhận tiền đồng thời không nhân đôi quyền lợi/audit. Web kiểm tra phát/hết hạn/phát lại QR, hủy PT, mua/hủy đơn, mất phản hồi và báo cáo. Mobile kiểm tra các trạng thái gói, mua/gia hạn, QR, hoàn thành PT, sự cố có ảnh và các nhánh AI mô phỏng.

## Phạm vi nghiệm thu

Các test chạy trên database Local riêng `fithub_test`, Edge headless và tài khoản kiểm thử. Không thay tài khoản đang demo trên Mobile hoặc dữ liệu deploy. AI dùng FAKE/mocked provider, thanh toán dùng mô phỏng/Local; không coi kết quả này là kiểm tra camera/native APK, Gemini live hoặc VNPay Sandbox thật.

Báo cáo trước sửa `docs/test/DEMO-REHEARSAL-2026-12-14.md` và `evidence/DEMO-QA/2026-12-14/` giữ nguyên. Minh chứng SCRUM-135 ngày 11–12/12 không đổi ngày/commit. Chưa commit/push/deploy bản sửa; hệ thống deploy chỉ nhận sửa sau khi phát hành bản tương ứng.
