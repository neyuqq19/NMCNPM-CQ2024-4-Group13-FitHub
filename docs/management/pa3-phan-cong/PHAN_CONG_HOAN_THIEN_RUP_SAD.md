# Phân công hoàn thiện tài liệu kiến trúc phần mềm FitHub

Nhóm 13 — Ngày cập nhật 31/10/2026

## Phạm vi công việc

Hoàn thiện các mục 1–4 trong file `rup_sad.docx` phục vụ PA3. Công việc bao gồm mô tả kiến trúc, sơ đồ thành phần, sơ đồ use case và sơ đồ lớp của các thành phần chính.

Mục 5 — Deployment và mục 6 — Implementation View để trống cho PA4 theo hướng dẫn của mẫu. Đợt phân công này không bao gồm sửa toàn bộ tài liệu đặc tả UC hoặc lập trình hiện thực.

Đây là phân công hoàn thiện SAD, không thay thế kế hoạch nộp toàn bộ PA3. Quyền kiểm tra việc sửa/nộp lại đặc tả UC và cập nhật Revision History đã có người phụ trách trong kế hoạch riêng; nếu chưa có, nhóm phải bổ sung phân công trước khi chốt bộ bài nộp. Mục 3 của SAD phải dùng cùng phiên bản mô hình UC với bản đặc tả nộp lần 2.

Nguyễn Hữu Quyền phụ trách bản nháp kiến trúc tổng thể, tổng hợp SAD và các báo cáo tuần. Các thành viên tự hoàn thiện nội dung, sơ đồ và định dạng phần được giao trước khi bàn giao.

## Tổng hợp phân công

| Thành viên | MSSV | Phần phụ trách trong SAD |
|---|---|---|
| Nguyễn Hữu Quyền | 24120424 | Mục 1; tổng quan mục 4; mục 4.1; tổng hợp tài liệu và báo cáo tuần |
| Võ Nhật Liệu | 24120448 | Mục 2; mục 4.3 và 4.4 |
| Trịnh Văn Hợp | 24120443 | Mục 4.2 và 4.5; góp ý kiến trúc tổng thể |
| Trương Minh Quang | 24120464 | Mục 3; mục 4.6, 4.7 và 4.8 |
| Nguyễn Trần Minh Trí | 24120475 | Mục 4.9, 4.10 và 4.11 |

Các số mục 4.x dưới đây là cấu trúc thống nhất để ghép tài liệu. Mỗi mục tương ứng một thành phần; mỗi người có thể thêm tiểu mục bên trong để giải thích thiết kế, nhưng không tự đổi mã mục hoặc ranh giới thành phần khi chưa thống nhất với nhóm.

## Nguyễn Hữu Quyền

**MSSV:** 24120424  
**Vai trò:** Nhóm trưởng, phụ trách kiến trúc tổng thể và tổng hợp tài liệu.

### Mục 1 — Introduction

- Viết mục đích của tài liệu SAD và đối tượng sử dụng tài liệu.
- Xác định phạm vi kiến trúc FitHub: Mobile App, Web Admin, backend, lưu trữ dữ liệu và các dịch vụ tích hợp.
- Tổng hợp thuật ngữ, từ viết tắt và tài liệu tham khảo liên quan.
- Giới thiệu ngắn cấu trúc tài liệu và phần được hoàn thành trong PA3.

### Tổng quan mục 4 — Logical View

- Đề xuất kiểu kiến trúc chung và giải thích lý do phù hợp với yêu cầu, quy mô và nguồn lực nhóm.
- Vẽ bản nháp sơ đồ kiến trúc tổng thể, thể hiện Mobile App, Web Admin, các thành phần backend, cơ sở dữ liệu và các dịch vụ ngoài như VNPay, Gemini.
- Xác định trách nhiệm và ranh giới của từng thành phần, tương ứng các mục 4.1–4.11.
- Mô tả các kết nối chính: bên gọi, bên nhận, dữ liệu trao đổi và phương thức giao tiếp. Phân biệt giao tiếp qua mạng với lời gọi nội bộ; không mặc định mọi thành phần là một microservice.
- Chốt cùng nhóm nơi quản lý dữ liệu và các lớp dùng chung trước khi vẽ sơ đồ lớp chi tiết.
- Tiếp nhận góp ý, cập nhật sơ đồ chung và kiểm tra các phần chi tiết có tuân theo kiến trúc đã chốt hay không.

### Mục 4.1 — Tài khoản và phân quyền

**UC liên quan:** UC01 — Đăng ký tài khoản; UC02 — Đăng nhập.

