# Kịch bản thuyết trình phần Kiểm thử — Trí (Slide 11–14, ~3–3.5 phút, 19/12/2026)

## Slide 11 — Môi trường & kế hoạch (~45 giây)
"Phần kiểm thử, mục tiêu của nhóm là phủ đủ 19 trên 19 use case, mỗi use case ít nhất 3 ca kiểm thử.
Nhóm kiểm thử theo kiểu grey-box: mỗi ca kiểm cả 3 lớp — gọi API để so mã lỗi, đối chiếu dữ liệu trong cơ sở dữ liệu qua Prisma, và chụp lại giao diện bằng Playwright trên Web và Mobile.
Toàn bộ chạy trên cơ sở dữ liệu riêng fithub_test, không đụng dữ liệu demo. Đồng hồ được cố định bằng script qa-clock để các ca phụ thuộc ngày giờ chạy lại lúc nào cũng cho cùng kết quả; thông báo đẩy và AI chạy ở chế độ giả lập."

## Slide 12 — Kết quả kiểm thử thủ công (~45 giây)
"Kết quả mục b: 98 ca kiểm thử cho 19 use case, chạy qua 3 đợt trên 3 build.
Kết quả cuối: 98 ca Passed, 0 Failed, 0 chưa chạy. Mỗi ca có minh chứng API, dữ liệu và 37 ảnh giao diện thực tế — như màn hình Báo cáo vận hành của UC17 bên phải."

## Slide 13 — Kiểm thử tự động (~50 giây)
"Mục c, nhóm dùng Katalon tự động hóa 2 use case Web không phụ thuộc AI hay VNPay: UC02 Đăng nhập và UC17 Báo cáo vận hành.
Mỗi use case có 1 luồng đúng và 1 luồng lỗi, tổng 4 kịch bản. Điểm quan trọng là kịch bản nào cũng có bước Verify kết quả — ví dụ kiểm đúng câu báo lỗi 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc' — chứ không chỉ click.
Kịch bản dùng selector ổn định theo id, mật khẩu để trong biến cấu hình, không ghi cứng trong script. Kết quả: chạy 2 lần liên tiếp, cả 2 lần 4 trên 4 Passed."

## Slide 14 — Lỗi & retest (~50 giây)
"Qua kiểm thử, nhóm phát hiện 4 lỗi. Đáng chú ý nhất là lỗi UC14: truy vấn tìm kỷ lục trước kỳ so sánh ngày tập với mốc 0 giờ UTC; khi đổi sang giờ Việt Nam, buổi tập ở ngày đầu kỳ bị tính là 'trước kỳ', nên kỷ lục cá nhân lập trong ngày đó không được ghi nhận. Nhóm sửa bằng cách ép kiểu về date tại progress.service dòng 239.
Ba lỗi còn lại cùng một gốc: dữ liệu đầu vào sai chưa trả đúng mã VALIDATION_ERROR kèm lỗi từng trường; nhóm viết một pipe kiểm tra dùng chung để chuẩn hóa.
Sau khi sửa, nhóm retest 22 ca liên quan, đạt 22 trên 22, đóng cả 4 lỗi. Đó là quy trình khép kín: kiểm thử, báo lỗi, sửa, kiểm lại và đóng lỗi."

---

## Chuẩn bị Q&A

| Câu hỏi có thể gặp | Trả lời gọn |
|---|---|
| Grey-box khác black-box chỗ nào? | Black-box chỉ nhìn đầu vào/đầu ra giao diện; nhóm kiểm thêm phản hồi API và dữ liệu trong DB nên phát hiện được lỗi giao diện không thấy (ví dụ thiếu fieldErrors). |
| Vì sao chọn UC02, UC17 để tự động hóa? | Luồng Web thuần, ổn định, không phụ thuộc dịch vụ ngoài (AI key, VNPay) nên chạy lặp lại được, không bị fail vì mạng/khóa API. |
| Tại sao ca sai mật khẩu dùng tài khoản không tồn tại? | Hệ thống khóa tài khoản 15 phút sau 5 lần sai; dùng tài khoản thật thì chạy suite nhiều lần sẽ tự khóa và làm hỏng ca đăng nhập đúng. |
| Làm sao biết lỗi đã thật sự hết? | Retest đúng các bước tái hiện cũ trên build đã sửa, 22/22 Passed; ngày 12/12 kiểm lại trên main mới nhất vẫn đạt. |
| Lỗi múi giờ UC14 xảy ra thế nào? | Truy vấn kỷ lục 1RM trước kỳ so `performedOn` (kiểu date) với mốc `00:00 UTC`; Postgres đổi date sang 00:00 giờ +7 = 17:00 UTC hôm trước, nên buổi tập ngày đầu kỳ thỏa `< from` và bị tính là 'trước kỳ' → PR ngày đó mất. Ép `${from}::date` để so cùng kiểu date. |
| Không dùng Katalon Studio được thì sao? | (nếu phải dùng Katalon Recorder) Katalon Studio bắt tài khoản email công việc; nhóm dùng Katalon Recorder — công cụ cùng hãng, cùng cơ chế record/verify — với đủ 4 kịch bản. |
