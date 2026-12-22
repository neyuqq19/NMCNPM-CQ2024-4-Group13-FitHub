# Task Jira — Hoàn thiện SAD PA3

Nguồn: PHAN_CONG_HOAN_THIEN_RUP_SAD.md. Đã áp dụng quyết định công nghệ chung ở phần 4 và không bắt buộc mục công nghệ riêng trong mỗi 4.x.

Chưa tạo issue trên Jira. Chưa đặt deadline, trạng thái hay assignee tài khoản vì chưa có project/account mapping. Tên người phụ trách nằm trong Description của CSV để không gán nhầm tài khoản. Các task có thể đã có bản nháp; không tự coi là chưa làm hoặc đã hoàn thành.

CSV có các trường Summary, Issue Type, Description, Labels; cần ánh xạ trường khi nhập vào project. Không tạo Epic hoặc liên kết phụ thuộc tự động.

## 01. Mục 1 — Introduction

**Người phụ trách:** Nguyễn Hữu Quyền

- Viết mục đích của tài liệu SAD và đối tượng sử dụng tài liệu.
- Xác định phạm vi kiến trúc FitHub: Mobile App, Web Admin, backend, lưu trữ dữ liệu và các dịch vụ tích hợp.
- Tổng hợp thuật ngữ, từ viết tắt và tài liệu tham khảo liên quan.
- Giới thiệu ngắn cấu trúc tài liệu và phần được hoàn thành trong PA3.

Điều kiện hoàn thành:
Bàn giao nội dung đúng phạm vi, được rà soát và thống nhất với kiến trúc/UC hiện hành. Mục 5–6 để trống cho PA4.

## 02. Tổng quan mục 4 — Logical View

**Người phụ trách:** Nguyễn Hữu Quyền

- Đề xuất kiểu kiến trúc chung và giải thích lý do phù hợp với yêu cầu, quy mô và nguồn lực nhóm.
- Vẽ bản nháp sơ đồ kiến trúc tổng thể, thể hiện Mobile App, Web Admin, các thành phần backend, cơ sở dữ liệu và các dịch vụ ngoài như VNPay, Gemini.
- Xác định trách nhiệm và ranh giới của từng thành phần, tương ứng các mục 4.1–4.11.
- Mô tả các kết nối chính: bên gọi, bên nhận, dữ liệu trao đổi và phương thức giao tiếp. Phân biệt giao tiếp qua mạng với lời gọi nội bộ; không mặc định mọi thành phần là một microservice.
- Chốt cùng nhóm nơi quản lý dữ liệu và các lớp dùng chung trước khi vẽ sơ đồ lớp chi tiết.
- Tiếp nhận góp ý, cập nhật sơ đồ chung và kiểm tra các phần chi tiết có tuân theo kiến trúc đã chốt hay không.

Điều kiện hoàn thành:
Bàn giao nội dung đúng phạm vi, được rà soát và thống nhất với kiến trúc/UC hiện hành. Mục 5–6 để trống cho PA4. Công nghệ chung: TypeScript, Node.js, NestJS, Prisma, Supabase PostgreSQL; nêu một lần tại tổng quan phần 4.

## 03. Mục 4.1 — Tài khoản và phân quyền

**Người phụ trách:** Nguyễn Hữu Quyền

**UC liên quan:** UC01 — Đăng ký tài khoản; UC02 — Đăng nhập.

- Mô tả chức năng tạo tài khoản, xác minh, đăng nhập, quản lý phiên và kiểm tra quyền.
- Làm rõ vai trò Member, PT, Admin và quyền của lễ tân theo mô hình nhóm đã thống nhất.
- Vẽ sơ đồ lớp cho tài khoản, vai trò/quyền, xác minh và phiên làm việc theo thiết kế thực tế.
- Giải thích cách các thành phần khác xác định người dùng và kiểm tra quyền truy cập.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 04. Tổng hợp và báo cáo

**Người phụ trách:** Nguyễn Hữu Quyền

- Ghép các phần đã được thành viên hoàn thiện vào SAD.
- Rà soát định dạng, đánh số, chú thích sơ đồ, mục lục và Revision History.
- Theo dõi tiến độ, tổng hợp vướng mắc, lập biên bản họp và báo cáo tuần.
- Kiểm tra bản cuối trước khi nộp; không làm thay toàn bộ phần nội dung hoặc sơ đồ chưa hoàn thành của thành viên khác.

Điều kiện hoàn thành:
Bàn giao nội dung đúng phạm vi, được rà soát và thống nhất với kiến trúc/UC hiện hành. Mục 5–6 để trống cho PA4.