- Mô tả chức năng tạo tài khoản, xác minh, đăng nhập, quản lý phiên và kiểm tra quyền.
- Làm rõ vai trò Member, PT, Admin và quyền của lễ tân theo mô hình nhóm đã thống nhất.
- Vẽ sơ đồ lớp cho tài khoản, vai trò/quyền, xác minh và phiên làm việc theo thiết kế thực tế.
- Giải thích cách các thành phần khác xác định người dùng và kiểm tra quyền truy cập.

### Tổng hợp và báo cáo

- Ghép các phần đã được thành viên hoàn thiện vào SAD.
- Rà soát định dạng, đánh số, chú thích sơ đồ, mục lục và Revision History.
- Theo dõi tiến độ, tổng hợp vướng mắc, lập biên bản họp và báo cáo tuần.
- Kiểm tra bản cuối trước khi nộp; không làm thay toàn bộ phần nội dung hoặc sơ đồ chưa hoàn thành của thành viên khác.

**Bàn giao:** Bản nháp và bản chốt kiến trúc tổng thể; mục 1; mục 4.1; SAD tổng hợp và báo cáo tuần.

## Võ Nhật Liệu

**MSSV:** 24120448  
**Vai trò:** Phụ trách mục tiêu kiến trúc, hội viên, gói tập và thanh toán.

### Mục 2 — Architectural Goals and Constraints

- Tổng hợp các mục tiêu và ràng buộc quan trọng từ Vision, mô tả nghiệp vụ và UC đã thống nhất.
- Trình bày các yêu cầu có ảnh hưởng đến kiến trúc: bảo mật/phân quyền, bảo vệ dữ liệu, hiệu năng, tính nhất quán, khả năng xử lý đồng thời và phụ thuộc dịch vụ ngoài.
- Nêu môi trường Web/Mobile, công cụ/ngôn ngữ nếu nhóm đã quyết định, cùng giới hạn thời gian và nguồn lực.
- Không tự đặt chỉ tiêu hoặc khẳng định công nghệ đã được chọn khi nhóm chưa thống nhất.

### Mục 4.3 — Hội viên và gói tập

**UC liên quan:** UC04 — Quản lý hồ sơ hội viên; UC05 — Quản lý gói tập của hội viên.

- Mô tả quản lý hồ sơ hội viên, gói được sở hữu, thời hạn và quyền lợi.
- Làm rõ vòng đời gói, đóng băng, gia hạn và mối liên hệ với quyền check-in/đặt lịch PT.
- Phân biệt trạng thái tài khoản với trạng thái gói, thẻ phòng tập với quyền lợi buổi PT.
- Vẽ sơ đồ lớp cho hồ sơ hội viên, danh mục gói, gói hội viên và lịch sử thay đổi cần thiết.
- Phối hợp với Hợp về kiểm tra, tạm trừ và hoàn buổi PT; với Quang về kiểm tra quyền vào phòng.

### Mục 4.4 — Thanh toán

**UC liên quan:** UC15 — Thanh toán gói tập.

- Mô tả tạo đơn, tiếp nhận kết quả thu tiền, đối soát, cấp quyền lợi và xuất hóa đơn.
- Thể hiện các phương thức VNPay, tiền mặt và chuyển khoản tại quầy theo nghiệp vụ đã chốt.
- Vẽ sơ đồ lớp cho đơn thanh toán, giao dịch, hóa đơn và các lớp xử lý/truy cập dữ liệu phù hợp.
- Giải thích cách tránh xử lý trùng, phân biệt chưa xác định kết quả với thất bại, và bảo đảm cập nhật đơn/quyền lợi nhất quán.
- Phối hợp với Hợp về dữ liệu thống kê thu tiền và với Trí về sự kiện gửi thông báo.

**Bàn giao:** Mục 2; mục 4.3–4.4; sơ đồ lớp và file nguồn sơ đồ tương ứng.

## Trịnh Văn Hợp

**MSSV:** 24120443  
**Vai trò:** Phụ trách thống kê, PT và lịch hẹn; góp ý kiến trúc tổng thể.

### Mục 4.2 — Thống kê và báo cáo

**UC liên quan:** UC17 — Xem thống kê vận hành và doanh thu.

- Mô tả chức năng tổng hợp thu tiền, hội viên, hiệu suất lịch PT và lượt check-in.
- Chỉ rõ nguồn dữ liệu lấy từ thành phần nào và thời điểm chốt dữ liệu.
- Làm rõ công thức, khoảng thời gian, bộ lọc, mẫu số bằng 0 và dữ liệu thiếu/chậm.
- Phân biệt thu tiền với doanh thu kế toán, lượt vào với số người hiện diện, tỷ lệ lấp đầy với buổi đủ điều kiện ghi hoa hồng.
- Vẽ sơ đồ lớp thể hiện truy vấn báo cáo, bộ lọc, kết quả tổng hợp và trách nhiệm tính toán theo kiến trúc đã chốt.
- Mô tả phân quyền xem báo cáo và cách dùng cache/tổng hợp nếu thiết kế có áp dụng.

