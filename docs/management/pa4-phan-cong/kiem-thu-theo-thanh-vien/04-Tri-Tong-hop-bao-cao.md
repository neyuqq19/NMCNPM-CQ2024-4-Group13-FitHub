# Hướng dẫn cho Trí — Tổng hợp báo cáo kiểm thử PA4

**Người phụ trách tổng hợp:** Trí. **Người lập Test Plan, chốt phạm vi/phiên bản và rà soát cuối:** Quyền.

**Phạm vi của Trí:** nhận kết quả từ Liệu, Quang, Hợp; gộp 21 test case, tổng hợp Test Report, danh sách lỗi và minh chứng. Trí không phụ trách lập hoặc hoàn thiện Test Plan.

## 1. Phân công đã chốt

| Người thực thi | UC được kiểm thử | Người hỗ trợ chức năng |
|---|---|---|
| Liệu | UC03 — Check-in QR | Quyền |
| Quang | UC05 — Quản lý gói | Hợp |
| Hợp | UC08 — Đặt lịch PT | Quang |
| Trí | Gộp Test Cases, tổng hợp Test Report, lỗi và minh chứng | Quyền rà soát cuối |
| Quyền | Lập Test Plan, chốt phạm vi/phiên bản và môi trường | Các thành viên xác nhận thông tin |

Đây là phân công kiểm thử chéo, không thay đổi tác giả code. Không yêu cầu Trí tự chạy lại toàn bộ thay cho ba người, nhưng cần kiểm tra kết quả có thể truy vết và yêu cầu bổ sung khi thiếu.

## 2. Tiếp nhận kết quả từ các bạn

1. Nhận từ Liệu, Quang, Hợp mỗi người một file Test Cases gồm 7 ca cho UC được giao, cùng ảnh/log và danh sách lỗi nếu có.
2. Nhận thông tin phiên bản và môi trường đã chốt từ Quyền; đối chiếu commit/build, ngày chạy, URL test, trình duyệt, thiết bị, DB và các dịch vụ mô phỏng được ghi trong kết quả.
3. Kiểm tra mỗi ca có tiền điều kiện, bước thực hiện, ER, Actual, trạng thái, người chạy, ngày và đường dẫn minh chứng. Thiếu thông tin thì yêu cầu người chạy bổ sung, không tự suy đoán kết quả.
4. Phân biệt lần chạy đầu và retest; ghi rõ các kết quả từ phiên bản khác nhau thay vì gộp như cùng một bản.
5. Các vấn đề về phạm vi hoặc môi trường chuyển Quyền xác nhận. Test Plan do Quyền lập riêng; Trí dùng thông tin đã chốt làm cơ sở tổng hợp báo cáo.

## 3. Điền file Test cases

Mở bản sao `test-cases template-v1.1.xlsx`, không ghi đè mẫu gốc:

- Sheet **Features**: đổi Project thành FitHub, Team thành 13; thay ví dụ bằng UC03, UC05, UC08 và mô tả đúng phạm vi.
- Sheet **Test cases**: gộp kết quả ba người, mã ca `TC-UC03-001...007`, `TC-UC05-001...007`, `TC-UC08-001...007`. Ca mở rộng tăng số tiếp, không trùng ID.
- Xóa dữ liệu ví dụ về tài khoản/mã UC/người test/ngày cũ của mẫu; giữ cấu trúc cần thiết.
- Mỗi ca có ER và Actual riêng. Not Run/Blocked không tính vào Pass; không đủ minh chứng thì yêu cầu bổ sung.
- Lưu lần Fail và lần retest, có thể ghi lịch sử trong Remark hoặc bảng lần chạy riêng. Không đếm cùng một ca hai lần chỉ vì retest.

Tên đầu ra đề xuất: `FitHub-Group13-TestCases.xlsx`.

## 4. Điền file Test report

Mở bản sao `test-report template-v1.1.xlsx`:

### Sheet Test summary report

Mẫu hiện chỉ có thông tin Tester/Date; bổ sung bảng tổng hợp đủ để đáp ứng đề:

- Phạm vi 3 UC; commit/build; ngày bắt đầu/kết thúc kiểm thử.
- Môi trường thực tế: OS, browser và phiên bản, điện thoại/camera, cách chạy mobile, API, DB test; nêu rõ mô phỏng hoặc thiết bị thật. Không chỉ ghi chung “Windows/Chrome”.
- Theo từng UC: tổng ca thiết kế, số đã chạy, Pass, Fail, Blocked, Not Run; ca retest ghi riêng, không nhân đôi tổng ca.
- Tổng số lỗi phát hiện, số đang mở, số đã sửa và retest đạt; nêu hạn chế chưa kiểm tra.
- Kết luận theo phạm vi thực tế: ví dụ “các ca chức năng đã chọn đạt” thay vì “phần mềm không có lỗi”.