## 05. Mục 2 — Architectural Goals and Constraints

**Người phụ trách:** Võ Nhật Liệu

- Tổng hợp các mục tiêu và ràng buộc quan trọng từ Vision, mô tả nghiệp vụ và UC đã thống nhất.
- Trình bày các yêu cầu có ảnh hưởng đến kiến trúc: bảo mật/phân quyền, bảo vệ dữ liệu, hiệu năng, tính nhất quán, khả năng xử lý đồng thời và phụ thuộc dịch vụ ngoài.
- Nêu môi trường Web/Mobile, công cụ/ngôn ngữ nếu nhóm đã quyết định, cùng giới hạn thời gian và nguồn lực.
- Không tự đặt chỉ tiêu hoặc khẳng định công nghệ đã được chọn khi nhóm chưa thống nhất.

Điều kiện hoàn thành:
Bàn giao nội dung đúng phạm vi, được rà soát và thống nhất với kiến trúc/UC hiện hành. Mục 5–6 để trống cho PA4.

## 06. Mục 4.3 — Hội viên và gói tập

**Người phụ trách:** Võ Nhật Liệu

**UC liên quan:** UC04 — Quản lý hồ sơ hội viên; UC05 — Quản lý gói tập của hội viên.

- Mô tả quản lý hồ sơ hội viên, gói được sở hữu, thời hạn và quyền lợi.
- Làm rõ vòng đời gói, đóng băng, gia hạn và mối liên hệ với quyền check-in/đặt lịch PT.
- Phân biệt trạng thái tài khoản với trạng thái gói, thẻ phòng tập với quyền lợi buổi PT.
- Vẽ sơ đồ lớp cho hồ sơ hội viên, danh mục gói, gói hội viên và lịch sử thay đổi cần thiết.
- Phối hợp với Hợp về kiểm tra, tạm trừ và hoàn buổi PT; với Quang về kiểm tra quyền vào phòng.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 07. Mục 4.4 — Thanh toán

**Người phụ trách:** Võ Nhật Liệu

**UC liên quan:** UC15 — Thanh toán gói tập.

- Mô tả tạo đơn, tiếp nhận kết quả thu tiền, đối soát, cấp quyền lợi và xuất hóa đơn.
- Thể hiện các phương thức VNPay, tiền mặt và chuyển khoản tại quầy theo nghiệp vụ đã chốt.
- Vẽ sơ đồ lớp cho đơn thanh toán, giao dịch, hóa đơn và các lớp xử lý/truy cập dữ liệu phù hợp.
- Giải thích cách tránh xử lý trùng, phân biệt chưa xác định kết quả với thất bại, và bảo đảm cập nhật đơn/quyền lợi nhất quán.
- Phối hợp với Hợp về dữ liệu thống kê thu tiền và với Trí về sự kiện gửi thông báo.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 08. Mục 4.2 — Thống kê và báo cáo

**Người phụ trách:** Trịnh Văn Hợp

**UC liên quan:** UC17 — Xem thống kê vận hành và doanh thu.

- Mô tả chức năng tổng hợp thu tiền, hội viên, hiệu suất lịch PT và lượt check-in.
- Chỉ rõ nguồn dữ liệu lấy từ thành phần nào và thời điểm chốt dữ liệu.
- Làm rõ công thức, khoảng thời gian, bộ lọc, mẫu số bằng 0 và dữ liệu thiếu/chậm.
- Phân biệt thu tiền với doanh thu kế toán, lượt vào với số người hiện diện, tỷ lệ lấp đầy với buổi đủ điều kiện ghi hoa hồng.
- Vẽ sơ đồ lớp thể hiện truy vấn báo cáo, bộ lọc, kết quả tổng hợp và trách nhiệm tính toán theo kiến trúc đã chốt.
- Mô tả phân quyền xem báo cáo và cách dùng cache/tổng hợp nếu thiết kế có áp dụng.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 09. Mục 4.5 — Quản lý PT và lịch hẹn

**Người phụ trách:** Trịnh Văn Hợp

**UC liên quan:** UC06 — Quản lý hồ sơ chuyên môn PT; UC07 — Quản lý lịch làm việc của PT; UC08 — Đặt lịch hẹn với PT; UC09 — Xác nhận hoàn thành buổi tập.