### Mục 4.5 — Quản lý PT và lịch hẹn

**UC liên quan:** UC06 — Quản lý hồ sơ chuyên môn PT; UC07 — Quản lý lịch làm việc của PT; UC08 — Đặt lịch hẹn với PT; UC09 — Xác nhận hoàn thành buổi tập.

- Mô tả hồ sơ chuyên môn PT, lịch rảnh/báo bận, đặt và hủy lịch, xác nhận hoàn thành.
- Vẽ sơ đồ lớp cho hồ sơ PT, lịch làm việc, lịch hẹn và xác nhận buổi tập theo thiết kế thực tế.
- Giải thích kiểm tra trùng lịch PT/hội viên, ca 60 phút và khoảng nghỉ tối thiểu 15 phút.
- Làm rõ việc tạm trừ/hoàn buổi, xử lý yêu cầu lặp và điều kiện hoàn thành bằng QR; không tự ghi hoa hồng khi chưa có xác nhận hợp lệ.
- Phối hợp với Liệu về quyền lợi gói và với Trí về thông báo lịch hẹn.

### Góp ý kiến trúc

- Rà soát bản nháp kiến trúc do Quyền xây dựng, tập trung vào ranh giới thành phần và các phụ thuộc.
- Góp ý để sửa sơ đồ chung trước khi nhóm triển khai thiết kế lớp chi tiết; Quyền là người phụ trách bản kiến trúc tổng thể.

**Bàn giao:** Mục 4.2 và 4.5; sơ đồ lớp/file nguồn; góp ý kiến trúc tổng thể.

## Trương Minh Quang

**MSSV:** 24120464  
**Vai trò:** Phụ trách mô hình use case, check-in, thiết bị và thư viện bài tập.

### Mục 3 — Use-Case Model

- Chèn sơ đồ use case đã thống nhất vào SAD, đúng mã và tên trong danh sách 19 UC.
- Kiểm tra tác nhân, quan hệ và phạm vi trên sơ đồ khớp với tài liệu đặc tả hiện hành.
- Chia hình hợp lý nếu sơ đồ lớn; có chú thích và bảo đảm đọc được khi xuất PDF.
- Không tự thêm chức năng hoặc đổi quan hệ khi chưa thống nhất với nhóm.

### Mục 4.6 — Check-in

**UC liên quan:** UC03 — Check-in phòng tập.

- Mô tả sinh/xác thực QR động, kiểm tra quyền vào phòng, điều khiển cổng và ghi nhận lượt vào.
- Vẽ sơ đồ lớp cho yêu cầu/mã check-in, nhật ký, các lớp kiểm tra và kết nối cổng cần thiết.
- Làm rõ xử lý quét lặp, gói không đủ điều kiện, giới hạn khung giờ và lỗi kết nối theo nghiệp vụ đã chốt.
- Phối hợp với Liệu về quyền lợi gói và với Hợp về dữ liệu thống kê lượt vào.

### Mục 4.7 — Thiết bị

**UC liên quan:** UC10 — Quản lý thiết bị phòng tập; UC11 — Báo cáo sự cố thiết bị.

- Mô tả quản lý thiết bị, mã QR định danh, báo sự cố và cập nhật trạng thái hoạt động/bảo trì.
- Vẽ sơ đồ lớp cho thiết bị, báo cáo sự cố và lịch sử xử lý cần thiết.
- Giải thích cách cung cấp trạng thái thiết bị cho AI và phát sinh thông báo sự cố.
- Phân biệt QR tĩnh của thiết bị với QR động dùng cho check-in.

### Mục 4.8 — Thư viện bài tập

**UC liên quan:** UC12 — Tra cứu thư viện bài tập.

- Mô tả dữ liệu bài tập, nhóm cơ, dụng cụ và nội dung hướng dẫn.
- Vẽ sơ đồ lớp và quan hệ giữa bài tập–nhóm cơ–dụng cụ/thiết bị.
- Thống nhất mã bài tập và quy ước tải trọng để nhật ký và AI dùng chung dữ liệu.
- Phối hợp với Trí về dữ liệu đầu vào cho ghi nhật ký, phân tích và gợi ý bài thay thế.

**Bàn giao:** Mục 3; mục 4.6–4.8; sơ đồ use case/sơ đồ lớp và file nguồn.

## Nguyễn Trần Minh Trí

