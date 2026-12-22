# Hướng dẫn cho Quang — Kiểm thử chéo UC05: Quản lý gói tập

**Người kiểm thử:** Quang. **Người hỗ trợ nghiệp vụ/kỹ thuật:** Trịnh Văn Hợp. **Người tổng hợp:** Trí.

## Mục tiêu

Kiểm tra vòng đời đăng ký, kích hoạt, gia hạn và bảo lưu; đối chiếu giữa Web Admin, mobile và dữ liệu đã lưu. Thu tiền ở đây là bước tích hợp để đưa gói vào trạng thái cần kiểm tra, không tính thành một UC thứ tư trong phạm vi chính.

## Chuẩn bị riêng cho UC05

1. Nhận phiên bản chung và tài khoản Admin; chuẩn bị hội viên test đang hoạt động, đã xác minh, ban đầu chưa có gói.
2. Nhờ Hợp chỉ rõ màn đăng ký, bảo lưu, kích hoạt lại và chính sách trong bản đặc tả nhóm chốt. Ghi giá và thời hạn trước khi thử.
3. Chuẩn bị gói 12 tháng đủ điều kiện bảo lưu; thêm gói ngắn hạn không đủ điều kiện. Theo code hiện tại, bảo lưu dành cho gói 12 tháng và tổng tối đa 30 ngày; đối chiếu đặc tả trước khi ghi ER.
4. Tách hội viên/fixture cho ca đăng ký-gia hạn và ca bảo lưu để kết quả không phụ thuộc thao tác trước đó ngoài dự kiến.
5. Chọn ngày bắt đầu là hôm nay cho ca kích hoạt ngay; ghi `startsOn` và `endsBefore` theo quy ước đầu bao gồm/cuối không bao gồm. Ngày cuối dùng được là ngày trước `endsBefore`.

## Bảy ca chính cần viết và thực thi

| Mã ca | Thao tác | Kết quả mong đợi | Minh chứng chính |
|---|---|---|---|
| TC-UC05-001 | Admin mở hồ sơ hội viên → đăng ký gói → tiếp tục thu tiền nhưng chưa xác nhận | Tạo đăng ký PENDING_PAYMENT; đúng giá/thời hạn; chưa có quyền tập từ đăng ký này | Màn đăng ký, màn chờ, hồ sơ/gói và khoản thu tương ứng |
| TC-UC05-002 | Với đăng ký 001 có ngày bắt đầu hôm nay, xác nhận đúng số tiền trên DB test; tải lại Web/mobile | Khoản thu CONFIRMED, gói ACTIVE, hiển thị đúng dữ liệu sau tải lại; không kích hoạt trước khi xác nhận thu | Giao dịch, gói Web/mobile, mốc bắt đầu-kết thúc |
| TC-UC05-003 | Hội viên đã có gói hiện tại; đăng ký kỳ nối tiếp và thanh toán; kiểm tra cả hai gói | Kỳ nối tiếp ở SCHEDULED, không thay mất gói hiện tại; ngày nối tiếp theo quy tắc đặc tả, không chồng sai | Hai mã đăng ký, hai thời hạn, trạng thái hiện tại/chờ |
| TC-UC05-004 | Gói 12 tháng đang hoạt động, chưa dùng bảo lưu; bảo lưu 7 ngày từ hôm nay với lý do; tải lại | Tạo FreezePeriod đúng thời gian/lý do; gói FROZEN; điều chỉnh hạn theo đặc tả; chưa cho dùng quyền tập khi đang bảo lưu. Nếu có kỳ chờ phải đối chiếu dịch chuyển tương ứng | Thời hạn trước/sau, FreezePeriod, trạng thái Web/mobile |
| TC-UC05-005 | Dùng gói ngắn hạn không đủ điều kiện và thử bảo lưu | Từ chối; giải thích đúng lý do; không đổi hạn/trạng thái, không tạo FreezePeriod. Nếu UI không cho thao tác, kiểm tra thêm API với quyền Admin để xác nhận backend chặn | UI hoặc API từ chối và dữ liệu trước/sau |
| TC-UC05-006 | Gói 12 tháng hợp lệ đã dùng 25 ngày bảo lưu; thử bảo lưu thêm 6 ngày, chuẩn bị lịch sử bằng fixture trên DB test riêng | Từ chối vì tổng 31 ngày vượt mức 30; số ngày đã dùng, thời hạn và các kỳ bảo lưu không bị thay đổi | Tổng ngày trước/sau, phản hồi lỗi, lịch sử và thời hạn gói |
| TC-UC05-007 | Gói đang bảo lưu còn ngày chưa dùng; Admin kích hoạt lại trước ngày kết thúc bảo lưu rồi tải lại Web/mobile | Kết thúc bảo lưu, gói trở lại trạng thái sử dụng phù hợp; ngày bảo lưu thực dùng và hạn gói được tính lại đúng đặc tả; kỳ chờ nếu có được dịch chuyển tương ứng | Thời điểm kích hoạt lại, ngày đã dùng/chưa dùng, FreezePeriod và hạn gói trước/sau |

## Ca mở rộng nếu có thời gian

Nhập ngày/số ngày không hợp lệ; bảo lưu đúng tổng 30 ngày; bảo lưu khi đã có kỳ chờ; người không phải Admin thao tác. Mỗi tình huống thêm cần có mã ca riêng, không gộp nhiều kết quả độc lập thành một dòng mơ hồ.

## Tiêu chí hoàn thành phần của Quang

Bảy ca chính có dữ liệu trước/sau và kết quả thực tế. Những yêu cầu dựa trên thời gian tương lai dùng fixture/clock của môi trường test hoặc automation; không tự sửa DB chung. Chuyển lỗi UC05 cho Hợp và gửi toàn bộ kết quả cho Trí.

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