- Mô tả hồ sơ chuyên môn PT, lịch rảnh/báo bận, đặt và hủy lịch, xác nhận hoàn thành.
- Vẽ sơ đồ lớp cho hồ sơ PT, lịch làm việc, lịch hẹn và xác nhận buổi tập theo thiết kế thực tế.
- Giải thích kiểm tra trùng lịch PT/hội viên, ca 60 phút và khoảng nghỉ tối thiểu 15 phút.
- Làm rõ việc tạm trừ/hoàn buổi, xử lý yêu cầu lặp và điều kiện hoàn thành bằng QR; không tự ghi hoa hồng khi chưa có xác nhận hợp lệ.
- Phối hợp với Liệu về quyền lợi gói và với Trí về thông báo lịch hẹn.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 10. Góp ý kiến trúc

**Người phụ trách:** Trịnh Văn Hợp

- Rà soát bản nháp kiến trúc do Quyền xây dựng, tập trung vào ranh giới thành phần và các phụ thuộc.
- Góp ý để sửa sơ đồ chung trước khi nhóm triển khai thiết kế lớp chi tiết; Quyền là người phụ trách bản kiến trúc tổng thể.

Điều kiện hoàn thành:
Bàn giao nội dung đúng phạm vi, được rà soát và thống nhất với kiến trúc/UC hiện hành. Mục 5–6 để trống cho PA4.

## 11. Mục 3 — Use-Case Model

**Người phụ trách:** Trương Minh Quang

- Chèn sơ đồ use case đã thống nhất vào SAD, đúng mã và tên trong danh sách 19 UC.
- Kiểm tra tác nhân, quan hệ và phạm vi trên sơ đồ khớp với tài liệu đặc tả hiện hành.
- Chia hình hợp lý nếu sơ đồ lớn; có chú thích và bảo đảm đọc được khi xuất PDF.
- Không tự thêm chức năng hoặc đổi quan hệ khi chưa thống nhất với nhóm.

Điều kiện hoàn thành:
Bàn giao nội dung đúng phạm vi, được rà soát và thống nhất với kiến trúc/UC hiện hành. Mục 5–6 để trống cho PA4.

## 12. Mục 4.6 — Check-in

**Người phụ trách:** Trương Minh Quang

**UC liên quan:** UC03 — Check-in phòng tập.

- Mô tả sinh/xác thực QR động, kiểm tra quyền vào phòng, điều khiển cổng và ghi nhận lượt vào.
- Vẽ sơ đồ lớp cho yêu cầu/mã check-in, nhật ký, các lớp kiểm tra và kết nối cổng cần thiết.
- Làm rõ xử lý quét lặp, gói không đủ điều kiện, giới hạn khung giờ và lỗi kết nối theo nghiệp vụ đã chốt.
- Phối hợp với Liệu về quyền lợi gói và với Hợp về dữ liệu thống kê lượt vào.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này. Cổng chỉ mô phỏng, adapter thuộc 4.6; phân biệt thành công, lỗi, chưa xác định và yêu cầu lặp.

## 13. Mục 4.7 — Thiết bị

**Người phụ trách:** Trương Minh Quang

**UC liên quan:** UC10 — Quản lý thiết bị phòng tập; UC11 — Báo cáo sự cố thiết bị.

- Mô tả quản lý thiết bị, mã QR định danh, báo sự cố và cập nhật trạng thái hoạt động/bảo trì.
- Vẽ sơ đồ lớp cho thiết bị, báo cáo sự cố và lịch sử xử lý cần thiết.
- Giải thích cách cung cấp trạng thái thiết bị cho AI và phát sinh thông báo sự cố.
- Phân biệt QR tĩnh của thiết bị với QR động dùng cho check-in.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 14. Mục 4.8 — Thư viện bài tập

**Người phụ trách:** Trương Minh Quang

**UC liên quan:** UC12 — Tra cứu thư viện bài tập.

- Mô tả dữ liệu bài tập, nhóm cơ, dụng cụ và nội dung hướng dẫn.
- Vẽ sơ đồ lớp và quan hệ giữa bài tập–nhóm cơ–dụng cụ/thiết bị.
- Thống nhất mã bài tập và quy ước tải trọng để nhật ký và AI dùng chung dữ liệu.
- Phối hợp với Trí về dữ liệu đầu vào cho ghi nhật ký, phân tích và gợi ý bài thay thế.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này. Ảnh dùng Supabase Storage qua backend, lưu bucket/path; video dùng URL có sẵn, không tải lên/chuyển mã.

## 15. Mục 4.9 — Nhật ký và phân tích tập luyện

**Người phụ trách:** Nguyễn Trần Minh Trí

**UC liên quan:** UC13 — Ghi nhật ký tập luyện; UC14 — Theo dõi thể trạng và phục hồi cơ bắp.