**MSSV:** 24120475  
**Vai trò:** Phụ trách nhật ký, phân tích tập luyện, tích hợp AI và thông báo.

### Mục 4.9 — Nhật ký và phân tích tập luyện

**UC liên quan:** UC13 — Ghi nhật ký tập luyện; UC14 — Theo dõi thể trạng và phục hồi cơ bắp.

- Mô tả phiên tập, bài trong phiên, hiệp tập, lịch sử kết quả và các loại hiệp W/R/D/F.
- Vẽ sơ đồ lớp cho nhật ký và dữ liệu phân tích; thể hiện liên kết đến hội viên và bài tập dùng chung.
- Giải thích cách tính 1RM/PR theo từng bài, tổng hợp hiệp nặng và cập nhật Heatmap theo quy tắc đã thống nhất.
- Làm rõ dữ liệu thiếu, ghi lặp, sửa/xóa nhật ký và tính lại kết quả.
- Nhập giọng nói là cách ghi nhật ký trong UC13, không tự đặt thêm mã UC ngoài danh sách 19 UC.

### Mục 4.10 — Tích hợp AI

**UC liên quan:** UC18 — Tạo kế hoạch tập luyện bằng AI; UC19 — Tư vấn tập luyện bằng AI.

- Mô tả thu thập tiêu chí, tạo bản nháp kế hoạch, hỏi đáp và đề xuất bài thay thế.
- Vẽ sơ đồ lớp cho kế hoạch, các mục trong kế hoạch, yêu cầu/kết quả AI và lớp kết nối dịch vụ nếu cần.
- Làm rõ kiểm tra dữ liệu trước/sau khi gọi Gemini, giới hạn vận động, thiết bị và mã bài hợp lệ.
- Giải thích lưu phiên bản/áp dụng kế hoạch, xử lý phản hồi chậm, lỗi AI và tránh ghi đè dữ liệu đã tập.
- Phối hợp với Quang về thư viện/trạng thái thiết bị và với Quyền về quyền truy cập, bảo vệ dữ liệu.

### Mục 4.11 — Thông báo

**UC liên quan:** UC16 — Nhận thông báo nhắc lịch / nhắc hạn gói tập.

- Mô tả thông báo xác nhận, thay đổi lịch, nhắc buổi tập và nhắc hạn gói.
- Vẽ sơ đồ lớp cho thông báo, mốc nhắc và trạng thái gửi/xử lý cần thiết.
- Chỉ rõ sự kiện nào từ thành phần lịch hẹn hoặc gói tập tạo/cập nhật/hủy mốc nhắc.
- Giải thích gửi lại khi lỗi, chống gửi trùng và không gửi mốc nhắc đã mất hiệu lực.
- Không để lỗi gửi thông báo làm hủy nghiệp vụ đã lưu thành công ở thành phần khác.

**Bàn giao:** Mục 4.9–4.11; sơ đồ lớp và file nguồn; mô tả dữ liệu/sự kiện trao đổi với các thành phần liên quan.

## Cấu trúc bắt buộc của mỗi mục 4.x

Mỗi mục cần có các nội dung sau; có thể đặt thành các tiểu mục để dễ đọc.

1. **Trách nhiệm và phạm vi:** Thành phần làm gì, phục vụ UC nào và không đảm nhiệm phần nào.
2. **Dịch vụ/chức năng cung cấp:** Những thao tác chính dành cho giao diện hoặc thành phần khác.
3. **Kết nối:** Bên gọi/bên nhận, dữ liệu trao đổi và phương thức giao tiếp theo kiến trúc đã chốt.
4. **Sơ đồ lớp:** Lớp chính, thuộc tính, phương thức, quan hệ và bội số phù hợp; không chỉ vẽ các bảng dữ liệu.
5. **Giải thích lớp chính:** Trách nhiệm của từng lớp và cách các lớp phối hợp trong một nghiệp vụ quan trọng.
6. **Ràng buộc quan trọng:** Điều kiện nghiệp vụ, phân quyền, tính nhất quán và xử lý đồng thời/lỗi liên quan.
7. **Công nghệ dự kiến:** Nêu ngôn ngữ/công nghệ nếu nhóm đã quyết định; không ghi giả định thành quyết định đã chốt.

Không cần thêm lớp, thuộc tính hoặc phương thức thiếu căn cứ chỉ để làm sơ đồ phức tạp hơn. Lớp của thành phần khác có thể xuất hiện để thể hiện quan hệ nhưng phải dùng lại định nghĩa chung, không tạo bản thiết kế mâu thuẫn.

### Mục mẫu và mức chi tiết chung

