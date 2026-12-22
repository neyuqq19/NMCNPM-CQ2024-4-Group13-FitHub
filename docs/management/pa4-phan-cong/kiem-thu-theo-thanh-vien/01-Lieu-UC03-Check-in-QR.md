# Hướng dẫn cho Liệu — Kiểm thử chéo UC03: Check-in QR

**Người kiểm thử:** Võ Nhật Liệu. **Người hỗ trợ nghiệp vụ/kỹ thuật:** Quyền. **Người tổng hợp:** Trí.

## Mục tiêu

Kiểm tra luồng hội viên mở QR trên mobile → Admin quét tại quầy → backend lưu lượt → hai màn hình nhận cùng kết quả. Kiểm tra cả trường hợp từ chối, không chỉ quét thành công.

## Chuẩn bị riêng cho UC03

1. Nhận commit/build và môi trường test từ Quyền/Trí; ghi phiên bản trình duyệt, hệ điều hành, mẫu điện thoại, cách chạy mobile và loại camera.
2. Chuẩn bị tài khoản Admin, camera quầy hợp lệ; hội viên test đã xác minh có gói đã thanh toán, đang trong thời hạn, có quyền gym và đúng giờ được phép tập.
3. Chuẩn bị hội viên test không có gói hợp lệ. Ghi trước số lượt check-in và lần check-in gần nhất của mỗi tài khoản.
4. Chạy ca thành công đầu tiên trong khung giờ cho phép; tránh thực hiện lại trong 10 phút bằng cùng hội viên nếu mục tiêu không phải thử thời gian chờ.
5. QR 20 giây không đồng nghĩa lúc mở luôn còn đủ 20 giây: thời hạn bám chu kỳ server. Không đăng ảnh công khai chứa mã đang hiệu lực.

## Bảy ca chính cần viết và thực thi

| Mã ca | Tiền điều kiện và thao tác | Kết quả mong đợi | Minh chứng chính |
|---|---|---|---|
| TC-UC03-001 | Hội viên đủ điều kiện, ngoài thời gian chờ; mở QR mới và quét bằng camera Admin | Backend chấp nhận; đúng hội viên/gói; thêm đúng 1 lượt; mobile chỉ báo thành công sau khi lưu; hai bên khớp thời gian | Mobile trước/sau, Web kết quả quét, đối chiếu lượt lưu |
| TC-UC03-002 | Lấy QR của hội viên đủ điều kiện, giữ nguyên mã cũ đến sau hạn server rồi quét mã đó | Từ chối QR hết hạn; không thêm lượt, không hiện thành công trên mobile | Hạn mã, thời điểm quét, thông báo và số lượt trước/sau |
| TC-UC03-003 | Hội viên test không có gói đủ điều kiện vào gym; mở màn QR | Không cấp QR vào tập; giải thích đúng lý do; không tạo check-in. Nếu kiểm tra quét với QR đã cấp trước khi gói mất hiệu lực, dùng fixture/API riêng và backend vẫn phải kiểm tra lại | Trạng thái gói và màn thông báo; số lượt không tăng |
| TC-UC03-004 | Vừa hoàn thành 001; thử cấp hoặc quét tiếp trong 10 phút | Bị từ chối do thời gian chờ, hiển thị thời điểm được thử lại; không thêm lượt, không kéo dài mốc chờ | Lần thành công đầu, kết quả thử lại, số lượt và retryAt |
| TC-UC03-005 | Gửi lại yêu cầu quét đã xử lý với **cùng requestId**, cùng camera/QR; dùng API/automation nếu UI không hỗ trợ | Trả lại đúng kết quả đã lưu, không thêm lượt, không đổi thời điểm check-in hoặc mốc chờ | Hai phản hồi, cùng requestId đã che dữ liệu nhạy cảm, số lượt lưu |
| TC-UC03-006 | Dùng dữ liệu QR giả/sai chữ ký qua camera hoặc công cụ API test; không dùng token đăng nhập làm QR | Backend từ chối mã không hợp lệ, không tạo lượt hoặc báo thành công trên mobile | Phản hồi từ chối và số lượt trước/sau; chỉ dùng mã giả làm minh chứng |
| TC-UC03-007 | Hội viên đủ điều kiện lấy QR; thu hồi phiên đó rồi quét mã vẫn còn trong hạn 20 giây, dùng fixture/API kiểm soát để tránh nhầm với hết hạn QR | Backend từ chối do phiên đã hết hiệu lực; không lưu lượt check-in, không chấp nhận chỉ vì gói vẫn hợp lệ | Xác nhận thu hồi phiên, mốc quét trước hạn QR, phản hồi và số lượt trước/sau |

**Lưu ý:** TC-UC03-005 khác với quét lại bằng một requestId mới. Nhờ Quyền hỗ trợ công cụ gửi lại; không thay thế bằng bấm “Quét tiếp” rồi kết luận đã test idempotency.

## Ca mở rộng nếu có thời gian