- Mô tả phiên tập, bài trong phiên, hiệp tập, lịch sử kết quả và các loại hiệp W/R/D/F.
- Vẽ sơ đồ lớp cho nhật ký và dữ liệu phân tích; thể hiện liên kết đến hội viên và bài tập dùng chung.
- Giải thích cách tính 1RM/PR theo từng bài, tổng hợp hiệp nặng và cập nhật Heatmap theo quy tắc đã thống nhất.
- Làm rõ dữ liệu thiếu, ghi lặp, sửa/xóa nhật ký và tính lại kết quả.
- Nhập giọng nói là cách ghi nhật ký trong UC13, không tự đặt thêm mã UC ngoài danh sách 19 UC.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 16. Mục 4.10 — Tích hợp AI

**Người phụ trách:** Nguyễn Trần Minh Trí

**UC liên quan:** UC18 — Tạo kế hoạch tập luyện bằng AI; UC19 — Tư vấn tập luyện bằng AI.

- Mô tả thu thập tiêu chí, tạo bản nháp kế hoạch, hỏi đáp và đề xuất bài thay thế.
- Vẽ sơ đồ lớp cho kế hoạch, các mục trong kế hoạch, yêu cầu/kết quả AI và lớp kết nối dịch vụ nếu cần.
- Làm rõ kiểm tra dữ liệu trước/sau khi gọi Gemini, giới hạn vận động, thiết bị và mã bài hợp lệ.
- Giải thích lưu phiên bản/áp dụng kế hoạch, xử lý phản hồi chậm, lỗi AI và tránh ghi đè dữ liệu đã tập.
- Phối hợp với Quang về thư viện/trạng thái thiết bị và với Quyền về quyền truy cập, bảo vệ dữ liệu.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này.

## 17. Mục 4.11 — Thông báo

**Người phụ trách:** Nguyễn Trần Minh Trí

**UC liên quan:** UC16 — Nhận thông báo nhắc lịch / nhắc hạn gói tập.

- Mô tả thông báo xác nhận, thay đổi lịch, nhắc buổi tập và nhắc hạn gói.
- Vẽ sơ đồ lớp cho thông báo, mốc nhắc và trạng thái gửi/xử lý cần thiết.
- Chỉ rõ sự kiện nào từ thành phần lịch hẹn hoặc gói tập tạo/cập nhật/hủy mốc nhắc.
- Giải thích gửi lại khi lỗi, chống gửi trùng và không gửi mốc nhắc đã mất hiệu lực.
- Không để lỗi gửi thông báo làm hủy nghiệp vụ đã lưu thành công ở thành phần khác.

Điều kiện hoàn thành:
Nội dung nêu trách nhiệm/phạm vi UC, chức năng, kết nối, sơ đồ lớp và giải thích lớp, một nghiệp vụ phối hợp quan trọng, ràng buộc và xử lý lỗi. Sơ đồ có thuộc tính, phương thức, quan hệ và bội số phù hợp; bàn giao ảnh đọc được và file nguồn chỉnh sửa được. Công nghệ chung tham chiếu phần 4, chỉ nêu tích hợp riêng nếu có; không bắt buộc bảy tiêu đề. Không lập trình hiện thực trong task này. Thông báo trong app độc lập với push FCM; không thêm SMS/email nhắc lịch. Outbox chưa chốt.

## 18. Kiểm tra chéo phần SAD của Võ Nhật Liệu

**Người phụ trách:** Nguyễn Hữu Quyền

Kiểm tra nội dung, sơ đồ, mã UC, tên lớp, trạng thái, bội số và kết nối của phần do Võ Nhật Liệu phụ trách. Ghi góp ý cụ thể; người sở hữu tự sửa.

Điều kiện hoàn thành: các lỗi ảnh hưởng nội dung được người sở hữu sửa và người kiểm tra xác nhận; lưu danh sách góp ý/kết quả.

## 19. Kiểm tra chéo phần SAD của Trịnh Văn Hợp

**Người phụ trách:** Võ Nhật Liệu

Kiểm tra nội dung, sơ đồ, mã UC, tên lớp, trạng thái, bội số và kết nối của phần do Trịnh Văn Hợp phụ trách. Ghi góp ý cụ thể; người sở hữu tự sửa.

Điều kiện hoàn thành: các lỗi ảnh hưởng nội dung được người sở hữu sửa và người kiểm tra xác nhận; lưu danh sách góp ý/kết quả.

## 20. Kiểm tra chéo phần SAD của Trương Minh Quang

**Người phụ trách:** Trịnh Văn Hợp