Quyền chuẩn bị mục 4.1 bản mẫu theo bảy nội dung trên; cả nhóm duyệt trước khi viết đồng loạt trong ngày 2. Bản mẫu dùng để thống nhất cách trình bày, ký hiệu UML và mức chi tiết, không bắt buộc mọi thành phần có cùng số lớp hoặc cùng một bộ lớp kỹ thuật.

- Dùng Heading của Word cho tiêu đề; thống nhất cách đánh số mục, chú thích hình, font và kích thước hình.
- Bảng giải thích lớp gồm: tên lớp, trách nhiệm, thuộc tính/phương thức chính và lớp phối hợp. Nội dung phải khớp với sơ đồ.
- Bảng kết nối gồm: bên gọi, bên nhận, thao tác, dữ liệu vào/ra, phương thức giao tiếp và cách xử lý lỗi chính. Chỉ mô tả đến mức nhóm đã biết, chưa bắt buộc đặc tả API chi tiết.
- Mỗi mục giải thích ít nhất một luồng nghiệp vụ quan trọng bằng văn bản hoặc bảng bước, chỉ ra các lớp tham gia. Không bắt buộc bổ sung sơ đồ tuần tự cho mọi UC.

## Các điểm cần thống nhất trước khi thiết kế chi tiết

- Kiểu kiến trúc và mức phân chia thành phần; thành phần logic không mặc định tương ứng một máy chủ hoặc microservice riêng.
- Nơi quản lý các lớp/dữ liệu dùng chung như `User`, `Member`, `Trainer`, `MemberPackage`, `Exercise`, `Appointment`.
- Phân biệt tài khoản với hồ sơ hội viên/PT; trạng thái tài khoản với trạng thái gói.
- Thành phần sở hữu dữ liệu và cách thành phần khác đọc/cập nhật qua dịch vụ phù hợp.
- Cách bảo đảm nhất quán khi một nghiệp vụ ảnh hưởng nhiều thành phần, như đặt lịch và trừ buổi hoặc thanh toán và cấp quyền lợi.
- Tên lớp, mã UC, trạng thái, đơn vị dữ liệu, ký hiệu UML và định dạng hình thống nhất.

### Đầu ra phải chốt trong ngày 1

Quyền tổng hợp các quyết định dưới đây vào phần tổng quan mục 4 hoặc bảng thiết kế chung để mọi người cùng sử dụng. Các thành viên xác nhận phần liên quan trước khi thiết kế chi tiết; nội dung chưa chốt phải ghi người xử lý và hạn giải quyết, không được tự coi là quyết định chính thức.

1. **Kiến trúc chung:** Kiểu kiến trúc, lý do lựa chọn, các tầng, vị trí của 11 thành phần và chiều phụ thuộc được phép. Chốt cách tổ chức các lớp giao diện, xử lý nghiệp vụ và truy cập dữ liệu nếu thiết kế sử dụng các lớp này.
2. **Phạm vi trên sơ đồ:** Làm rõ 4.1–4.11 chỉ mô tả backend hay bao gồm lớp giao diện. Quyền mô tả vai trò, tổ chức và kết nối của Mobile App/Web Admin trong tổng quan mục 4. Mỗi thành phần chính do nhóm xây dựng trên sơ đồ phải có vị trí mô tả và sơ đồ lớp tương ứng; nếu cần thêm mục, cả nhóm thống nhất và giao người phụ trách trước khi thay đổi cấu trúc. VNPay/Gemini là dịch vụ ngoài; SAD mô tả lớp kết nối của FitHub, không thiết kế lớp nội bộ của nhà cung cấp.
3. **Bảng sở hữu dữ liệu:** Chốt lớp/dữ liệu dùng chung, thành phần sở hữu, bên được đọc và thao tác cập nhật được cung cấp. Thành phần sử dụng không tự định nghĩa lại hoặc tự cập nhật dữ liệu của bên khác trái với thiết kế chung.
4. **Bảng giao tiếp:** Chốt các kết nối liên thành phần theo mẫu ở trên; phân biệt lời gọi nội bộ và giao tiếp qua mạng. Nêu bên điều phối, ranh giới giao dịch hoặc cách khôi phục nhất quán khi thao tác đi qua nhiều thành phần, không mặc định phải dùng hàng đợi hay microservices.
5. **Quy ước chung:** Tên lớp, định danh liên kết, trạng thái, đơn vị đo, cách biểu diễn thời gian, ký hiệu UML và phiên bản tài liệu UC dùng làm căn cứ.

### Bảng sở hữu dữ liệu đề xuất để nhóm chốt

Bảng dưới đây là điểm xuất phát, chưa phải quyết định kiến trúc đã được nhóm thông qua. Tên lớp cụ thể và các thao tác đọc/cập nhật phải được người phụ trách bổ sung, xác nhận trong ngày 1.

