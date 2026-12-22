# Hướng dẫn cho Hợp — Kiểm thử chéo UC08: Đặt lịch PT

**Người kiểm thử:** Trịnh Văn Hợp. **Người hỗ trợ nghiệp vụ/kỹ thuật:** Quang. **Người tổng hợp:** Trí.

## Mục tiêu

Kiểm tra hội viên đặt lịch PT trên mobile, Web/PT nhìn thấy lịch, số buổi được giữ/hoàn đúng và một ca không bị đặt trùng.

## Chuẩn bị riêng cho UC08

1. Nhận phiên bản chung, tài khoản Admin, PT test và hai hội viên test đã xác minh; một hội viên có gói ACTIVE còn buổi PT, một hội viên hết buổi PT.
2. PT đăng ký ca tương lai; ghi ngày/giờ theo Việt Nam và đảm bảo gói còn hạn cho ngày tập. Không dùng ca đã bắt đầu.
3. Ghi số buổi **trước đặt**, **sau đặt**, **sau hủy**. “Còn 3 buổi” sau khi đặt khác với 3 buổi trước khi đặt.
4. Chuẩn bị ca cách hiện tại ít nhất 12 giờ cho hủy được hoàn; ca còn dưới 6 giờ nhưng chưa bắt đầu cho PT hủy có đền bù. Nếu khó bố trí, nhờ Quang chạy test API có clock riêng, không đổi giờ server chung.
5. Đối chiếu UCSpec: hội viên hủy >=12h hoàn, <12h mất buổi; PT hủy >=6h hoàn, <6h hoàn và đền bù 1 buổi. Không tự chốt COMPLETED chỉ vì đã qua giờ.

## Bảy ca chính cần viết và thực thi

| Mã ca | Thao tác | Kết quả mong đợi | Minh chứng chính |
|---|---|---|---|
| TC-UC08-001 | Hội viên có N>=1 buổi chọn PT và ca trống; xác nhận đặt theo UI bản đang test | Tạo 1 lịch CONFIRMED; đóng ca; số còn lại N-1; Web/mobile cùng mã/ngày/giờ; tải lại vẫn còn | Trước/sau số buổi, lịch mobile và Web |
| TC-UC08-002 | Hội viên hết buổi thử đặt ca còn trống | Bị từ chối; không tạo lịch, không đóng ca, không làm số buổi âm | Lỗi và số dư, trạng thái ca trước/sau |
| TC-UC08-003 | Hai hội viên có buổi cùng gửi đặt một slot; dùng hai phiên riêng hoặc công cụ API đồng thời | Chỉ 1 yêu cầu thành công; chỉ người thành công bị giữ 1 buổi; chỉ 1 lịch hiệu lực trên ca | Hai phản hồi, số dư hai người và lịch lưu |
| TC-UC08-004 | Hội viên đặt ca còn ít nhất 12h rồi hủy | Hoàn 1 buổi đã giữ; số dư quay về trước đặt; lịch CANCELLED_BY_MEMBER/REFUNDED; ca mở lại | Khoảng cách đến giờ tập, số dư và trạng thái sau hủy |
| TC-UC08-005 | PT hoặc Admin thao tác “PT hủy lịch” cho ca còn dưới 6h, chưa bắt đầu; nhập lý do | Hoàn 1 buổi + đền bù 1 buổi; CANCELLED_BY_PT, compensationGranted=true; ca không tiếp tục nhận đặt do PT bận | Thời điểm hủy, lý do, số dư và trạng thái hai màn |
| TC-UC08-006 | Hội viên đặt ca còn dưới 12 giờ nhưng chưa bắt đầu, ghi số buổi trước/sau đặt rồi xác nhận hủy | Lịch CANCELLED_BY_MEMBER/CONSUMED; không hoàn buổi đã giữ; ca được mở lại, số dư không giảm thêm lần hai lúc hủy | Mốc hủy so với giờ tập, ba lần ghi số dư và trạng thái lịch/ca |
| TC-UC08-007 | PT hoặc Admin hủy lịch còn ít nhất 6 giờ trước giờ bắt đầu, nhập lý do | Hoàn đúng 1 buổi đã giữ; không có buổi đền bù, compensationGranted=false; lịch CANCELLED_BY_PT/REFUNDED và ca không nhận đặt tiếp | Mốc thời gian, lý do, số dư trước/sau và cờ đền bù |

### Cách kiểm tra số buổi để tránh báo nhầm lỗi

Nếu trước đặt còn **4**, đặt xong còn **3**, PT hủy dưới 6h thì sau hủy còn **5**: 3 + 1 hoàn + 1 đền bù. Đây là đúng quy tắc đã nêu, không phải reset về số buổi mẫu.

Nếu UI hỗ trợ gửi lặp, hoặc có công cụ API, thử gửi lại hủy cùng lịch: không được hoàn/đền bù thêm lần nữa. Đây là ca mở rộng riêng, không coi bấm tải lại trang là đã kiểm tra gửi lặp API.

## Ca mở rộng nếu có thời gian

Biên 12h00/11h59 khi hội viên hủy; biên 6h00/5h59 khi PT hủy; hội viên đặt trùng giờ; NO_SHOW chỉ Admin và sau giờ kết thúc; người khác hủy lịch không thuộc quyền; ca vừa bị đặt trong lúc đang xem. Test thời gian biên nên dùng automation có clock kiểm soát.

## Tiêu chí hoàn thành phần của Hợp

Bảy ca chính có minh chứng số dư và lịch lưu. Không coi “hết giờ” là “đã hoàn thành”. Nếu thiếu hai thiết bị cho ca đồng thời, ghi rõ cách chạy API/automation hoặc Blocked, không ghi Pass từ việc đặt lần lượt. Gửi lỗi UC08 cho Quang và kết quả cho Trí.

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
