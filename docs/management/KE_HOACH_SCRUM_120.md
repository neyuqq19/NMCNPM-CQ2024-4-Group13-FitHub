# SCRUM-120 — Kế hoạch triển khai

- Nguồn: SCRUM-120, attachment hop.md (10127), quyết định liên nhóm 05/12/2026.
- Base: main bdd6f6f; nhánh: fix/hop-bugs-edge-cases.
- P0: lưu accessWindowSnapshot lúc đăng ký; giữ snapshot lúc cấp quyền lợi; nối reminder sau commit xác nhận thanh toán/bảo lưu, không rollback nghiệp vụ khi reminder lỗi; cập nhật cả gói SCHEDULED bị dời.
- P1 UC09: API hoa hồng TRAINER/Admin, lọc tháng hoặc ngày Việt Nam, phân trang, tổng tiền toàn bộ bộ lọc, không lộ dữ liệu PT khác; cảnh báo fallback secret.
- P1 UC10/11: từ chối phiếu OPEN với lý do, khóa thiết bị đồng nhất với resolve/report, ghi history/audit; chỉ khôi phục OUT_OF_ORDER nếu không còn OPEN, giữ RETIRED; phân trang opt-in tương thích mặc định; bổ sung equipmentCode/equipmentName trong payload sự cố; thống nhất notice cả báo hỏng của Admin.
- P1 UC17: capability REPORTS_VIEW lấy từ session server, kiểm tra tại API; giữ 5 chỉ số INSUFFICIENT_HISTORY.
- Push: adapter FCM khi cấu hình service account; mặc định mô phỏng rõ ràng, lỗi provider không làm mất notice. Xác nhận nhận push thật phụ thuộc credential và PushDevice Admin thực tế.
- Kiểm chứng: test tích hợp HTTP/DB cho snapshot/OFF_PEAK, reminder, hoa hồng/phân quyền/filter/tổng tiền, reject/race/audit, phân trang, capability; kiểm thử adapter FCM không gửi tới người dùng thật; chạy hồi quy DB, typecheck/build.
- Không thay đổi tài liệu Drive UC03/UC08. Minh chứng mới có thời gian/commit/hash riêng; không đổi ngày/commit minh chứng cũ.