| Dữ liệu/lớp | Thành phần sở hữu đề xuất | Bên sử dụng chính và nội dung cần thống nhất |
|---|---|---|
| `User`, vai trò/quyền | 4.1 — Tài khoản và phân quyền | Các thành phần cần xác thực; thống nhất định danh người dùng và kiểm tra quyền |
| `Member`, `MemberPackage`, quyền lợi gói | 4.3 — Hội viên và gói tập | 4.4, 4.5, 4.6, 4.11; chốt cấp/gia hạn, kiểm tra, giữ/trừ/hoàn buổi |
| `Trainer`, `Appointment`, xác nhận buổi tập | 4.5 — Quản lý PT và lịch hẹn | 4.2, 4.11; chốt trạng thái lịch, điều kiện hoàn thành và sự kiện thay đổi lịch |
| Đơn thanh toán, giao dịch, hóa đơn | 4.4 — Thanh toán | 4.2, 4.3; chốt kết quả thu tiền, chống xử lý trùng và cấp quyền lợi |
| Nhật ký check-in | 4.6 — Check-in | 4.2; chốt lượt hợp lệ và thời điểm ghi nhận |
| Thiết bị và trạng thái hoạt động | 4.7 — Thiết bị | 4.8, 4.10; chốt liên kết dụng cụ/thiết bị và cách đọc trạng thái |
| `Exercise`, nhóm cơ, quy ước tải trọng | 4.8 — Thư viện bài tập | 4.9, 4.10; thống nhất mã bài và đơn vị dữ liệu |
| Nhật ký tập và kết quả phân tích | 4.9 — Nhật ký và phân tích tập luyện | 4.10; chốt dữ liệu được đọc và tính lại khi sửa/xóa nhật ký |
| Kế hoạch tập và phiên bản áp dụng | 4.10 — Tích hợp AI | 4.9; chốt liên kết kế hoạch với dữ liệu đã tập |
| Thông báo, mốc nhắc, trạng thái gửi | 4.11 — Thông báo | 4.3, 4.5 và các bên phát sinh thông báo đã chốt; thống nhất tạo/cập nhật/hủy mốc nhắc |

4.2 sở hữu định nghĩa truy vấn, bộ lọc và kết quả báo cáo; không trở thành nguồn sở hữu thứ hai của giao dịch, lịch hẹn hoặc lượt check-in. Các bản sao/cache nếu có phải ghi rõ nguồn và thời điểm cập nhật.

Sau ngày 1, thay đổi ảnh hưởng phần khác phải được thông báo cho người phụ trách liên quan và cập nhật đồng thời bảng chung, sơ đồ tổng thể và mục chi tiết. Quyền quản lý bản chung; từng thành viên chịu trách nhiệm sửa phần mình.

## Tiến độ phối hợp đề xuất

Các mốc dưới đây tính theo ngày làm việc của nhóm; nhóm trưởng chốt ngày cụ thể theo hạn nộp thực tế.

| Mốc | Công việc | Người phụ trách |
|---|---|---|
| Ngày 1 | Chốt sơ đồ kiến trúc, phạm vi Mobile/Web/backend, bảng sở hữu dữ liệu, bảng giao tiếp và quy ước chung; Quyền chuẩn bị mục 4.1 mẫu | Quyền chủ trì, cả nhóm xác nhận phần liên quan |
| Ngày 2–3 | Duyệt mục mẫu trước khi viết đồng loạt; hoàn thành nội dung và sơ đồ lớp bản đầu theo kiến trúc đã chốt | Cả 5 thành viên |
| Ngày 4 | Ghép thử SAD; đối chiếu sơ đồ tổng thể với các mục chi tiết và kiểm tra các luồng xuyên thành phần; lập danh sách lỗi kèm người sửa | Quyền ghép thử; cả nhóm kiểm tra và tự sửa phần mình |
| Ngày 5 | Kiểm tra chéo, ghi góp ý; người phụ trách tự sửa phần mình | Cả nhóm |
| Trước hạn nộp nội bộ | Bàn giao phần hoàn chỉnh, ảnh và file nguồn sơ đồ; gửi tiến độ/vướng mắc phục vụ báo cáo tuần | Từng thành viên |
| Sau bàn giao | Ghép SAD, kiểm tra mục lục/định dạng/phiên bản và tổng hợp báo cáo tuần | Quyền; cả nhóm cùng duyệt bản cuối |

Vòng kiểm tra chéo: **Quyền → Liệu → Hợp → Quang → Trí → Quyền**. Mỗi người kiểm tra phần của người kế tiếp, tập trung vào tính rõ ràng, nhất quán với UC và khả năng kết nối với các thành phần khác.