Kiểm tra nội dung, sơ đồ, mã UC, tên lớp, trạng thái, bội số và kết nối của phần do Trương Minh Quang phụ trách. Ghi góp ý cụ thể; người sở hữu tự sửa.

Điều kiện hoàn thành: các lỗi ảnh hưởng nội dung được người sở hữu sửa và người kiểm tra xác nhận; lưu danh sách góp ý/kết quả.

## 21. Kiểm tra chéo phần SAD của Nguyễn Trần Minh Trí

**Người phụ trách:** Trương Minh Quang

Kiểm tra nội dung, sơ đồ, mã UC, tên lớp, trạng thái, bội số và kết nối của phần do Nguyễn Trần Minh Trí phụ trách. Ghi góp ý cụ thể; người sở hữu tự sửa.

Điều kiện hoàn thành: các lỗi ảnh hưởng nội dung được người sở hữu sửa và người kiểm tra xác nhận; lưu danh sách góp ý/kết quả.

## 22. Kiểm tra chéo phần SAD của Nguyễn Hữu Quyền

**Người phụ trách:** Nguyễn Trần Minh Trí

Kiểm tra nội dung, sơ đồ, mã UC, tên lớp, trạng thái, bội số và kết nối của phần do Nguyễn Hữu Quyền phụ trách. Ghi góp ý cụ thể; người sở hữu tự sửa.

Điều kiện hoàn thành: các lỗi ảnh hưởng nội dung được người sở hữu sửa và người kiểm tra xác nhận; lưu danh sách góp ý/kết quả.

## 23. Rà soát luồng Thanh toán → cấp/gia hạn gói → thông báo

**Người phụ trách:** Võ Nhật Liệu

Phối hợp: Nguyễn Trần Minh Trí. Nguyễn Hữu Quyền kiểm tra định danh, phân quyền và kiến trúc chung.

Kết quả thu tiền, cấp quyền lợi một lần, khôi phục khi cập nhật gói lỗi; lỗi thông báo không hủy thanh toán.

Điều kiện hoàn thành: có bảng đối chiếu bên gọi/nhận, dữ liệu, bên cập nhật và kết quả thành công/lỗi/lặp; cập nhật các mục liên quan, không tự thêm nghiệp vụ. Người chủ trì là đề xuất khi tách task, các thành viên cùng kiểm tra theo phân công.

## 24. Rà soát luồng Đặt/hủy lịch PT → quyền lợi → mốc nhắc

**Người phụ trách:** Trịnh Văn Hợp

Phối hợp: Võ Nhật Liệu, Nguyễn Trần Minh Trí. Nguyễn Hữu Quyền kiểm tra định danh, phân quyền và kiến trúc chung.

Chống trùng lịch, giữ/trừ/hoàn buổi, hủy/lặp và vô hiệu nhắc cũ.

Điều kiện hoàn thành: có bảng đối chiếu bên gọi/nhận, dữ liệu, bên cập nhật và kết quả thành công/lỗi/lặp; cập nhật các mục liên quan, không tự thêm nghiệp vụ. Người chủ trì là đề xuất khi tách task, các thành viên cùng kiểm tra theo phân công.

## 25. Rà soát luồng Check-in → gói → cổng mô phỏng → lượt vào

**Người phụ trách:** Trương Minh Quang

Phối hợp: Võ Nhật Liệu, Trịnh Văn Hợp. Nguyễn Hữu Quyền kiểm tra định danh, phân quyền và kiến trúc chung.

Điều kiện vào, quét lặp, lỗi cổng/kết quả chưa xác định và lượt được thống kê.

Điều kiện hoàn thành: có bảng đối chiếu bên gọi/nhận, dữ liệu, bên cập nhật và kết quả thành công/lỗi/lặp; cập nhật các mục liên quan, không tự thêm nghiệp vụ. Người chủ trì là đề xuất khi tách task, các thành viên cùng kiểm tra theo phân công.

## 26. Rà soát luồng AI → bài tập/thiết bị → kế hoạch → nhật ký

**Người phụ trách:** Nguyễn Trần Minh Trí

Phối hợp: Trương Minh Quang. Nguyễn Hữu Quyền kiểm tra định danh, phân quyền và kiến trúc chung.

Mã bài, trạng thái thiết bị, phiên bản kế hoạch, đơn vị tải trọng và bảo toàn dữ liệu đã tập.

Điều kiện hoàn thành: có bảng đối chiếu bên gọi/nhận, dữ liệu, bên cập nhật và kết quả thành công/lỗi/lặp; cập nhật các mục liên quan, không tự thêm nghiệp vụ. Người chủ trì là đề xuất khi tách task, các thành viên cùng kiểm tra theo phân công.