Tổng các trạng thái phải bằng tổng số ca duy nhất. Tỷ lệ Pass nếu dùng phải ghi rõ mẫu số, ví dụ Pass/(Pass+Fail); Blocked và Not Run vẫn hiển thị riêng.

### Sheet Bug report

Điền đúng cột: Defect ID, Title, Description, Function ID, Severity, Reported By, Date Reported, Status, Comment. Trong Description/Comment bổ sung bước tái hiện, ER/Actual, mã ca, commit lỗi/bản sửa và đường dẫn minh chứng.

- B001/B002 trong mẫu là ví dụ, xóa khỏi bản nộp.
- Không phát hiện lỗi thì để bảng không có bản ghi lỗi và giải thích 0 lỗi trong summary. Không tạo một dòng lỗi giả mang mã BUG chỉ để lấp chỗ trống.
- Lỗi từng phát hiện có thể ghi nhận nếu có lịch sử/minh chứng; Closed chỉ sau sửa và retest đạt. Không hồi tố ngày test hoặc nhận các log chạy khác phiên bản là kết quả hiện tại.
- Bản giao diện mới hoặc automation mô phỏng không tự chứng minh test camera thật/iOS/Android native đã đạt.

Tên đầu ra đề xuất: `FitHub-Group13-TestReport.xlsx`.

## 5. Đối chiếu các log đã có

Các lần chạy tự động trong quá trình phát triển chỉ là nguồn tham khảo để gắn với ca đúng và commit đúng, không chép thẳng số lượng test thành 21 ca chức năng.

Trong đợt nâng cấp màn PT trên nhánh quyen, bộ API/hồi quy ghi nhận 121/124 đạt, còn 3 lỗi tại kiểm thử thông báo và mã lỗi hủy thanh toán. Đây là số liệu một lần chạy phát triển, **không phải kết quả nghiệm thu PA4 đã chốt**. Nhờ Quyền xác định có còn tái hiện trên build báo cáo hay không; ghi đúng phạm vi, không khẳng định toàn bộ suite Pass hoặc xóa lỗi khỏi báo cáo để làm đẹp số liệu.

## 6. Checklist trước bàn giao

- [ ] Có đủ **7 ca mỗi UC, tổng 21 ca theo phân công nhóm** (đề yêu cầu ít nhất 5 ca/UC, tổng ít nhất 15); các ca đã thiết kế được thực thi ít nhất một lần theo yêu cầu đề. Nếu còn Blocked/Not Run phải giải quyết hoặc ghi rõ phần chưa đáp ứng, không tính là hoàn thành.
- [ ] Actual, tester, ngày, build và môi trường là dữ liệu thực tế.
- [ ] Ảnh/log truy vết được theo mã ca; không lộ bí mật.
- [ ] Các lỗi và retest có lịch sử; số summary khớp chi tiết.
- [ ] Quyền rà soát cuối; các thành viên xác nhận phần của mình.
- [ ] Bàn giao hai file Excel đã tổng hợp và thư mục evidence cho Quyền để rà soát, ghép cùng Test Plan và tài liệu PA4 trước hạn 21/11/2026.

Phần Trí bàn giao gồm `FitHub-Group13-TestCases.xlsx`, `FitHub-Group13-TestReport.xlsx` và `evidence/UC03`, `evidence/UC05`, `evidence/UC08`. Quyền bổ sung Test Plan khi ghép bộ tài liệu cuối. Cấu trúc `PA4-Group13/Testing/` là gợi ý của nhóm, không phải cấu trúc bắt buộc được PDF chỉ định.

## Quy ước chung của đợt kiểm thử

- Phạm vi nhóm đã chọn: **UC03, UC05, UC08**. Đề PA4 yêu cầu chọn ba UC, ít nhất 5 ca/UC, thực thi các ca đã thiết kế ít nhất một lần và báo cáo kết quả/lỗi nếu có.
- Phạm vi nhóm đã chốt: **7 ca chính/UC = 21 ca**; ca bổ sung chỉ đưa vào số liệu khi đã thiết kế và thực thi rõ ràng. Không bắt buộc tạo ra lỗi hoặc đạt một tỷ lệ Fail.
- Quyền lập kế hoạch và chốt phiên bản; Trí ghi commit/build, môi trường và ngày thực hiện vào báo cáo. Tất cả dùng cùng bản. Nếu có code chưa commit thì chưa coi HEAD là định danh đầy đủ của bản được test: cần chốt commit hoặc ghi rõ bản dựng và phần thay đổi.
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