### Kiểm tra luồng xuyên thành phần tại bản ghép thử

Ngoài vòng kiểm tra chéo, các thành viên liên quan cùng rà soát các luồng sau. Mỗi luồng ghi rõ bên gọi/bên nhận, dữ liệu trao đổi, bên cập nhật dữ liệu, trạng thái thành công và trạng thái sau lỗi hoặc yêu cầu lặp. Có thể dùng bảng bước, không bắt buộc thêm sơ đồ tuần tự.

| Luồng cần đối chiếu | Người cùng kiểm tra | Điểm cần khớp giữa các phần |
|---|---|---|
| Thanh toán → cấp/gia hạn gói → thông báo theo nghiệp vụ đã chốt | Liệu, Trí | Kết quả thu tiền, cấp quyền lợi một lần, phục hồi khi cập nhật gói lỗi; lỗi gửi không hủy thanh toán đã lưu |
| Đặt/hủy lịch PT → giữ/trừ/hoàn buổi → cập nhật mốc nhắc | Hợp, Liệu, Trí | Chống trùng lịch, thời điểm thay đổi quyền lợi, xử lý hủy/lặp và vô hiệu hóa nhắc lịch cũ |
| Check-in → kiểm tra gói → điều khiển cổng → ghi lượt vào | Quang, Liệu, Hợp | Điều kiện được vào, quét lặp, lỗi cổng/kết nối và lượt nào được tính vào thống kê |
| AI tạo kế hoạch → kiểm tra bài tập/thiết bị → áp dụng → ghi nhật ký | Trí, Quang | Mã bài hợp lệ, trạng thái thiết bị, phiên bản kế hoạch, đơn vị tải trọng và bảo toàn dữ liệu đã tập |

Quyền kiểm tra xuyên suốt định danh người dùng, phân quyền và sự phù hợp của các kết nối với kiến trúc chung. Nếu phát hiện khác biệt với UC, nhóm ghi vấn đề và thống nhất cách sửa; không âm thầm bổ sung nghiệp vụ mới chỉ để các sơ đồ khớp nhau.

## Quy cách bàn giao

- Nội dung được viết theo đúng số mục và định dạng chung của SAD.
- Mỗi thành phần chính có sơ đồ lớp và phần giải thích, không chỉ gửi một hình không có mô tả.
- Sơ đồ có tiêu đề, đọc được khi chèn Word/xuất PDF, kèm file nguồn có thể chỉnh sửa.
- Có danh sách các phụ thuộc/quyết định chưa chốt để nhóm giải quyết, không tự bỏ trống mà không báo.
- Mỗi người tự cập nhật và sửa phần được giao sau kiểm tra chéo; nhóm trưởng không phải viết lại toàn bộ khi ghép.
- Báo cáo tuần do Quyền phụ trách; các thành viên cung cấp kết quả, tiến độ và vấn đề thực tế của phần mình.

## Điều kiện nghiệm thu trước khi chốt SAD

- Đủ mục 1–4; các mục 4.1–4.11 đúng phân công và bao phủ danh sách 19 UC. Mục 3 khớp phiên bản đặc tả UC dùng để nộp PA3; mục 5–6 để trống cho PA4.
- Mọi thành phần chính trên sơ đồ kiến trúc có nơi mô tả tương ứng; Mobile App/Web Admin, backend, lưu trữ và dịch vụ ngoài được phân biệt rõ. Không có kết nối trên sơ đồ trái với phần giải thích.
- Mỗi mục 4.x đủ bảy nội dung quy định; sơ đồ lớp có lớp chính, thuộc tính, phương thức và quan hệ phù hợp. Tên lớp, trạng thái, bội số và dữ liệu dùng chung không mâu thuẫn giữa các phần.
- Bảng sở hữu dữ liệu và bảng giao tiếp đã được các bên liên quan xác nhận; các luồng xuyên thành phần đã được kiểm tra cả trường hợp thành công, lỗi chính và yêu cầu lặp.
- Không còn quyết định bỏ ngỏ ảnh hưởng kiểu kiến trúc, ranh giới thành phần, quyền sở hữu dữ liệu hoặc giao tiếp chính. Chi tiết chưa cần quyết định ở PA3 được ghi rõ là dự kiến/chưa chốt, không trình bày như quyết định chính thức.
- Mỗi góp ý sau ghép thử/kiểm tra chéo có người xử lý; lỗi ảnh hưởng nội dung và tính nhất quán đã được sửa và bên góp ý kiểm tra lại trước khi bàn giao cuối.
- Hình đọc được trong Word và PDF; có chú thích và file nguồn. Mục lục, đánh số, tên dự án, phiên bản và Revision History đã cập nhật; bỏ hướng dẫn màu xanh và chỗ giữ chỗ của mẫu khỏi nội dung hoàn thiện.
- Quyền tổng hợp bản cuối; từng thành viên xác nhận phần mình và các kết nối liên quan. Việc chốt SAD không thay thế kiểm tra đủ đặc tả UC sửa đổi và báo cáo tuần trong bộ nộp PA3.

