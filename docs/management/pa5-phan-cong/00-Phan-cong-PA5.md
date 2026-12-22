# Phân công PA5 — FitHub

## Phạm vi

Chi tiết endpoint, request/response, quyền và lỗi nằm trong [bộ hợp đồng kỹ thuật Frontend ↔ Backend](./api-contracts/README.md).

PA5 gồm UC09, UC11, UC12, UC14, UC17, UC18 và UC19 theo danh sách tiến độ dự án. Trước khi viết mới, mỗi người rà code hiện có, xác định phần tái sử dụng và ghi phần còn thiếu. Căn cứ: UCSpec v1.5 và src/docs/TIEN_DO_CHUC_NANG.md trong repository Group13-FitHub.

## Phân vai và phân tải

| UC | Frontend | Backend | Trọng tâm |
|---|---|---|---|
| UC09 — Xác nhận hoàn thành buổi PT | Liệu — Mobile | Hợp | PT tạo QR, hội viên quét xác nhận; cập nhật lịch và hoa hồng |
| UC11 — Báo cáo sự cố thiết bị | Liệu — Mobile + Web Admin | Hợp | Mobile gửi phiếu; Web Admin nhận/hiển thị; trạng thái thiết bị nhất quán |
| UC12 — Thư viện bài tập | Quyền — Mobile | Quang | Tìm/lọc, chi tiết, trạng thái thiết bị và lịch sử cá nhân; làm nguồn catalog cho UC14/18/19 |
| UC14 — Thể trạng và phục hồi | Quyền — Mobile | Quang | Lịch sử tập, 1RM/PR và dữ liệu phục hồi dựa trên catalog UC12; BMI/TDEE chỉ thêm nếu UCSpec được cập nhật |
| UC17 — Thống kê vận hành/doanh thu | Quyền — Web Admin | Hợp | Dashboard, bộ lọc và API metric |
| UC18 — Kế hoạch tập bằng AI | Liệu — Mobile | Quang | Khảo sát, bản nháp, kiểm định và xác nhận áp dụng |
| UC19 — Tư vấn/đổi bài bằng AI | Quyền — Mobile | Quang | Chat, gợi ý thay bài, kiểm tra và xác nhận thay đổi |

**Frontend:** Quyền nhận UC12, UC14, UC17 Web và UC19 Mobile; Liệu nhận UC09, UC11 trên Mobile + Web Admin và UC18 Mobile. Liệu phụ trách toàn bộ frontend UC11; Quyền nhận UC17 chuyển từ Liệu để cân phần việc.

**Backend:** Hợp nhận UC09, UC11 và UC17; Quang nhận UC12, UC14, UC18 và UC19. Gom UC12/14/18/19 cho Quang vì tiến độ và hai luồng AI cùng dùng catalog bài tập; Hợp nhận các luồng độc lập hơn để giảm bàn giao giữa hai backend owner. Hợp và Quang vẫn thống nhất shared contracts/schema khi thay đổi ảnh hưởng module dùng chung.

Backend FitHub là một ứng dụng NestJS dùng chung. Đây là phân công owner tính năng/API, không phải tạo backend riêng cho Mobile và Web. Mỗi UC có đúng một owner backend; Liệu phụ trách cả hai giao diện của UC11.

## Phối hợp và phụ thuộc

1. Mỗi owner rà hiện trạng, rồi chốt contract API/DTO, quyền, dữ liệu và lỗi trước khi tích hợp UI.
2. UC09 dùng lịch PT của UC08. UC11 dùng danh mục/trạng thái thiết bị UC10. UC12 là nguồn bài tập dùng cho UC18/19. UC14 dùng dữ liệu UC13. UC17 lấy dữ liệu từ các phân hệ hiện có.
3. Quang sở hữu chuỗi catalog → tiến độ/PR/recovery → AI plan/assistant (UC12/14/18/19), vì vậy không có bàn giao catalog từ Hợp sang Quang. Hợp sở hữu UC09/11/17; hai người chỉ cần rà contract/schema dùng chung và phối hợp khi có thay đổi cross-module.
4. UC09 dùng hoa hồng cố định; mức demo đề xuất 50.000 VND/buổi PT COMPLETED, có thể đổi trước khi code.

## Điều kiện hoàn tất

- Luồng chính và nhánh lỗi bám UCSpec; backend kiểm tra quyền, đầu vào, quyền sở hữu và yêu cầu lặp.
- UI có trạng thái tải, rỗng, lỗi, hủy và thành công; chỉ báo thành công sau phản hồi API.
- Cập nhật API/schema/hướng dẫn chạy khi cần; có test case và minh chứng theo UC.
- Trí ghi rõ build, môi trường, Pass/Fail/Blocked/Not Run; không đánh dấu đạt khi chưa có bằng chứng.
- PR/commit nêu UC, thay đổi và cách kiểm tra. Lịch cụ thể được nhóm thống nhất sau khi rà hiện trạng và hạn PA5.