Hai camera quét đồng thời; tài khoản bị ngừng sử dụng; camera bị vô hiệu hóa; gói hết hạn/bảo lưu; biên giờ hoạt động; app ra nền rồi quay lại. Các ca cần thay trạng thái/giờ thực hiện trong môi trường test riêng hoặc automation.

## Tiêu chí hoàn thành phần của Liệu

Bảy ca chính có kết quả thực tế và minh chứng; ca bị chặn ghi rõ lý do. Nếu camera thật chưa thử thì ghi rõ chỉ kiểm tra bằng dữ liệu/camera mô phỏng. Gửi lỗi cho Quyền và Trí, retest khi nhận bản sửa.

## Quy ước chung của đợt kiểm thử

- Phạm vi nhóm đã chọn: **UC03, UC05, UC08**. Đề PA4 yêu cầu chọn ba UC, ít nhất 5 ca/UC, thực thi các ca đã thiết kế ít nhất một lần và báo cáo kết quả/lỗi nếu có.
- Phạm vi nhóm đã chốt: **7 ca chính/UC = 21 ca**; ca bổ sung chỉ đưa vào số liệu khi đã thiết kế và thực thi rõ ràng. Không bắt buộc tạo ra lỗi hoặc đạt một tỷ lệ Fail.
- Quyền chốt phiên bản; Trí ghi commit/build, môi trường và lịch kiểm thử. Tất cả dùng cùng bản. Nếu có code chưa commit thì chưa coi HEAD là định danh đầy đủ của bản được test: cần chốt commit hoặc ghi rõ bản dựng và phần thay đổi.
- Chạy trên **DB test riêng** do nhóm thống nhất. Kiểm tra backend thực sự kết nối DB đó trước khi thử thanh toán, cấp gói, bảo lưu hoặc hủy lịch. Không dùng hồ sơ thật, không reset DB chung, không sửa đồng hồ máy chủ chung để thử mốc thời gian.
- Nếu dùng `npm run db:test`, script dùng local `fithub_test`; kết quả này không chứng minh giao diện hoặc camera thật đã được kiểm tra. Không chạy seed trên Supabase chung để chuẩn bị bài test.
- Đối chiếu quy tắc với bản UCSpec/SAD nhóm chốt trước khi điền Expected Result. Code hiện tại là đối tượng được kiểm tra, không tự dùng kết quả code làm định nghĩa đúng. Nếu đặc tả và code khác nhau thì ghi lại để Quyền xác nhận.
- Không ghi mật khẩu, token đăng nhập, khóa dịch vụ, OTP hay toàn bộ QR đang hiệu lực vào báo cáo/log công khai. Có thể che thông tin nhạy cảm trên minh chứng.

## Cách ghi một ca trong mẫu Excel

Dùng `test-cases template-v1.1.xlsx`, sheet **Test cases**:

| Cột | Cách điền |
|---|---|
| Function/Feature ID | Mã UC đúng trong tài liệu |
| Case ID | Mã duy nhất toàn nhóm, ví dụ TC-UC03-001 |
| Test case name | Nêu rõ tình huống được kiểm tra |
| Test step | Tiền điều kiện và dữ liệu cụ thể, sau đó đánh số từng bước; cần tái hiện được |
| Expected Result (ER) | Viết trước khi chạy, gồm thay đổi dữ liệu cần kiểm tra |
| Actual Result | Ghi điều quan sát/đối chiếu thực tế; không điền sẵn Pass |
| Status | Pass/Fail sau khi chạy; chưa chạy hoặc bị chặn thì ghi rõ Not Run/Blocked và lý do |
| Tester / Tested Date | Người thực thi và ngày thực tế, thống nhất dd/MM/yyyy |
| Remark | Commit/build, mã dữ liệu test, mã lỗi và đường dẫn minh chứng |

Một đầu vào không hợp lệ bị từ chối đúng là **Pass**, không phải Fail.

## Minh chứng và bàn giao

- Tạo thư mục `evidence/<mã UC>/<mã ca>/`; lưu ảnh trước/sau và log/API/đối chiếu DB nếu cần.
- Mỗi ca ghi: bản dựng, môi trường, tiền điều kiện, dữ liệu test, các bước, ER, Actual, trạng thái, người chạy, thời điểm, file minh chứng.
- Lỗi dùng mã `BUG-<UC>-001...`; ghi tái hiện, ER/Actual, mức độ, ảnh/log và ca liên quan. Không có lỗi thì ghi 0 lỗi, không tự bịa.
- Lỗi chỉ chuyển Closed sau khi có bản sửa và retest đạt; giữ thông tin lần Fail ban đầu và lần retest, không ghi đè làm mất lịch sử.
- Bàn giao cho Trí phần test case đã điền, thư mục minh chứng và danh sách lỗi/điểm bị chặn. Ngày bàn giao do nhóm chốt, phải đủ thời gian retest trước hạn nộp **21/11/2026**.