## Quyết định phạm vi đã chốt ngày 31/10/2026

Các quyết định dưới đây được áp dụng cho SAD và sơ đồ trong thư mục `architecture`. Các nội dung trước đó về cổng, kênh thông báo và ảnh/video phải được hiểu theo phạm vi này; không đổi người phụ trách.

| Phần | Phạm vi chính thức | Người phụ trách |
|---|---|---|
| 4.6 — Check-in | Dùng bộ mô phỏng cổng, không dùng gateway/cổng thật. Trang demo quét hoặc nhập mã; backend kiểm tra QR và quyền vào, adapter gọi bộ mô phỏng trả thành công/lỗi. Chỉ ghi lượt thành công sau phản hồi hợp lệ, chống quét/yêu cầu lặp; có giả lập lỗi và xử lý kết quả chưa xác định. Trong demo, mở thành công được quy ước là một lượt vào. | Quang |
| 4.7 — Thiết bị | Quản lý thiết bị tập, sự cố và bảo trì; không sở hữu adapter cổng check-in. | Quang |
| 4.11 — Thông báo | Thông báo trong ứng dụng kèm push. Lưu thông báo, danh sách và trạng thái đã đọc độc lập với kết quả gửi push; quản lý thiết bị/token và quyền nhận. Làm phần trong app trước, push sau; không thêm email/SMS cho nhắc lịch. Email xác minh tài khoản nếu có không bị loại bỏ. | Trí; Hợp và Liệu phối hợp |
| 4.8 — Thư viện bài tập | Cho phép quản trị viên có quyền tải ảnh minh họa và nhập URL video. Database lưu tham chiếu ảnh/URL; file ảnh qua adapter lưu trữ. Không làm tải lên, lưu hoặc chuyển mã video. Những loại ảnh khác chỉ bổ sung nếu UC yêu cầu. | Quang; Quyền phối hợp lưu trữ |

Nhà cung cấp push, công nghệ lưu ảnh, giới hạn file và giao tiếp cụ thể với bộ mô phỏng chưa được chọn. Các quyết định này không đồng nghĩa đã duyệt toàn bộ cơ chế outbox, vị trí worker hoặc công nghệ backend.

Khi nghiệm thu, kiểm tra tình huống cổng mô phỏng lỗi/quét lặp, push lỗi hoặc bị từ chối nhưng thông báo trong app vẫn còn, và tải ảnh/URL video không hợp lệ. Đối chiếu các quyết định với đặc tả UC và cập nhật Revision History nếu cần sửa UC.

## Dịch vụ đã chọn ngày 01/11/2026

Chọn Firebase Cloud Messaging (FCM) cho push và Supabase Storage cho lưu ảnh. Quyết định này thay thế các ghi chú trước về nhà cung cấp push/công nghệ lưu ảnh chưa chọn. Trí phụ trách tích hợp FCM; Quang phối hợp Quyền tích hợp Supabase Storage. Backend giữ thông tin xác thực dịch vụ; giao diện không chứa khóa bí mật. Ảnh được kiểm tra và tải qua backend, database lưu mã ảnh và URL; video vẫn dùng URL có sẵn. Đây là lựa chọn thiết kế, chưa tạo tài khoản hay cấu hình dịch vụ. File draw.io và Mermaid đã cập nhật; ảnh PNG/SVG cũ chưa phản ánh tên mới.

Tài liệu: https://firebase.google.com/docs/cloud-messaging và https://supabase.com/docs/guides/storage

## Cập nhật database và nội dung media ngày 01/11/2026

Chốt Supabase PostgreSQL cho database, Supabase Storage cho ảnh và FCM cho push. Các ghi chú trước về database/công nghệ lưu ảnh chưa chọn được thay thế bởi quyết định này. Quản trị viên nhập URL video ở thư viện bài tập; Mobile App có nút “Xem video hướng dẫn” mở liên kết. Không tải video lên hay xây dựng phát video nhúng. Backend kiểm tra quyền và file ảnh trước khi tải lên Storage; PostgreSQL lưu tham chiếu bucket/path, không lưu URL có thời hạn làm định danh cố định. Quyền tổng hợp thiết kế repository/database; Quang phụ trách thư viện và tích hợp lưu ảnh, Trí phụ trách push.
